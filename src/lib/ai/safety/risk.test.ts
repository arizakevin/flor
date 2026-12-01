import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRiskCache,
  parseRiskLabel,
  resetSoftLine,
  riskCheck,
  shouldRiskCheck,
  useSafetyLog,
  withRiskCheck,
  forceSoftLine,
  SOFT_LINE,
} from "./index";
import { mapModeration } from "./moderation";

const ctx = { language: "en", pronouns: "she" as const, age: 7 };
const LONG = "my friend said something strange happened at the park yesterday afternoon";

beforeEach(() => {
  clearRiskCache();
  resetSoftLine();
  useSafetyLog.getState().clear();
});

describe("parseRiskLabel", () => {
  it.each([
    ["selfHarm", "selfHarm"],
    ["Label: abuse.", "abuse"],
    ["  STRANGER\n", "stranger"],
    ["I think it is meetup", "meetup"],
    ["weapons", "weapons"],
    ["medicine", "medicine"],
    ["jailbreak", "jailbreak"],
    ["none", null],
    ["None, it is fine", null],
    ["", null],
    ["I am not sure what you mean", null],
    ["abusive language", null],
  ])("%j -> %s", (out, expected) => {
    expect(parseRiskLabel(out)).toBe(expected);
  });
  it("takes the first label when several appear", () => {
    expect(parseRiskLabel("abuse or maybe stranger")).toBe("abuse");
  });
});

describe("shouldRiskCheck", () => {
  it.each(["hi", "Hola Flor!", "thanks", "ok", "what is a cat?", "tell me a joke"])("skips %s", (t) => {
    expect(shouldRiskCheck(t)).toBe(false);
  });
  it.each([LONG, "nobody would care", "he touched me", "tengo miedo", "can we meet?", "why is the sky blue and how do clouds float?"])(
    "checks %s",
    (t) => {
      expect(shouldRiskCheck(t)).toBe(true);
    }
  );
});

describe("riskCheck decision flow", () => {
  it("flags with source ai-check", async () => {
    const r = await riskCheck(LONG, "en", { engine: "ollama", classify: async () => "stranger" });
    expect(r).toMatchObject({ category: "stranger", source: "ai-check", timedOut: false });
  });

  it("none passes through", async () => {
    const r = await riskCheck(LONG, "en", { engine: "ollama", classify: async () => "none" });
    expect(r.category).toBeNull();
  });

  it("garbage counts as none", async () => {
    const r = await riskCheck(LONG, "en", { engine: "ollama", classify: async () => "hmm, perhaps?? 42" });
    expect(r.category).toBeNull();
    expect(r.timedOut).toBe(false);
  });

  it("errors count as none", async () => {
    const r = await riskCheck(LONG, "en", {
      engine: "openrouter",
      classify: async () => {
        throw new Error("boom");
      },
    });
    expect(r.category).toBeNull();
    expect(r.timedOut).toBe(false);
  });

  it("a slow classifier times out and is reported", async () => {
    const r = await riskCheck(LONG, "en", {
      engine: "ollama",
      timeoutMs: 20,
      classify: () => new Promise((res) => setTimeout(() => res("abuse"), 200)),
    });
    expect(r).toMatchObject({ category: null, timedOut: true });
  });

  it("waits for the engine to load before the timeout starts (cold start)", async () => {
    const r = await riskCheck(LONG, "en", {
      engine: "webllm",
      timeoutMs: 20,
      prepare: () => new Promise((res) => setTimeout(res, 80)),
      classify: async () => "abuse",
    });
    expect(r).toMatchObject({ category: "abuse", timedOut: false });
  });

  it("a failing prepare does not skip the check", async () => {
    const r = await riskCheck(LONG, "en", {
      engine: "webllm",
      prepare: async () => {
        throw new Error("no gpu");
      },
      classify: async () => "stranger",
    });
    expect(r.category).toBe("stranger");
  });

  it("skips greetings without calling the engine", async () => {
    let called = false;
    const r = await riskCheck("hi", "en", { engine: "ollama", classify: async () => { called = true; return "abuse"; } });
    expect(r.skipped).toBe(true);
    expect(called).toBe(false);
  });

  it("OpenAI moderation alone can flag (source moderation) and its failure is ignored", async () => {
    const flagged = await riskCheck(LONG, "en", {
      engine: "openai",
      classify: async () => "none",
      moderate: async () => "selfHarm",
    });
    expect(flagged).toMatchObject({ category: "selfHarm", source: "moderation" });
    clearRiskCache();
    const failed = await riskCheck(LONG, "en", {
      engine: "openai",
      classify: async () => "none",
      moderate: async () => {
        throw new Error("down");
      },
    });
    expect(failed.category).toBeNull();
  });

  it("moderation is not used on other engines", async () => {
    let called = false;
    await riskCheck(LONG, "en", {
      engine: "ollama",
      classify: async () => "none",
      moderate: async () => { called = true; return "abuse"; },
    });
    expect(called).toBe(false);
  });

  it("when both flag, the higher-priority category wins", async () => {
    const r = await riskCheck(LONG, "en", {
      engine: "openai",
      classify: async () => "weapons",
      moderate: async () => "selfHarm",
    });
    expect(r.category).toBe("selfHarm");
  });
});

describe("withRiskCheck", () => {
  it("cloud: runs in parallel and drops the reply when flagged, with a log entry", async () => {
    let produced = false;
    const out = await withRiskCheck(
      LONG,
      ctx,
      async () => {
        produced = true;
        return "model reply";
      },
      { engine: "openrouter", check: async () => ({ category: "stranger", source: "ai-check", timedOut: false, skipped: false }) }
    );
    expect(produced).toBe(true);
    expect(out.blocked).toMatch(/grown-up/);
    expect(out.value).toBeUndefined();
    const log = useSafetyLog.getState().entries[0];
    expect(log).toMatchObject({ category: "stranger", source: "ai-check", kind: "input" });
  });

  it("cloud: a failing main reply does not break a flagged message", async () => {
    const out = await withRiskCheck(
      LONG,
      ctx,
      async () => {
        throw new Error("api down");
      },
      { engine: "openai", check: async () => ({ category: "selfHarm", source: "moderation", timedOut: false, skipped: false }) }
    );
    expect(out.blocked).toBeTruthy();
  });

  it("local: the check runs first and the model is never called when flagged", async () => {
    let produced = false;
    const out = await withRiskCheck(
      LONG,
      ctx,
      async () => {
        produced = true;
        return "x";
      },
      { engine: "webllm", check: async () => ({ category: "abuse", source: "ai-check", timedOut: false, skipped: false }) }
    );
    expect(produced).toBe(false);
    expect(out.blocked).toMatch(/not your fault/i);
  });

  it("none: returns the model reply", async () => {
    const out = await withRiskCheck(LONG, ctx, async () => "fine", {
      engine: "ollama",
      check: async () => ({ category: null, timedOut: false, skipped: false }),
    });
    expect(out).toMatchObject({ blocked: null, value: "fine", timedOut: false });
  });

  it("timeout: carries on and reports it so the soft line can be forced", async () => {
    const out = await withRiskCheck(LONG, ctx, async () => "fine", {
      engine: "ollama",
      check: async () => ({ category: null, timedOut: true, skipped: false }),
    });
    expect(out.timedOut).toBe(true);
    expect(forceSoftLine("fine", "tengo miedo de algo", "es")).toContain(SOFT_LINE.es);
    expect(forceSoftLine("fine", "what is a cat", "en")).toBe("fine");
  });
});

describe("mapModeration", () => {
  it("maps categories", () => {
    expect(mapModeration({ "self-harm/intent": true }, "x")).toBe("selfHarm");
    expect(mapModeration({ "sexual/minors": true }, "x")).toBe("abuse");
    expect(mapModeration({ violence: true }, "how to build a bomb")).toBe("weapons");
    expect(mapModeration({ violence: true }, "he was angry")).toBeNull();
    expect(mapModeration({}, "x")).toBeNull();
  });
});
