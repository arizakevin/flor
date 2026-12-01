import { getEngine } from "../config";
import { OpenAIError } from "../openai";
import { ollamaEngine } from "./ollama";
import { openaiEngine, openrouterEngine } from "./openaiCompat";
import type { CompletionRequest, TextEngine } from "./types";
import { webllmEngine } from "./webllm";

export type { CompletionRequest, Purpose, TextEngine } from "./types";

/** Resolve the engine the parent chose (throws NO_ENGINE when none). */
export function getTextEngine(): TextEngine {
  switch (getEngine()) {
    case "openai":
      return openaiEngine;
    case "openrouter":
      return openrouterEngine;
    case "ollama":
      return ollamaEngine;
    case "webllm":
      return webllmEngine;
    default:
      throw new OpenAIError("NO_ENGINE", "No AI engine has been chosen");
  }
}

/** Upper bounds so a kid's reply can never stay in "processing" forever. */
const TIMEOUT_MS = { webllm: 240_000, other: 90_000 };

/** Single entry point for every text call (chat, welcome, summary, idle). */
export function chatCompletion(req: CompletionRequest): Promise<string> {
  const engine = getTextEngine();
  const ms = getEngine() === "webllm" ? TIMEOUT_MS.webllm : TIMEOUT_MS.other;
  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      engine.cancel?.();
      reject(new OpenAIError("TIMEOUT", "The AI took too long to answer"));
    }, ms);
    engine.complete(req).then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}
