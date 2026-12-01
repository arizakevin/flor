/**
 * Minimal OpenAI client built on fetch. No SDK, no proxy: requests go from the
 * browser straight to api.openai.com using the parent's own key.
 */
import { OPENAI_API_BASE, getApiKey } from "./config";

export type OpenAIErrorCode =
  | "NO_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "MODEL_NOT_FOUND"
  | "NETWORK"
  | "NO_ENGINE"
  | "OLLAMA_UNREACHABLE"
  | "WEBGPU_UNAVAILABLE"
  | "MODEL_NOT_INSTALLED"
  | "WEBLLM_OOM"
  | "WEBLLM_CONTEXT"
  | "WEBLLM_DEVICE_LOST"
  | "TIMEOUT"
  | "API_ERROR";

export class OpenAIError extends Error {
  code: OpenAIErrorCode;
  status?: number;
  constructor(code: OpenAIErrorCode, message: string, status?: number) {
    super(message);
    this.name = "OpenAIError";
    this.code = code;
    this.status = status;
  }
}

function requireKey(): string {
  const key = getApiKey();
  if (!key) {
    throw new OpenAIError("NO_API_KEY", "No OpenAI API key is set");
  }
  return key;
}

export function authHeaders(key: string, extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${key}`, ...extra };
}

export async function toError(res: Response): Promise<OpenAIError> {
  let detail = "";
  let apiCode = "";
  try {
    const body = await res.json();
    detail = body?.error?.message ?? "";
    apiCode = body?.error?.code ?? "";
  } catch {
    // body was not JSON
  }
  if (res.status === 401) {
    return new OpenAIError("INVALID_API_KEY", detail || "Invalid API key", 401);
  }
  if (res.status === 429) {
    const quota = apiCode === "insufficient_quota";
    return new OpenAIError(
      quota ? "QUOTA_EXCEEDED" : "RATE_LIMITED",
      detail || "Too many requests",
      429
    );
  }
  if (res.status === 404 || apiCode === "model_not_found") {
    return new OpenAIError("MODEL_NOT_FOUND", detail || "Model not found", res.status);
  }
  return new OpenAIError(
    "API_ERROR",
    `OpenAI API error: ${res.status}${detail ? ` - ${detail}` : ""}`,
    res.status
  );
}

export async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    throw new OpenAIError(
      "NETWORK",
      err instanceof Error ? err.message : "Network error"
    );
  }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompatEndpoint {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Send reasoning_effort (OpenAI only; dropped on a 400). */
  reasoning?: boolean;
  extraHeaders?: Record<string, string>;
}

export interface CompatOptions {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  json?: boolean;
}

/**
 * POST {baseUrl}/chat/completions on any OpenAI-compatible endpoint (OpenAI,
 * OpenRouter, ...). Returns the first choice's text. Optional parameters that a
 * model rejects (temperature, reasoning_effort, JSON mode) are dropped and the
 * request is retried.
 */
export async function compatCompletion(
  ep: CompatEndpoint,
  opts: CompatOptions
): Promise<string> {
  const base = ep.baseUrl.replace(/\/+$/, "");
  const flags = {
    temp: opts.temperature !== undefined,
    reasoning: !!ep.reasoning,
    json: !!opts.json,
  };

  const send = () =>
    request(`${base}/chat/completions`, {
      method: "POST",
      headers: authHeaders(ep.apiKey, {
        "Content-Type": "application/json",
        ...(ep.extraHeaders ?? {}),
      }),
      body: JSON.stringify({
        model: ep.model,
        messages: opts.messages,
        response_format: flags.json ? { type: "json_object" } : undefined,
        // max_completion_tokens is accepted by both older and newer chat models
        max_completion_tokens: opts.maxTokens,
        temperature: flags.temp ? opts.temperature : undefined,
        // Keep hidden reasoning small on reasoning models
        reasoning_effort: flags.reasoning ? "low" : undefined,
      }),
    });

  let res = await send();

  for (let i = 0; i < 3 && res.status === 400; i++) {
    const detail = await res.clone().text();
    if (flags.reasoning && /reasoning_effort/i.test(detail)) flags.reasoning = false;
    else if (flags.temp && /temperature/i.test(detail)) flags.temp = false;
    else if (flags.json && /response_format|json/i.test(detail)) flags.json = false;
    else break;
    res = await send();
  }

  if (!res.ok) throw await toError(res);

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

/** Cheap key check: GET /v1/models. Resolves on success, throws OpenAIError otherwise. */
export async function testApiKey(key?: string): Promise<void> {
  const k = key ?? requireKey();
  const res = await request(`${OPENAI_API_BASE}/models`, {
    method: "GET",
    headers: authHeaders(k),
  });
  if (!res.ok) throw await toError(res);
}

export interface RealtimeSessionOptions {
  model: string;
  voice: string;
  instructions: string;
  transcriptionModel: string;
}

/**
 * GA Realtime API, step 1: mint an ephemeral client secret using the parent's
 * key (POST /v1/realtime/client_secrets). The browser then uses the returned
 * value for the WebRTC SDP exchange (see RealtimeFlorAdapter).
 */
export async function createRealtimeClientSecret(
  opts: RealtimeSessionOptions
): Promise<string> {
  const key = requireKey();
  const res = await request(`${OPENAI_API_BASE}/realtime/client_secrets`, {
    method: "POST",
    headers: authHeaders(key, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      session: {
        type: "realtime",
        model: opts.model,
        instructions: opts.instructions,
        audio: {
          output: { voice: opts.voice },
          // No language hint so transcription auto-detects (multilingual)
          input: { transcription: { model: opts.transcriptionModel } },
        },
      },
    }),
  });
  if (!res.ok) throw await toError(res);

  const data = await res.json();
  const secret = data.value ?? data.client_secret?.value;
  if (!secret) {
    throw new OpenAIError("API_ERROR", "No ephemeral key in session response");
  }
  return secret as string;
}
