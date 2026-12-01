/**
 * Hands-free conversation loop for the turn-based (non-realtime) voice path:
 * the child taps once, then Flor listens, answers and listens again.
 *
 * This is a pure state machine: the browser pieces (SpeechRecognition,
 * speechSynthesis, the text pipeline) are injected, and timers are plain
 * setTimeout so tests can drive it with fake timers.
 *
 * States: off -> listening -> thinking -> speaking -> (guard) -> listening ...
 * Recognition only ever runs while the state is "listening", so Flor never
 * hears herself.
 */
import { shouldIgnoreTranscript } from "@/lib/ai/liveVoice";

export type LoopState = "off" | "listening" | "thinking" | "speaking";
export type LoopEndReason = "user" | "idle" | "denied" | "error" | "limit";

export interface LoopDeps {
  startRecognition: () => void;
  stopRecognition: () => void;
  /** A real child turn to send through the text pipeline. */
  onTurn: (text: string) => void;
  onEnd: (reason: LoopEndReason) => void;
  onState?: (state: LoopState) => void;
  /** Live interim transcript while the child speaks. */
  onInterim?: (text: string) => void;
}

export const LOOP_TIMING = {
  /** End of turn after this much silence following the last result. */
  silenceMs: 1200,
  /** End the conversation after this long with no speech from the child. */
  idleMs: 45_000,
  /** Pause after Flor stops speaking before listening again (echo guard). */
  guardMs: 300,
  /** Delay before restarting the recognizer. */
  restartDelayMs: 150,
  /** Silent restarts allowed in a row (no-speech, network) before giving up. */
  maxQuietRetries: 4,
  /** If speech never starts after a reply, carry on after this long. */
  speechStartTimeoutMs: 3000,
  /** Restarts within the window that mean the recognizer is stuck. */
  stuckWindowMs: 10_000,
  maxRestartsInWindow: 12,
} as const;

/** Fallback for speechSynthesis never firing `onend` (a known Chrome bug). */
export function speechWatchdogMs(textLength: number): number {
  return Math.max(5000, textLength * 90 + 3000);
}

export class ConversationLoop {
  private _state: LoopState = "off";
  private pending = "";
  private recognizing = false;
  private speechStarted = false;
  private quietRetries = 0;
  private restartTimes: number[] = [];
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private guardTimer: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private startTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: LoopDeps) {}

  get state(): LoopState {
    return this._state;
  }

  get active(): boolean {
    return this._state !== "off";
  }

  /**
   * Begin a conversation. With `listen: false` the loop starts in "thinking"
   * and waits for the reply of a preset or typed message (replyShown).
   */
  start(opts: { listen?: boolean } = {}): void {
    if (this.active) return;
    this.quietRetries = 0;
    this.restartTimes = [];
    if (opts.listen === false) this.setState("thinking");
    else this.beginListening();
  }

  end(reason: LoopEndReason): void {
    if (!this.active) return;
    this.clearAllTimers();
    this.stopRec();
    this.pending = "";
    this.deps.onInterim?.("");
    this.setState("off");
    this.deps.onEnd(reason);
  }

  /** Recognizer produced text (interim or final). */
  handleResult(text: string, isFinal: boolean): void {
    if (this._state !== "listening" || !this.recognizing) return;
    const t = text.trim();
    if (!t) return;
    this.quietRetries = 0;
    this.pending = t;
    this.deps.onInterim?.(t);
    this.armIdle();
    this.clearTimer("silenceTimer");
    if (isFinal) this.endTurn();
    else this.silenceTimer = setTimeout(() => this.endTurn(), LOOP_TIMING.silenceMs);
  }

  /** Recognizer ended on its own (Chrome does this every so often). */
  handleRecognizerEnd(): void {
    if (this._state !== "listening" || !this.recognizing) return;
    this.recognizing = false;
    if (this.pending.trim()) {
      this.endTurn();
      return;
    }
    this.scheduleRestart();
  }

  handleRecognizerError(code: string): void {
    if (!this.active) return;
    if (code === "not-allowed" || code === "service-not-allowed") {
      this.end("denied");
      return;
    }
    if (code === "audio-capture") {
      this.end("error");
      return;
    }
    // Our own abort() reports "aborted"; only count real failures while listening
    if (this._state !== "listening" || !this.recognizing || code === "aborted") return;
    // no-speech, network, ...: the following "end" event restarts quietly
    this.quietRetries++;
    if (this.quietRetries > LOOP_TIMING.maxQuietRetries) this.end("error");
  }

  /**
   * The reply to the child's turn (or to a preset/typed message) is on screen.
   * `willSpeak` is false when TTS is off or muted: listening resumes at once.
   */
  replyShown(opts: { willSpeak: boolean; textLength: number }): void {
    if (!this.active) return;
    this.clearTurnTimers();
    this.stopRec();
    this.pending = "";
    this.deps.onInterim?.("");
    if (!opts.willSpeak) {
      this.beginListening();
      return;
    }
    this.setState("speaking");
    this.speechStarted = false;
    // If speech never starts (e.g. blocked), carry on instead of hanging
    this.startTimeoutTimer = setTimeout(() => {
      if (!this.speechStarted) this.speechEnded();
    }, LOOP_TIMING.speechStartTimeoutMs);
    // If it starts but `onend` never fires, the watchdog ends it
    this.watchdogTimer = setTimeout(() => this.speechEnded(), speechWatchdogMs(opts.textLength));
  }

  /** The reply failed (error, limit, empty): go back to listening. */
  replyFailed(): void {
    if (!this.active) return;
    this.clearTurnTimers();
    this.stopRec();
    this.scheduleGuardedListen(LOOP_TIMING.restartDelayMs);
  }

  /** Mirror of speechSynthesis: true when an utterance starts, false when it ends. */
  speakingChanged(speaking: boolean): void {
    if (!this.active) return;
    if (speaking) {
      // Never listen while Flor speaks, even for speech the loop didn't start (Repeat)
      this.clearTimer("guardTimer");
      this.clearTimer("restartTimer");
      this.clearTimer("silenceTimer");
      this.clearTimer("idleTimer");
      this.stopRec();
      this.pending = "";
      this.speechStarted = true;
      if (this._state !== "speaking") this.setState("speaking");
      return;
    }
    if (this._state === "speaking" && this.speechStarted) this.speechEnded();
  }

  /* ----------------------------------------------------------- internals */

  private speechEnded(): void {
    if (this._state !== "speaking") return;
    this.clearTimer("startTimeoutTimer");
    this.clearTimer("watchdogTimer");
    this.scheduleGuardedListen(LOOP_TIMING.guardMs);
  }

  private scheduleGuardedListen(ms: number): void {
    this.clearTimer("guardTimer");
    this.guardTimer = setTimeout(() => {
      this.guardTimer = null;
      if (this.active) this.beginListening();
    }, ms);
  }

  private beginListening(): void {
    this.clearTurnTimers();
    this.pending = "";
    this.setState("listening");
    this.recognizing = true;
    this.deps.startRecognition();
    this.armIdle();
  }

  private endTurn(): void {
    this.clearTimer("silenceTimer");
    const text = this.pending.trim();
    this.pending = "";
    this.deps.onInterim?.("");
    this.stopRec(); // aborts the recognizer and clears the recognizing flag
    if (shouldIgnoreTranscript(text)) {
      // Empty, too short or noise: no turn; listen again (idle timer keeps running)
      this.scheduleRestart();
      return;
    }
    this.clearTimer("idleTimer");
    this.setState("thinking");
    this.deps.onTurn(text);
  }

  private scheduleRestart(): void {
    if (this._state !== "listening") return;
    const now = Date.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < LOOP_TIMING.stuckWindowMs);
    this.restartTimes.push(now);
    if (this.restartTimes.length > LOOP_TIMING.maxRestartsInWindow) {
      this.end("error");
      return;
    }
    this.clearTimer("restartTimer");
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      // Only ever listen in the listening state
      if (this._state !== "listening") return;
      this.recognizing = true;
      this.deps.startRecognition();
    }, LOOP_TIMING.restartDelayMs);
  }

  private armIdle(): void {
    this.clearTimer("idleTimer");
    this.idleTimer = setTimeout(() => this.end("idle"), LOOP_TIMING.idleMs);
  }

  private stopRec(): void {
    if (this.recognizing) {
      this.recognizing = false;
      this.deps.stopRecognition();
    }
  }

  private setState(s: LoopState): void {
    if (this._state === s) return;
    this._state = s;
    this.deps.onState?.(s);
  }

  private clearTimer(
    k:
      | "silenceTimer"
      | "idleTimer"
      | "guardTimer"
      | "restartTimer"
      | "startTimeoutTimer"
      | "watchdogTimer"
  ): void {
    const t = this[k];
    if (t) clearTimeout(t);
    this[k] = null;
  }

  private clearTurnTimers(): void {
    this.clearTimer("silenceTimer");
    this.clearTimer("guardTimer");
    this.clearTimer("restartTimer");
    this.clearTimer("startTimeoutTimer");
    this.clearTimer("watchdogTimer");
  }

  private clearAllTimers(): void {
    this.clearTurnTimers();
    this.clearTimer("idleTimer");
  }
}
