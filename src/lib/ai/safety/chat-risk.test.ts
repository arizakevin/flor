import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock the engine layer: the classifier prompt gets a label, the chat gets JSON
const seen: string[] = [];
vi.mock("../engines", () => ({
  chatCompletion: vi.fn(async (req: { messages: { content: string }[] }) => {
    const system = req.messages[0]?.content ?? "";
    if (system.startsWith("You are a child-safety classifier")) {
      seen.push("risk");
      return "stranger";
    }
    seen.push("chat");
    return '{"response":"A fun fact about octopuses!","shouldCheckMemory":false,"selectedMemoryKeys":[],"saveInMemory":null}';
  }),
}));

import { memoryChat } from "../chat";
import { clearRiskCache, useSafetyLog } from "./index";

beforeEach(() => {
  seen.length = 0;
  clearRiskCache();
  useSafetyLog.getState().clear();
});

describe("memoryChat with the AI risk check", () => {
  it("replaces the reply and writes an ai-check entry to the safety log", async () => {
    const res = await memoryChat({
      message: "A person I met on a game keeps asking where my school is and says it should stay between us",
      language: "en",
    });
    expect(res.response).toMatch(/grown-up/);
    const entry = useSafetyLog.getState().entries[0];
    expect(entry).toMatchObject({ kind: "input", category: "stranger", source: "ai-check" });
    expect(entry.text).toContain("game");
    // Persisted for the parent view and reads from localStorage-backed state
    expect(useSafetyLog.getState().entries).toHaveLength(1);
  });
});
