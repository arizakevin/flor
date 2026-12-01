/**
 * Web Audio chain for Flor's robot-girl voice:
 *   remote stream -> pitch shifter (AudioWorklet) -> ring modulator + comb
 *   -> destination, with an untouched path for "natural" mode so the style can
 * be switched live during a call.
 */
import {
  COMB_DELAY_S,
  RING_FREQUENCY_HZ,
  chainParams,
  type VoiceSettings,
} from "./robotVoiceParams";

const loadedContexts = new WeakSet<BaseAudioContext>();

export class RobotVoiceChain {
  private readonly pitch: AudioWorkletNode;
  private readonly bypass: GainNode;
  private readonly chainOut: GainNode;
  private readonly ringDry: GainNode;
  private readonly ringWet: GainNode;
  private readonly comb: GainNode;
  private readonly feedback: GainNode;
  private readonly osc: OscillatorNode;
  private readonly nodes: AudioNode[] = [];

  private constructor(
    private readonly ctx: AudioContext,
    source: AudioNode,
    settings: VoiceSettings
  ) {
    this.pitch = new AudioWorkletNode(ctx, "flor-pitch-shifter", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    this.bypass = ctx.createGain();
    this.chainOut = ctx.createGain();
    this.ringDry = ctx.createGain();
    this.ringWet = ctx.createGain();
    this.comb = ctx.createGain();
    this.feedback = ctx.createGain();
    const ring = ctx.createGain(); // gain driven by the oscillator = ring modulation
    ring.gain.value = 0;
    this.osc = ctx.createOscillator();
    this.osc.type = "sine";
    this.osc.frequency.value = RING_FREQUENCY_HZ;
    this.osc.connect(ring.gain);
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = COMB_DELAY_S;
    const mix = ctx.createGain();

    // Untouched path (natural mode)
    source.connect(this.bypass).connect(ctx.destination);

    // Effect path
    source.connect(this.pitch);
    this.pitch.connect(this.ringDry).connect(mix);
    this.pitch.connect(ring).connect(this.ringWet).connect(mix);
    mix.connect(this.chainOut);
    mix.connect(delay);
    delay.connect(this.feedback).connect(delay);
    delay.connect(this.comb).connect(this.chainOut);
    this.chainOut.connect(ctx.destination);

    this.nodes.push(this.pitch, this.bypass, this.chainOut, this.ringDry, this.ringWet, ring, this.comb, this.feedback, delay, mix, this.osc);
    this.osc.start();
    this.update(settings);
  }

  /** Create the chain; rejects if AudioWorklet is unavailable or fails to load. */
  static async create(
    ctx: AudioContext,
    source: AudioNode,
    workletUrl: string,
    settings: VoiceSettings
  ): Promise<RobotVoiceChain> {
    if (!ctx.audioWorklet) throw new Error("AudioWorklet unsupported");
    if (!loadedContexts.has(ctx)) {
      await ctx.audioWorklet.addModule(workletUrl);
      loadedContexts.add(ctx);
    }
    return new RobotVoiceChain(ctx, source, settings);
  }

  /** Apply settings live (smoothed to avoid clicks). */
  update(settings: VoiceSettings): void {
    const p = chainParams(settings);
    const t = this.ctx.currentTime;
    const set = (param: AudioParam, v: number) => param.setTargetAtTime(v, t, 0.03);
    const ratio = this.pitch.parameters.get("ratio");
    if (ratio) set(ratio, p.ratio);
    set(this.chainOut.gain, p.chainGain);
    set(this.bypass.gain, p.bypassGain);
    set(this.ringDry.gain, p.ringDry);
    set(this.ringWet.gain, p.ringWet);
    set(this.comb.gain, p.combMix);
    set(this.feedback.gain, p.combFeedback);
  }

  /** Silence the output for a moment (used when the child interrupts Flor). */
  muteFor(ms: number, settings: VoiceSettings): void {
    const t = this.ctx.currentTime;
    this.chainOut.gain.setTargetAtTime(0, t, 0.01);
    this.bypass.gain.setTargetAtTime(0, t, 0.01);
    setTimeout(() => this.update(settings), ms);
  }

  dispose(): void {
    try {
      this.osc.stop();
    } catch {
      // already stopped
    }
    for (const n of this.nodes) {
      try {
        n.disconnect();
      } catch {
        // already disconnected
      }
    }
  }
}
