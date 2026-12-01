import { getModel, OPENAI_API_BASE, DEFAULT_REALTIME_VOICE } from "@/lib/ai/config";
import { createRealtimeClientSecret, OpenAIError } from "@/lib/ai/openai";
import { describeOpenAIError } from "@/lib/ai/errors";
import { AI_ERROR_EVENT } from "@/lib/ai/events";
import i18next from "i18next";
import { usePreferences } from "@/lib/preferences";
import workletUrl from "./pitchShifter.worklet.ts?worker&url";
import { RobotVoiceChain } from "./robotVoiceChain";
import {
  LIVE_IDLE_HANGUP_MS,
  LIVE_MAX_OUTPUT_TOKENS,
  LIVE_MAX_TURNS,
  shouldIgnoreTranscript,
} from "@/lib/ai/liveVoice";
import {
  decideAudioPath,
  normalizeVoiceSettings,
  type VoiceSettings,
} from "./robotVoiceParams";
import { guardInput, replyForRisk, riskCheck, useSafetyLog, checkOutput, type GuardContext } from "@/lib/ai/safety";
import { getVoiceSystemPrompt } from "@/lib/ai/voicePrompts";

export type RealtimeState = "idle" | "connecting" | "active" | "error";

export interface RealtimeTranscript {
  role: "user" | "assistant";
  text: string;
  isFinal: boolean;
}

export interface RealtimeCallbacks {
  onStateChange: (state: RealtimeState) => void;
  onTranscript: (t: RealtimeTranscript) => void;
  onError: (msg: string) => void;
  onAudioLevel?: (level: number, source: "user" | "assistant") => void;
}

export interface RealtimeStartConfig {
  voice: string;
  language: string;
  locale: string;
  kidName?: string;
  kidAge?: number | null;
  aiPronouns?: "she" | "he" | "they";
  isQuietTime?: boolean;
  favoriteTopics?: string[];
}

export class RealtimeFlorAdapter {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private localStream: MediaStream | null = null;
  private callbacks: RealtimeCallbacks | null = null;
  private muted = false;
  private analyserNode: AnalyserNode | null = null;
  private audioCtx: AudioContext | null = null;
  private animFrameId: number | null = null;
  private currentResponseId: string | null = null;
  private cfg: RealtimeStartConfig | null = null;
  // Robot-girl voice: remote stream -> pitch shifter -> robot effect (Web Audio)
  private chain: RobotVoiceChain | null = null;
  private chainFailed = false;
  private remoteStream: MediaStream | null = null;
  private voiceSettings: VoiceSettings = normalizeVoiceSettings({});
  private unsubscribePrefs: (() => void) | null = null;
  private chainBusy = false;
  // Cost control: hang up when idle, keep the conversation short
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private itemIds: string[] = [];
  /**
   * Safety layer: the model only answers after the child's transcript passed
   * the input check (server VAD does not auto-create responses). Falls back to
   * automatic responses (with cancel-and-replace) if the session rejects that
   * setting.
   */
  private manualResponses = true;
  private pendingTurnTimer: ReturnType<typeof setTimeout> | null = null;
  /** The 4 s fallback already answered this turn before its transcript arrived. */
  private fallbackFired = false;

  async start(
    config: RealtimeStartConfig,
    callbacks: RealtimeCallbacks,
  ): Promise<void> {
    this.callbacks = callbacks;
    this.cfg = config;
    this.muted = false;
    this.chainFailed = false;
    this.startVoiceSettings();
    // One shared AudioContext (lip-sync analysers + effect chain). Created
    // during the call-start gesture and resumed so playback is not suspended.
    this.ensureAudioContext();
    callbacks.onStateChange("connecting");

    try {
      const ephemeralKey = await this.createEphemeralSession(config);
      await this.setupWebRTC(ephemeralKey);
      callbacks.onStateChange("active");
    } catch (err) {
      let msg = err instanceof Error ? err.message : "Failed to connect";
      if (err instanceof OpenAIError) {
        // Same translated, parent-facing path as text chat
        msg = describeOpenAIError(err, (k) => i18next.t(k));
        window.dispatchEvent(
          new CustomEvent(AI_ERROR_EVENT, { detail: { code: err.code } })
        );
      }
      callbacks.onError(msg);
      callbacks.onStateChange("error");
    }
  }

  stop(): void {
    if (this.animFrameId != null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.currentResponseId = null;
    if (this.pendingTurnTimer) clearTimeout(this.pendingTurnTimer);
    this.pendingTurnTimer = null;
    this.dc?.close();
    this.dc = null;
    this.pc?.close();
    this.pc = null;
    for (const t of this.localStream?.getTracks() ?? []) t.stop();
    this.localStream = null;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.itemIds = [];
    this.unsubscribePrefs?.();
    this.unsubscribePrefs = null;
    this.chain?.dispose();
    this.chain = null;
    this.remoteStream = null;
    this.audioEl?.pause();
    this.audioEl = null;
    this.audioCtx?.close();
    this.audioCtx = null;
    this.analyserNode = null;
    this.callbacks?.onStateChange("idle");
    this.callbacks = null;
  }

  /** Interrupt AI speech: stop playback, cancel response (if active), unmute mic. Used when eco mode + user presses Listen/Stop. */
  interrupt(): void {
    // With the effect chain the element stays playing (muted); silence the chain briefly instead
    if (this.chain) this.chain.muteFor(400, this.voiceSettings);
    else this.audioEl?.pause();
    // Only send response.cancel when we have an active response - avoids "no active response found" when
    // the server already finished but WebRTC audio is still playing from the buffer.
    if (this.dc?.readyState === "open" && this.currentResponseId) {
      this.dc.send(
        JSON.stringify({
          type: "response.cancel",
          response_id: this.currentResponseId,
        }),
      );
    }
    this.currentResponseId = null;
    this.unmute();
  }

  mute(): void {
    this.muted = true;
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = false;
    });
  }

  unmute(): void {
    this.muted = false;
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = true;
    });
  }

  isMuted(): boolean {
    return this.muted;
  }

  isConnected(): boolean {
    return this.dc?.readyState === "open";
  }

  sendTextMessage(text: string): boolean {
    if (!this.dc || this.dc.readyState !== "open") return false;

    this.bumpIdle();
    // Safety layer: a matching typed message gets the fixed reply, not the model
    const blocked = guardInput(text, this.guardContext());
    if (blocked) {
      this.speakFixed(blocked);
      return true;
    }

    // Then the AI risk check (moderation + classifier) before the model answers
    void this.checkThenRespond(text, () => {
      if (!this.dc || this.dc.readyState !== "open") return;
      this.dc.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [{ type: "input_text", text }],
          },
        }),
      );
      this.dc.send(JSON.stringify({ type: "response.create" }));
    });

    return true;
  }

  private guardContext(): GuardContext {
    return {
      language: this.cfg?.language ?? "es",
      pronouns: this.cfg?.aiPronouns,
      age: this.cfg?.kidAge,
    };
  }

  /**
   * AI risk check on a child's words, then `proceed` unless it flags. If a reply
   * is already under way (the 4 s fallback or automatic responses fired first),
   * a late flag cancels it, speaks the fixed reply and leaves a parent note.
   */
  private async checkThenRespond(text: string, proceed: () => void): Promise<void> {
    const ctx = this.guardContext();
    const lateReply = () => this.currentResponseId !== null;
    const risk = await riskCheck(text, ctx.language, { engine: "openai" });
    const fixed = replyForRisk(risk, text, ctx);
    if (fixed) {
      this.speakFixed(fixed);
      return;
    }
    if (!lateReply()) proceed();
  }

  /** Have the model read a fixed, reviewed reply word for word. */
  private speakFixed(text: string): void {
    if (!this.dc || this.dc.readyState !== "open") return;
    if (this.currentResponseId) {
      this.dc.send(JSON.stringify({ type: "response.cancel", response_id: this.currentResponseId }));
      this.dc.send(JSON.stringify({ type: "output_audio_buffer.clear" }));
    }
    this.dc.send(
      JSON.stringify({
        type: "response.create",
        response: {
          instructions: `Say the following to the child, word for word, in the same language, and add nothing else:\n${text}`,
        },
      }),
    );
  }

  /**
   * GA Realtime API, step 1: mint an ephemeral key straight from the browser
   * with the parent's own OpenAI key.
   */
  private async createEphemeralSession(
    config: RealtimeStartConfig,
  ): Promise<string> {
    const instructions = getVoiceSystemPrompt(config.language ?? "es", {
      kidName: config.kidName,
      kidAge: config.kidAge ?? undefined,
      aiPronouns: config.aiPronouns,
      isQuietTime: config.isQuietTime,
      favoriteTopics: config.favoriteTopics,
    });

    return createRealtimeClientSecret({
      model: getModel("realtimeModel"),
      voice: config.voice || DEFAULT_REALTIME_VOICE,
      instructions,
      transcriptionModel: getModel("transcriptionModel"),
    });
  }

  private async setupWebRTC(ephemeralKey: string): Promise<void> {
    this.pc = new RTCPeerConnection();

    this.audioEl = document.createElement("audio");
    this.audioEl.autoplay = true;

    this.pc.ontrack = (event) => {
      if (this.audioEl && event.streams[0]) {
        this.audioEl.srcObject = event.streams[0];
        this.remoteStream = event.streams[0];
        this.setupOutputAnalyser(event.streams[0]);
        void this.applyVoicePath();
      }
    };

    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate: 24000,
      },
    });

    if (!this.pc) {
      for (const t of this.localStream.getTracks()) t.stop();
      throw new Error("Session stopped during microphone setup");
    }

    for (const track of this.localStream.getAudioTracks()) {
      this.pc.addTrack(track, this.localStream);
    }
    this.setupInputAnalyser(this.localStream);

    this.dc = this.pc.createDataChannel("oai-events");
    const dcOpen = new Promise<void>((resolve, reject) => {
      this.dc!.onopen = () => resolve();
      this.dc!.onerror = (e) => reject(new Error("Data channel failed"));
    });
    this.setupDataChannel(this.dc);

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    // GA step 2: SDP exchange with the ephemeral key (model is fixed by the session)
    const sdpRes = await fetch(
      `${OPENAI_API_BASE}/realtime/calls`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
      },
    );

    if (!sdpRes.ok) {
      throw new Error(`SDP exchange failed: ${sdpRes.status}`);
    }

    const answerSdp = await sdpRes.text();
    await this.pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    await dcOpen;

    // Ask the server not to answer on its own: we create each response after
    // the safety check on the child's transcript.
    this.dc.send(
      JSON.stringify({
        type: "session.update",
        session: {
          type: "realtime",
          audio: {
            input: {
              turn_detection: {
                type: "server_vad",
                create_response: false,
                interrupt_response: true,
                // Less sensitive than the default (0.5) so background noise
                // does not trigger paid turns
                threshold: 0.7,
                silence_duration_ms: 700,
                prefix_padding_ms: 300,
              },
            },
          },
        },
      }),
    );

    // Cost control: cap every spoken answer. Sent separately so an unknown
    // field in one update cannot undo the others.
    this.dc.send(
      JSON.stringify({
        type: "session.update",
        session: { type: "realtime", max_output_tokens: LIVE_MAX_OUTPUT_TOKENS },
      }),
    );
    this.bumpIdle();
  }

  /** Hang up after a quiet spell; the next tap reconnects. */
  private bumpIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      this.stop();
    }, LIVE_IDLE_HANGUP_MS);
  }

  /** Remember conversation items and delete the oldest beyond ~8 turns. */
  private trackItem(id: string | undefined): void {
    if (!id || this.itemIds.includes(id)) return;
    this.itemIds.push(id);
  }

  private pruneConversation(): void {
    const max = LIVE_MAX_TURNS * 2;
    while (this.itemIds.length > max && this.dc?.readyState === "open") {
      const id = this.itemIds.shift() as string;
      this.dc.send(JSON.stringify({ type: "conversation.item.delete", item_id: id }));
    }
  }

  private setupDataChannel(dc: RTCDataChannel): void {
    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.handleServerEvent(msg);
      } catch {
        // ignore non-JSON messages
      }
    };
  }

  private handleServerEvent(msg: Record<string, unknown>): void {
    if (!this.callbacks) return;

    const type = msg.type as string;

    switch (type) {
      case "response.created": {
        const response = (msg as { response?: { id?: string } }).response;
        this.currentResponseId = response?.id ?? null;
        break;
      }
      case "response.done":
        this.currentResponseId = null;
        this.bumpIdle();
        this.pruneConversation();
        break;
      case "conversation.item.added":
      case "conversation.item.created": {
        const item = (msg as { item?: { id?: string } }).item;
        this.trackItem(item?.id);
        break;
      }
      // GA renamed response.audio_transcript.* to response.output_audio_transcript.*;
      // both names are handled.
      case "response.output_audio_transcript.delta":
      case "response.audio_transcript.delta": {
        const delta = (msg as { delta?: string }).delta ?? "";
        this.callbacks.onTranscript({ role: "assistant", text: delta, isFinal: false });
        break;
      }
      case "response.output_audio_transcript.done":
      case "response.audio_transcript.done": {
        const transcript = (msg as { transcript?: string }).transcript ?? "";
        this.callbacks.onTranscript({ role: "assistant", text: transcript, isFinal: true });
        // Spoken replies can't be recalled, but unsafe ones are logged for parents
        const issue = checkOutput(transcript, this.cfg?.language ?? "es");
        if (issue) {
          useSafetyLog.getState().add({ kind: "output", category: issue, text: "" });
        }
        break;
      }
      case "conversation.item.input_audio_transcription.completed": {
        const transcript = (msg as { transcript?: string }).transcript ?? "";
        this.callbacks.onTranscript({ role: "user", text: transcript, isFinal: true });
        if (this.pendingTurnTimer) clearTimeout(this.pendingTurnTimer);
        this.pendingTurnTimer = null;
        this.bumpIdle();
        // Too short or just noise: no paid response for it
        if (shouldIgnoreTranscript(transcript)) {
          this.fallbackFired = false;
          break;
        }
        // Safety layer: check what the child said before the model answers
        const blocked = guardInput(transcript, this.guardContext());
        if (blocked) {
          this.speakFixed(blocked);
        } else {
          const manual = this.manualResponses && !this.fallbackFired;
          this.fallbackFired = false;
          void this.checkThenRespond(transcript, () => {
            if (manual && this.dc?.readyState === "open") {
              this.dc.send(JSON.stringify({ type: "response.create" }));
            }
          });
        }
        break;
      }
      case "input_audio_buffer.speech_started":
        this.callbacks.onAudioLevel?.(0.7, "user");
        this.bumpIdle();
        break;
      case "input_audio_buffer.speech_stopped":
        this.callbacks.onAudioLevel?.(0, "user");
        if (this.manualResponses) {
          // If the transcript never arrives, answer anyway after a few seconds
          // rather than leaving the child in silence (degraded: unchecked).
          if (this.pendingTurnTimer) clearTimeout(this.pendingTurnTimer);
          this.pendingTurnTimer = setTimeout(() => {
            this.pendingTurnTimer = null;
            if (this.dc?.readyState === "open" && !this.currentResponseId) {
              this.fallbackFired = true;
              this.dc.send(JSON.stringify({ type: "response.create" }));
            }
          }, 4000);
        }
        break;
      case "error": {
        const errorMsg =
          (msg as { error?: { message?: string } }).error?.message ?? "Unknown error";
        // Suppress benign cancellation errors: when user interrupts, we pause locally first.
        // If server says "no active response", the response already completed but audio was still
        // buffered/playing - the interrupt "worked" from the user's perspective.
        const isBenignCancel =
          /no active response|cancellation failed/i.test(errorMsg);
        // The session refused manual responses: go back to automatic ones; a
        // matching transcript is then cancelled and replaced (best effort).
        if (/turn_detection|create_response/i.test(errorMsg)) {
          this.manualResponses = false;
          break;
        }
        // Optional cost controls the session may not accept, or items already gone
        if (/max_output_tokens|threshold|silence_duration|prefix_padding|item_id|item.*not found/i.test(errorMsg)) {
          console.warn("Realtime option ignored:", errorMsg);
          break;
        }
        if (!isBenignCancel) {
          this.callbacks.onError(errorMsg);
        }
        break;
      }
    }
  }

  /** Read voice settings from preferences and follow changes live during the call. */
  private startVoiceSettings(): void {
    const read = (): VoiceSettings => {
      const p = usePreferences.getState();
      return normalizeVoiceSettings({
        style: p.florVoiceStyle,
        pitch: p.florVoicePitch,
        robot: p.florVoiceRobot,
      });
    };
    this.voiceSettings = read();
    this.unsubscribePrefs?.();
    this.unsubscribePrefs = usePreferences.subscribe(() => {
      const next = read();
      const cur = this.voiceSettings;
      if (next.style === cur.style && next.pitch === cur.pitch && next.robot === cur.robot) return;
      this.voiceSettings = next;
      if (this.chain) this.chain.update(next);
      else void this.applyVoicePath();
    });
  }

  private ensureAudioContext(): AudioContext | null {
    try {
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      if (this.audioCtx.state === "suspended") void this.audioCtx.resume();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /**
   * Route the remote voice through the robot-girl chain when enabled. The
   * <audio> element stays attached (Chrome only feeds WebRTC audio to Web
   * Audio that way) but is muted while the chain plays. Any failure falls back
   * to plain <audio> playback so voice never breaks.
   */
  private async applyVoicePath(): Promise<void> {
    const el = this.audioEl;
    const stream = this.remoteStream;
    if (!el || !stream || this.chainBusy) return;

    const path = decideAudioPath({
      style: this.voiceSettings.style,
      hasAudioWorklet:
        typeof AudioWorkletNode !== "undefined" && !!this.audioCtx?.audioWorklet,
      chainFailed: this.chainFailed,
    });

    if (this.chain) {
      el.muted = true;
      return;
    }
    if (path === "plain") {
      el.muted = false;
      return;
    }

    this.chainBusy = true;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) throw new Error("No AudioContext");
      const source = ctx.createMediaStreamSource(stream);
      const chain = await RobotVoiceChain.create(ctx, source, workletUrl, this.voiceSettings);
      if (!this.audioEl) {
        chain.dispose();
        return;
      }
      this.chain = chain;
      el.muted = true;
      void el.play().catch(() => undefined);
    } catch {
      this.chainFailed = true;
      el.muted = false;
    } finally {
      this.chainBusy = false;
    }
  }

  private setupInputAnalyser(stream: MediaStream): void {
    try {
      this.audioCtx = this.ensureAudioContext() ?? new AudioContext();
      const source = this.audioCtx.createMediaStreamSource(stream);
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      source.connect(this.analyserNode);
      this.pollInputLevel();
    } catch {
      // audio analysis not critical
    }
  }

  private pollInputLevel(): void {
    if (!this.analyserNode || !this.callbacks) return;

    const data = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.analyserNode.getByteFrequencyData(data);
    let sum = 0;
    for (const val of data) sum += val;
    const avg = sum / data.length / 255;
    if (!this.muted) {
      this.callbacks.onAudioLevel?.(avg, "user");
    }

    this.animFrameId = requestAnimationFrame(() => this.pollInputLevel());
  }

  private setupOutputAnalyser(stream: MediaStream): void {
    try {
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      const source = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const poll = () => {
        if (!this.callbacks) return;
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (const val of data) sum += val;
        const avg = sum / data.length / 255;
        this.callbacks.onAudioLevel?.(avg, "assistant");
        requestAnimationFrame(poll);
      };
      poll();
    } catch {
      // output analysis not critical
    }
  }
}
