import { describe, expect, it } from "vitest";
import { migrateAISettings } from "./config";
import { canUseRealtime, shouldIgnoreTranscript } from "./liveVoice";

const base = { engine: "openai" as const, apiKey: "sk-x", liveVoice: true, hasWebRTC: true };

describe("canUseRealtime", () => {
  it("needs openai + key + liveVoice + WebRTC", () => {
    expect(canUseRealtime(base)).toBe(true);
    expect(canUseRealtime({ ...base, liveVoice: false })).toBe(false);
    expect(canUseRealtime({ ...base, apiKey: "" })).toBe(false);
    expect(canUseRealtime({ ...base, hasWebRTC: false })).toBe(false);
  });
  it.each(["none", "openrouter", "ollama", "webllm"] as const)("never on %s", (engine) => {
    expect(canUseRealtime({ ...base, engine })).toBe(false);
  });
});

describe("migrateAISettings", () => {
  it("v0 saves keep their key engine and get liveVoice=false", () => {
    expect(migrateAISettings({ apiKey: "sk-1" }, 0)).toMatchObject({ engine: "openai", liveVoice: false });
    expect(migrateAISettings({ apiKey: "" }, 0)).toMatchObject({ engine: "none", liveVoice: false });
  });
  it("v1 saves get liveVoice=false and keep their engine", () => {
    expect(migrateAISettings({ engine: "openai", apiKey: "sk-1" }, 1)).toMatchObject({ engine: "openai", liveVoice: false });
    expect(migrateAISettings({ engine: "ollama" }, 1)).toMatchObject({ engine: "ollama", liveVoice: false });
  });
  it("v2 saves are untouched", () => {
    expect(migrateAISettings({ engine: "openai", liveVoice: true }, 2)).toMatchObject({ liveVoice: true });
  });
});

describe("shouldIgnoreTranscript", () => {
  it.each(["", "   ", "...", "♪♪", "[music]", "Thanks for watching!", "mm", "uh"])("ignores %j", (t) => {
    expect(shouldIgnoreTranscript(t)).toBe(true);
  });
  it.each(["yes", "No", "sí", "hola", "tell me more", "why is the sky blue", "cuéntame un cuento"])("keeps %j", (t) => {
    expect(shouldIgnoreTranscript(t)).toBe(false);
  });
});
