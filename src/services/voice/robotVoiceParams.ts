/**
 * Pure parts of Flor's robot-girl voice (OpenAI realtime only): defaults,
 * clamping, semitone math and the decision between the Web Audio effect chain
 * and plain <audio> playback. No browser APIs here, so it is unit-testable.
 */

export type VoiceStyle = "robot" | "natural";

export const DEFAULT_VOICE_STYLE: VoiceStyle = "robot";
/** Pitch shift in semitones (0 to +8). */
export const DEFAULT_VOICE_PITCH = 4;
export const MIN_VOICE_PITCH = 0;
export const MAX_VOICE_PITCH = 8;
/** Robot effect amount in percent (0 to 100). */
export const DEFAULT_VOICE_ROBOT = 35;

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/** Frequency ratio for a shift in semitones (12 per octave). */
export function semitonesToRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

export interface VoiceSettings {
  style: VoiceStyle;
  pitch: number;
  robot: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  style: DEFAULT_VOICE_STYLE,
  pitch: DEFAULT_VOICE_PITCH,
  robot: DEFAULT_VOICE_ROBOT,
};

/** Normalise whatever is stored in preferences (older saves have none of these). */
export function normalizeVoiceSettings(input: Partial<{
  style: unknown;
  pitch: unknown;
  robot: unknown;
}>): VoiceSettings {
  return {
    style: input.style === "natural" ? "natural" : "robot",
    pitch: clamp(
      typeof input.pitch === "number" ? input.pitch : DEFAULT_VOICE_PITCH,
      MIN_VOICE_PITCH,
      MAX_VOICE_PITCH
    ),
    robot: clamp(
      typeof input.robot === "number" ? input.robot : DEFAULT_VOICE_ROBOT,
      0,
      100
    ),
  };
}

/** Node settings for the chain. `natural` bypasses the chain entirely. */
export interface ChainParams {
  /** Pitch shifter frequency ratio. */
  ratio: number;
  /** Gain of the effect path and of the untouched path. */
  chainGain: number;
  bypassGain: number;
  /** Robot effect mix: dry/ring-modulated levels and comb strength. */
  ringDry: number;
  ringWet: number;
  combMix: number;
  combFeedback: number;
}

export function chainParams(s: VoiceSettings): ChainParams {
  const amount = clamp(s.robot, 0, 100) / 100;
  const robotOn = s.style === "robot";
  return {
    ratio: robotOn ? semitonesToRatio(s.pitch) : 1,
    chainGain: robotOn ? 1 : 0,
    bypassGain: robotOn ? 0 : 1,
    // Keep speech intelligible: the dry signal never drops below 60 %
    ringDry: 1 - 0.4 * amount,
    ringWet: 0.8 * amount,
    combMix: 0.35 * amount,
    combFeedback: 0.25 * amount,
  };
}

/** Ring modulator frequency in Hz (30-60 Hz sounds robotic without being harsh). */
export const RING_FREQUENCY_HZ = 45;
/** Metallic comb delay in seconds (8-12 ms). */
export const COMB_DELAY_S = 0.01;

export type AudioPath = "chain" | "plain";

/**
 * Which playback path to use. The Web Audio chain is only used in robot mode
 * and only when AudioWorklet works; anything else plays through <audio>.
 */
export function decideAudioPath(opts: {
  style: VoiceStyle;
  hasAudioWorklet: boolean;
  chainFailed: boolean;
}): AudioPath {
  if (opts.chainFailed || !opts.hasAudioWorklet) return "plain";
  return opts.style === "robot" ? "chain" : "plain";
}
