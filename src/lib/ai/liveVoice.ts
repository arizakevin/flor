import type { EngineId } from "./config";

/**
 * Realtime (live) voice starts only with the OpenAI engine, a saved key, the
 * parent's live-voice opt-in and WebRTC. Everything else uses the text path
 * (chat model) with the browser's free speech recognition and synthesis.
 */
export function canUseRealtime(opts: {
  engine: EngineId;
  apiKey: string;
  liveVoice: boolean;
  hasWebRTC: boolean;
}): boolean {
  return (
    opts.engine === "openai" &&
    opts.apiKey.length > 0 &&
    opts.liveVoice === true &&
    opts.hasWebRTC
  );
}

const SHORT_ANSWERS = new Set(
  "yes no yeah yep nope ok okay sure more stop hi hello hey bye thanks si vale ya mas para hola adios gracias bien".split(" ")
);

/** Common speech-to-text hallucinations on silence or background noise. */
const NOISE_PHRASES =
  /^(thanks for watching|thank you for watching|subtitles? by|gracias por ver|subtitulos|amara\.org|you|bye|\.+|\[.*\]|\(.*\)|music|musica|♪+)[.!? ]*$/i;

/**
 * A transcript too short or noisy to answer: no response is created (saves a
 * paid realtime turn). One-word answers a child would really give are kept.
 */
export function shouldIgnoreTranscript(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (!/[\p{L}\p{N}]/u.test(t)) return true;
  const plain = t.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
  if (NOISE_PHRASES.test(plain)) return true;
  const words = plain.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  if (words.length >= 2) return false;
  return !SHORT_ANSWERS.has(words[0] ?? "");
}

/** Hang up after this long without the child speaking or Flor answering. */
export const LIVE_IDLE_HANGUP_MS = 45_000;
/** Keep roughly this many turns (user + assistant pairs) in the live conversation. */
export const LIVE_MAX_TURNS = 8;
/** Per-response cap for live voice. */
export const LIVE_MAX_OUTPUT_TOKENS = 300;
