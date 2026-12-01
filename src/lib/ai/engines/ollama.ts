/**
 * Ollama on this computer. Adapted from the shared chat-panel adapter, reduced
 * to non-streaming text. Ollama must allow this page's origin (OLLAMA_ORIGINS).
 */
import { useAISettings, OLLAMA_DEFAULT_BASE_URL } from "../config";
import { OpenAIError } from "../openai";
import type { TextEngine } from "./types";

function base(): string {
  return (useAISettings.getState().ollama.baseUrl.trim() || OLLAMA_DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export const ollamaEngine: TextEngine = {
  async complete(req) {
    const { model } = useAISettings.getState().ollama;
    if (!model.trim()) throw new OpenAIError("NO_ENGINE", "No Ollama model selected");

    const send = (think: boolean) =>
      fetch(`${base()}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model.trim(),
          messages: req.messages,
          stream: false,
          format: req.json ? "json" : undefined,
          // Thinking models would spend the token budget reasoning: turn it off.
          // Models without thinking support reject the flag; we retry without it.
          think: think ? false : undefined,
          options: {
            num_predict: req.maxTokens,
            temperature: req.temperature,
          },
        }),
      });

    let res: Response;
    try {
      res = await send(true);
      if (res.status === 400) {
        const detail = await res.clone().text();
        if (/think/i.test(detail)) res = await send(false);
      }
    } catch {
      throw new OpenAIError("OLLAMA_UNREACHABLE", "Could not reach Ollama");
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      if (res.status === 404 || /not found/i.test(text)) {
        throw new OpenAIError("MODEL_NOT_FOUND", text || "Model not found", res.status);
      }
      throw new OpenAIError("API_ERROR", `Ollama error ${res.status}: ${text.slice(0, 200)}`, res.status);
    }
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? "";
  },
};

/** Installed models from GET /api/tags (embedding-only models are hidden). */
export async function listOllamaModels(baseUrl?: string): Promise<string[]> {
  const url = (baseUrl?.trim() || base()).replace(/\/+$/, "");
  let res: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    res = await fetch(`${url}/api/tags`, { signal: controller.signal });
  } catch {
    throw new OpenAIError("OLLAMA_UNREACHABLE", "Could not reach Ollama");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new OpenAIError("API_ERROR", `Ollama error ${res.status}`, res.status);
  const data = (await res.json()) as { models?: { name?: string }[] };
  return (data.models ?? [])
    .map((m) => m.name ?? "")
    .filter((n) => n && !/embed/i.test(n))
    .sort((a, b) => a.localeCompare(b));
}
