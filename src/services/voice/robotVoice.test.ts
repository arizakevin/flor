import { describe, expect, it } from "vitest";
import {
  DEFAULT_VOICE_SETTINGS,
  chainParams,
  decideAudioPath,
  normalizeVoiceSettings,
  semitonesToRatio,
} from "./robotVoiceParams";

describe("semitonesToRatio", () => {
  it("is 1 at 0, 2 at an octave and about 1.26 at +4", () => {
    expect(semitonesToRatio(0)).toBe(1);
    expect(semitonesToRatio(12)).toBeCloseTo(2, 10);
    expect(semitonesToRatio(4)).toBeCloseTo(1.2599, 3);
    expect(semitonesToRatio(8)).toBeCloseTo(1.5874, 3);
  });
});

describe("voice settings defaults", () => {
  it("defaults to robot girl, +4 semitones, 35 % effect", () => {
    expect(DEFAULT_VOICE_SETTINGS).toEqual({ style: "robot", pitch: 4, robot: 35 });
    expect(normalizeVoiceSettings({})).toEqual(DEFAULT_VOICE_SETTINGS);
  });
  it("clamps and sanitises stored values", () => {
    expect(normalizeVoiceSettings({ style: "weird", pitch: 99, robot: -5 })).toEqual({ style: "robot", pitch: 8, robot: 0 });
    expect(normalizeVoiceSettings({ style: "natural", pitch: -3, robot: 250 })).toEqual({ style: "natural", pitch: 0, robot: 100 });
    expect(normalizeVoiceSettings({ pitch: Number.NaN }).pitch).toBe(0);
  });
});

describe("chainParams", () => {
  it("natural bypasses the chain", () => {
    const p = chainParams({ style: "natural", pitch: 4, robot: 35 });
    expect(p).toMatchObject({ ratio: 1, chainGain: 0, bypassGain: 1 });
  });
  it("robot uses the pitch ratio and keeps speech intelligible", () => {
    const p = chainParams({ style: "robot", pitch: 4, robot: 100 });
    expect(p.ratio).toBeCloseTo(1.2599, 3);
    expect(p).toMatchObject({ chainGain: 1, bypassGain: 0 });
    expect(p.ringDry).toBeGreaterThanOrEqual(0.6);
    expect(chainParams({ style: "robot", pitch: 4, robot: 0 })).toMatchObject({ ringWet: 0, combMix: 0, ringDry: 1 });
  });
});

describe("decideAudioPath (fallback)", () => {
  it("uses the chain only in robot mode with AudioWorklet", () => {
    expect(decideAudioPath({ style: "robot", hasAudioWorklet: true, chainFailed: false })).toBe("chain");
    expect(decideAudioPath({ style: "natural", hasAudioWorklet: true, chainFailed: false })).toBe("plain");
  });
  it("falls back to plain <audio> without AudioWorklet or after a failure", () => {
    expect(decideAudioPath({ style: "robot", hasAudioWorklet: false, chainFailed: false })).toBe("plain");
    expect(decideAudioPath({ style: "robot", hasAudioWorklet: true, chainFailed: true })).toBe("plain");
  });
});
