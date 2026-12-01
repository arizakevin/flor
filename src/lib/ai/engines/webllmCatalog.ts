/**
 * Curated in-browser models (WebLLM). Ids and VRAM figures come from the
 * installed @mlc-ai/web-llm prebuiltAppConfig.model_list (v0.2.89).
 */
export interface WebLLMCatalogEntry {
  id: string;
  label: string;
  /** vram_required_MB from the WebLLM config. */
  vramRequiredMb: number;
  /** Rough one-time download size shown to parents (about the same as VRAM for q4 models). */
  approxDownloadGb: number;
  /** context_window_size override from the WebLLM config (tokens). */
  contextWindow: number;
}

export const WEBLLM_CATALOG: WebLLMCatalogEntry[] = [
  {
    id: "Llama-3.2-3B-Instruct-q4f16_1-MLC",
    label: "Llama 3.2 3B",
    vramRequiredMb: 2263.69,
    approxDownloadGb: 2.0,
    contextWindow: 4096,
  },
];

/**
 * Models that were offered before and removed after the safety check (see
 * SAFETY_CHECK_2026-11-30.md). Their cached files can still be deleted.
 */
export const REMOVED_MODEL_IDS: string[] = [
  "Qwen2.5-3B-Instruct-q4f16_1-MLC",
  "gemma-2-2b-it-q4f16_1-MLC",
];

export function getCatalogEntry(id: string): WebLLMCatalogEntry | undefined {
  return WEBLLM_CATALOG.find((e) => e.id === id);
}
