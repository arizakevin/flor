/**
 * Central place for everything the AI layer needs to know about models and
 * the OpenAI API key.
 *
 * Default model ids were checked against the OpenAI docs on 2026-11-30:
 * - gpt-4o / gpt-4o-mini shut down on 2027-01-14, so chat and idle default to
 *   `gpt-6-luna`.
 * - `gpt-4o-mini-realtime-preview` was shut down on 2026-05-07; the realtime
 *   default is `gpt-realtime-2.1-mini` (GA Realtime API).
 * - `whisper-1` shuts down on 2027-02-26; input transcription defaults to
 *   `gpt-transcribe`.
 * OpenAI renames and retires models over time, so check
 * https://platform.openai.com/docs/models if a request fails with
 * "model not found". Parents can override every value in Settings.
 *
 * Engines: OpenAI (key, also the only one with realtime voice), OpenRouter or any
 * OpenAI-compatible endpoint, Ollama on this computer, or a model that runs in
 * the browser (WebLLM). Keys are stored in localStorage on this device only and
 * are sent only to the endpoint of the engine they belong to.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getCatalogEntry } from "./engines/webllmCatalog";

export interface AIModelSettings {
  /** Text chat, welcome messages and conversation summaries. */
  chatModel: string;
  /** Idle prompts ("are you still there?") and random chat starters. */
  idleModel: string;
  /** Realtime (WebRTC) voice model. */
  realtimeModel: string;
  /** Realtime input transcription model. */
  transcriptionModel: string;
}

export const DEFAULT_AI_SETTINGS: AIModelSettings = {
  chatModel: "gpt-6-luna",
  idleModel: "gpt-6-luna",
  realtimeModel: "gpt-realtime-2.1-mini",
  transcriptionModel: "gpt-transcribe",
};

/** Default realtime voice; the voice is a child-facing preference (preferredRealtimeVoice). */
export const DEFAULT_REALTIME_VOICE = "coral";

/**
 * Temperatures the old backend used (welcome 0.8, idle 0.7). Newer models may
 * reject a custom temperature, so it is only sent when `sendTemperature` is on.
 */
export const DEFAULT_TEMPERATURE = { welcome: 0.8, idle: 0.7 };

export const OPENAI_API_BASE = "https://api.openai.com/v1";

/** localStorage key holding the settings (including the API key). */
export const AI_SETTINGS_STORAGE_KEY = "flor-ai-settings";

/** Which "brain" answers Flor's text (and, for openai, voice) requests. */
export type EngineId = "none" | "openai" | "openrouter" | "ollama" | "webllm";

export const OPENROUTER_DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
export const OLLAMA_DEFAULT_BASE_URL = "http://localhost:11434";

export interface OpenRouterSettings {
  /** Any OpenAI-compatible base URL, e.g. https://openrouter.ai/api/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface OllamaSettings {
  baseUrl: string;
  model: string;
}

export interface WebLLMSettings {
  /** Model id from the WebLLM prebuilt list (see engines/webllmCatalog.ts). */
  modelId: string;
}

interface AISettingsState extends AIModelSettings {
  /** Chosen engine. "none" until a parent picks one. */
  engine: EngineId;
  setEngine: (e: EngineId) => void;
  openrouter: OpenRouterSettings;
  setOpenRouter: (p: Partial<OpenRouterSettings>) => void;
  ollama: OllamaSettings;
  setOllama: (p: Partial<OllamaSettings>) => void;
  webllm: WebLLMSettings;
  setWebLLM: (p: Partial<WebLLMSettings>) => void;
  /** OpenAI API key (engine "openai"). */
  apiKey: string;
  /**
   * Live (realtime) voice with OpenAI: natural, but costs more. Off by default:
   * the OpenAI engine then uses the text model plus the browser's free voice.
   */
  liveVoice: boolean;
  setLiveVoice: (v: boolean) => void;
  /** Send explicit temperature values (off by default; some models reject them). */
  sendTemperature: boolean;
  setSendTemperature: (v: boolean) => void;
  setApiKey: (key: string) => void;
  forgetApiKey: () => void;
  setModels: (models: Partial<AIModelSettings>) => void;
  resetModels: () => void;
}

/**
 * Migrate saved AI settings: v0 (key-only build) users who saved an OpenAI key
 * keep using it; every older save gets liveVoice=false (cheap by default).
 */
export function migrateAISettings(
  persisted: unknown,
  version: number
): Record<string, unknown> {
  const p = { ...((persisted ?? {}) as Record<string, unknown>) };
  if (version < 1) p.engine = p.apiKey ? "openai" : "none";
  if (version < 2) p.liveVoice = false;
  return p;
}

export const useAISettings = create<AISettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_AI_SETTINGS,
      engine: "none" as EngineId,
      setEngine: (engine) => set({ engine }),
      openrouter: {
        baseUrl: OPENROUTER_DEFAULT_BASE_URL,
        apiKey: "",
        model: "",
      },
      setOpenRouter: (p) => set((s) => ({ openrouter: { ...s.openrouter, ...p } })),
      ollama: { baseUrl: OLLAMA_DEFAULT_BASE_URL, model: "" },
      setOllama: (p) => set((s) => ({ ollama: { ...s.ollama, ...p } })),
      webllm: { modelId: "" },
      setWebLLM: (p) => set((s) => ({ webllm: { ...s.webllm, ...p } })),
      apiKey: "",
      liveVoice: false,
      setLiveVoice: (liveVoice) => set({ liveVoice }),
      sendTemperature: false,
      setSendTemperature: (v) => set({ sendTemperature: v }),
      setApiKey: (key) => set({ apiKey: key.trim() }),
      forgetApiKey: () => set({ apiKey: "" }),
      setModels: (models) => set(models),
      resetModels: () => set({ ...DEFAULT_AI_SETTINGS }),
    }),
    {
      name: AI_SETTINGS_STORAGE_KEY,
      version: 2,
      migrate: (persisted, version) =>
        migrateAISettings(persisted, version) as unknown as AISettingsState,
      // Deep-merge nested engine settings so new fields keep their defaults
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AISettingsState>;
        return {
          ...current,
          ...p,
          openrouter: { ...current.openrouter, ...(p.openrouter ?? {}) },
          ollama: { ...current.ollama, ...(p.ollama ?? {}) },
          webllm: { ...current.webllm, ...(p.webllm ?? {}) },
        };
      },
    }
  )
);

/** Current key (empty string when none is set). */
export function getApiKey(): string {
  return useAISettings.getState().apiKey;
}

export function hasApiKey(): boolean {
  return getApiKey().length > 0;
}

/** Current engine id. */
export function getEngine(): EngineId {
  return useAISettings.getState().engine;
}

/**
 * True when the chosen engine has what it needs to try a request (a key, a
 * model, ...). Network reachability is not checked here.
 */
export function engineReady(s: {
  engine: EngineId;
  apiKey: string;
  openrouter: OpenRouterSettings;
  ollama: OllamaSettings;
  webllm: WebLLMSettings;
}): boolean {
  switch (s.engine) {
    case "openai":
      return s.apiKey.length > 0;
    case "openrouter":
      return s.openrouter.apiKey.length > 0 && s.openrouter.model.trim().length > 0;
    case "ollama":
      return s.ollama.model.trim().length > 0;
    case "webllm":
      // A saved model that is no longer in the catalog counts as not installed
      return !!getCatalogEntry(s.webllm.modelId);
    default:
      return false;
  }
}

export function isEngineReady(): boolean {
  return engineReady(useAISettings.getState());
}

/** Secrets that must never be exported. */
export function clearEngineSecrets(): void {
  useAISettings.setState((s) => ({
    apiKey: "",
    openrouter: { ...s.openrouter, apiKey: "" },
  }));
}

/** Returns the configured value, falling back to the default when blank. */
export function getModel(kind: keyof AIModelSettings): string {
  const value = useAISettings.getState()[kind];
  return value && value.trim() ? value.trim() : DEFAULT_AI_SETTINGS[kind];
}

/** Returns `value` only when the parent enabled explicit temperatures. */
export function temperatureOrUndefined(value: number): number | undefined {
  return useAISettings.getState().sendTemperature ? value : undefined;
}
