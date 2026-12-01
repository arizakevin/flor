import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConversationLoop,
  LOOP_TIMING,
  speechWatchdogMs,
  type LoopEndReason,
} from "./conversationLoop";

function setup() {
  const log = {
    starts: 0,
    stops: 0,
    turns: [] as string[],
    ends: [] as LoopEndReason[],
    interim: [] as string[],
  };
  let listening = false;
  const loop = new ConversationLoop({
    startRecognition: () => {
      log.starts++;
      listening = true;
    },
    stopRecognition: () => {
      log.stops++;
      listening = false;
    },
    onTurn: (t) => log.turns.push(t),
    onEnd: (r) => log.ends.push(r),
    onInterim: (t) => log.interim.push(t),
  });
  return { loop, log, isListening: () => listening };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("turn-taking", () => {
  it("starts listening on start()", () => {
    const { loop, log } = setup();
    loop.start();
    expect(loop.state).toBe("listening");
    expect(log.starts).toBe(1);
  });

  it("ends the turn after ~1.2 s of silence following the last result", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("tell me", false);
    vi.advanceTimersByTime(1000);
    loop.handleResult("tell me about dinosaurs", false); // resets the silence timer
    vi.advanceTimersByTime(1100);
    expect(log.turns).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(log.turns).toEqual(["tell me about dinosaurs"]);
    expect(loop.state).toBe("thinking");
  });

  it("ends the turn at once on a final result", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("why is the sky blue", true);
    expect(log.turns).toEqual(["why is the sky blue"]);
  });

  it("ignores empty, one-word-noise and short turns, then listens again", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("uh", true);
    expect(log.turns).toEqual([]);
    expect(loop.state).toBe("listening");
    vi.advanceTimersByTime(LOOP_TIMING.restartDelayMs + 10);
    expect(log.starts).toBe(2); // restarted
    loop.handleResult("...", true);
    loop.handleResult("   ", true);
    expect(log.turns).toEqual([]);
  });

  it("keeps real one-word answers", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("sí", true);
    expect(log.turns).toEqual(["sí"]);
  });

  it("shows interim text while listening", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("hola flor", false);
    expect(log.interim).toContain("hola flor");
  });
});

describe("idle end", () => {
  it("ends the conversation after 45 s without speech", () => {
    const { loop, log } = setup();
    loop.start();
    vi.advanceTimersByTime(LOOP_TIMING.idleMs - 1);
    expect(log.ends).toEqual([]);
    vi.advanceTimersByTime(2);
    expect(log.ends).toEqual(["idle"]);
    expect(loop.active).toBe(false);
  });

  it("speech resets the idle timer, and it does not run while Flor thinks or speaks", () => {
    const { loop, log } = setup();
    loop.start();
    vi.advanceTimersByTime(40_000);
    loop.handleResult("tell me a story please", true); // turn -> thinking
    vi.advanceTimersByTime(120_000); // a long reply
    expect(log.ends).toEqual([]);
    loop.replyShown({ willSpeak: true, textLength: 20_000 });
    loop.speakingChanged(true);
    vi.advanceTimersByTime(60_000);
    expect(log.ends).toEqual([]);
    loop.speakingChanged(false);
    vi.advanceTimersByTime(LOOP_TIMING.guardMs + 10);
    expect(loop.state).toBe("listening");
    vi.advanceTimersByTime(LOOP_TIMING.idleMs + 10);
    expect(log.ends).toEqual(["idle"]);
  });

  it("end() by the user stops recognition and reports user", () => {
    const { loop, log, isListening } = setup();
    loop.start();
    loop.end("user");
    expect(log.ends).toEqual(["user"]);
    expect(isListening()).toBe(false);
    expect(loop.state).toBe("off");
  });
});

describe("restarts and errors", () => {
  it("restarts when the recognizer ends on its own", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleRecognizerEnd();
    vi.advanceTimersByTime(LOOP_TIMING.restartDelayMs + 10);
    expect(log.starts).toBe(2);
    expect(loop.state).toBe("listening");
  });

  it("an unexpected end with pending text turns it into a turn", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("what do octopuses eat", false);
    loop.handleRecognizerEnd();
    expect(log.turns).toEqual(["what do octopuses eat"]);
  });

  it("permission errors end the loop with 'denied'", () => {
    for (const code of ["not-allowed", "service-not-allowed"]) {
      const { loop, log } = setup();
      loop.start();
      loop.handleRecognizerError(code);
      expect(log.ends).toEqual(["denied"]);
    }
  });

  it("no-speech and network errors restart quietly a few times, then give up", () => {
    const { loop, log } = setup();
    loop.start();
    for (let i = 0; i < LOOP_TIMING.maxQuietRetries; i++) {
      loop.handleRecognizerError(i % 2 ? "network" : "no-speech");
      loop.handleRecognizerEnd();
      vi.advanceTimersByTime(LOOP_TIMING.restartDelayMs + 10);
    }
    expect(log.ends).toEqual([]);
    expect(log.starts).toBe(1 + LOOP_TIMING.maxQuietRetries);
    loop.handleRecognizerError("no-speech");
    expect(log.ends).toEqual(["error"]);
  });

  it("a result resets the quiet-retry count", () => {
    const { loop, log } = setup();
    loop.start();
    for (let i = 0; i < 3; i++) loop.handleRecognizerError("no-speech");
    loop.handleResult("hello there flor", false);
    for (let i = 0; i < 3; i++) loop.handleRecognizerError("no-speech");
    expect(log.ends).toEqual([]);
  });

  it("a stuck recognizer (restart storm) ends with error", () => {
    const { loop, log } = setup();
    loop.start();
    for (let i = 0; i < LOOP_TIMING.maxRestartsInWindow + 2 && loop.active; i++) {
      loop.handleRecognizerEnd();
      vi.advanceTimersByTime(LOOP_TIMING.restartDelayMs + 5);
    }
    expect(log.ends).toEqual(["error"]);
  });
});

describe("no listening while Flor speaks", () => {
  it("stops recognition before speaking and only listens again after the guard", () => {
    const { loop, log, isListening } = setup();
    loop.start();
    loop.handleResult("tell me a joke please", true);
    expect(isListening()).toBe(false); // stopped at end of turn
    loop.replyShown({ willSpeak: true, textLength: 60 });
    expect(loop.state).toBe("speaking");
    loop.speakingChanged(true);
    // Late events from the recognizer while speaking are ignored
    loop.handleResult("echo of flor", true);
    loop.handleRecognizerEnd();
    vi.advanceTimersByTime(5000);
    expect(log.starts).toBe(1);
    expect(log.turns).toEqual(["tell me a joke please"]);
    loop.speakingChanged(false);
    expect(isListening()).toBe(false); // still in the guard
    vi.advanceTimersByTime(LOOP_TIMING.guardMs - 1);
    expect(isListening()).toBe(false);
    vi.advanceTimersByTime(2);
    expect(isListening()).toBe(true);
    expect(log.starts).toBe(2);
  });

  it("speech starting during the guard cancels the pending listen", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("say something please", true);
    loop.replyShown({ willSpeak: true, textLength: 50 });
    loop.speakingChanged(true);
    loop.speakingChanged(false);
    vi.advanceTimersByTime(100);
    loop.speakingChanged(true); // e.g. Repeat
    vi.advanceTimersByTime(1000);
    expect(log.starts).toBe(1);
    expect(loop.state).toBe("speaking");
  });

  it("speech the loop did not start (Repeat) also pauses listening", () => {
    const { loop, isListening } = setup();
    loop.start();
    loop.speakingChanged(true);
    expect(isListening()).toBe(false);
    expect(loop.state).toBe("speaking");
  });

  it("without TTS the loop listens again right after the reply", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("what is a rainbow", true);
    loop.replyShown({ willSpeak: false, textLength: 40 });
    expect(loop.state).toBe("listening");
    expect(log.starts).toBe(2);
  });

  it("watchdog: carries on when speechSynthesis never fires onend", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("tell me a long story", true);
    loop.replyShown({ willSpeak: true, textLength: 500 });
    loop.speakingChanged(true); // started, but the end never comes
    vi.advanceTimersByTime(speechWatchdogMs(500) - 10);
    expect(loop.state).toBe("speaking");
    vi.advanceTimersByTime(20 + LOOP_TIMING.guardMs + 10);
    expect(loop.state).toBe("listening");
    expect(log.starts).toBe(2);
  });

  it("carries on when speech never starts at all", () => {
    const { loop } = setup();
    loop.start();
    loop.handleResult("hello flor how are you", true);
    loop.replyShown({ willSpeak: true, textLength: 30 });
    vi.advanceTimersByTime(LOOP_TIMING.speechStartTimeoutMs + LOOP_TIMING.guardMs + 20);
    expect(loop.state).toBe("listening");
  });

  it("a failed reply goes back to listening", () => {
    const { loop, log } = setup();
    loop.start();
    loop.handleResult("what is the moon made of", true);
    loop.replyFailed();
    vi.advanceTimersByTime(LOOP_TIMING.restartDelayMs + 10);
    expect(loop.state).toBe("listening");
    expect(log.starts).toBe(2);
  });
});

describe("entering after a preset or typed message", () => {
  it("start({listen:false}) waits for the reply, then listens", () => {
    const { loop, log } = setup();
    loop.start({ listen: false });
    expect(loop.state).toBe("thinking");
    expect(log.starts).toBe(0);
    loop.replyShown({ willSpeak: true, textLength: 80 });
    loop.speakingChanged(true);
    loop.speakingChanged(false);
    vi.advanceTimersByTime(LOOP_TIMING.guardMs + 10);
    expect(loop.state).toBe("listening");
    expect(log.starts).toBe(1);
  });
});
