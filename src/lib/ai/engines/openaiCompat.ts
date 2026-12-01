import { getModel, useAISettings } from "../config";
import { OPENAI_API_BASE } from "../config";
import {
  authHeaders,
  compatCompletion,
  OpenAIError,
  request,
  toError,
} from "../openai";
import type { TextEngine } from "./types";

/** OpenAI itself: models come from the AI settings, reasoning_effort is sent. */
export const openaiEngine: TextEngine = {
  complete(req) {
    const { apiKey } = useAISettings.getState();
    if (!apiKey) throw new OpenAIError("NO_API_KEY", "No OpenAI API key is set");
    return compatCompletion(
      {
        baseUrl: OPENAI_API_BASE,
        apiKey,
        model: getModel(req.purpose === "idle" ? "idleModel" : "chatModel"),
        reasoning: true,
      },
      req
    );
  },
};

/** OpenRouter or any OpenAI-compatible endpoint (base URL, key and model are user-set). */
export const openrouterEngine: TextEngine = {
  complete(req) {
    const { openrouter } = useAISettings.getState();
    if (!openrouter.apiKey || !openrouter.model.trim()) {
      throw new OpenAIError("NO_ENGINE", "OpenRouter key or model is missing");
    }
    return compatCompletion(
      {
        baseUrl: openrouter.baseUrl.trim() || "https://openrouter.ai/api/v1",
        apiKey: openrouter.apiKey,
        model: openrouter.model.trim(),
        extraHeaders: { "X-Title": "Flor" },
      },
      req
    );
  },
};

/** Checks the key (OpenRouter) and lists model ids from the /models endpoint (used by "Test"). */
export async function listCompatModels(
  baseUrl: string,
  apiKey: string
): Promise<string[]> {
  const base = baseUrl.replace(/\/+$/, "");
  // OpenRouter lists models without a key, so check the key itself first
  if (/(^|\/\/)([^/]*\.)?openrouter\.ai/i.test(base)) {
    const keyRes = await request(`${base}/key`, {
      method: "GET",
      headers: authHeaders(apiKey),
    });
    if (!keyRes.ok) throw await toError(keyRes);
  }
  const res = await request(`${base}/models`, {
    method: "GET",
    headers: authHeaders(apiKey),
  });
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => m.id).sort((a, b) => a.localeCompare(b));
}
