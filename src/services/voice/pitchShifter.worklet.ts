/**
 * Real-time pitch shifter (AudioWorklet) that does not change speed: two delay
 * taps sweep through a circular buffer and are crossfaded with sin^2 windows
 * (granular / overlap-add). `ratio` > 1 raises the pitch.
 */
export {};

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
}
declare function registerProcessor(
  name: string,
  ctor: new () => AudioWorkletProcessor
): void;

class PitchShifter extends AudioWorkletProcessor {
  private readonly size: number;
  private readonly grain: number;
  private readonly buffer: Float32Array;
  private writeIndex = 0;
  private phase = 0;

  static get parameterDescriptors() {
    return [
      { name: "ratio", defaultValue: 1, minValue: 0.5, maxValue: 2, automationRate: "k-rate" },
    ];
  }

  constructor() {
    super();
    // ~45 ms grains: large enough to avoid warble, small enough to stay snappy
    this.grain = Math.max(256, Math.floor(sampleRate * 0.045));
    this.size = 1 << Math.ceil(Math.log2(this.grain * 2 + 8));
    this.buffer = new Float32Array(this.size);
  }

  private tap(delay: number): number {
    const pos = this.writeIndex - delay;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    const mask = this.size - 1;
    const a = this.buffer[i0 & mask];
    const b = this.buffer[(i0 + 1) & mask];
    return a + (b - a) * frac;
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>
  ): boolean {
    const input = inputs[0]?.[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const out0 = output[0];

    if (!input) {
      out0.fill(0);
    } else {
      const ratio = parameters.ratio[0];
      const step = (1 - ratio) / this.grain; // phase advance per sample
      const mask = this.size - 1;
      for (let n = 0; n < out0.length; n++) {
        this.buffer[this.writeIndex & mask] = input[n];
        this.phase += step;
        this.phase -= Math.floor(this.phase);
        const p2 = (this.phase + 0.5) % 1;
        const w1 = Math.sin(Math.PI * this.phase);
        const w2 = Math.sin(Math.PI * p2);
        out0[n] =
          this.tap(this.phase * this.grain) * w1 * w1 +
          this.tap(p2 * this.grain) * w2 * w2;
        this.writeIndex++;
      }
    }
    for (let c = 1; c < output.length; c++) output[c].set(out0);
    return true;
  }
}

registerProcessor("flor-pitch-shifter", PitchShifter);
