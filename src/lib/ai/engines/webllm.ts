/**
 * In-browser engine (WebLLM, WebGPU). Adapted from the shared chat-panel
 * adapter. @mlc-ai/web-llm is imported lazily so it never affects first paint,
 * and models are never downloaded implicitly.
 *
 * Workers: chat inference uses one long-lived worker. Downloads (installModel)
 * use a separate short-lived worker, so cancelling or finishing a download can
 * never affect a reply in progress. When the inference worker is dropped, every
 * pending request is rejected so nothing hangs.
 */
import { useAISettings } from "../config";
import { OpenAIError, type ChatMessage } from "../openai";
import { getCatalogEntry } from "./webllmCatalog";
import type { TextEngine } from "./types";

type MLCEngine = Awaited<
  ReturnType<(typeof import("@mlc-ai/web-llm"))["CreateWebWorkerMLCEngine"]>
>;

export interface InstallProgress {
  /** 0..1 */
  progress: number;
  text: string;
}

/* ------------------------------------------------------- inference worker */

let engine: MLCEngine | null = null;
let loadedModelId: string | null = null;
let loadingModelId: string | null = null;
let worker: Worker | null = null;
let loading: Promise<MLCEngine> | null = null;
const pending = new Set<(e: Error) => void>();

/** Loads, completions and removals run one at a time. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** Terminate the worker and reject everything still waiting on it. */
function dropEngine(reason = "On-device engine stopped") {
  worker?.terminate();
  worker = null;
  engine = null;
  loadedModelId = null;
  loadingModelId = null;
  loading = null;
  const err = new Error(reason);
  for (const reject of pending) reject(err);
  pending.clear();
}

/** Make a promise from the worker rejectable by dropEngine(). */
function track<T>(p: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    pending.add(reject);
    p.then(
      (v) => {
        pending.delete(reject);
        resolve(v);
      },
      (e) => {
        pending.delete(reject);
        reject(e);
      }
    );
  });
}

function loadEngine(modelId: string): Promise<MLCEngine> {
  if (engine && loadedModelId === modelId) return Promise.resolve(engine);
  // Set synchronously so concurrent first calls share one worker
  if (loading && loadingModelId === modelId) return loading;

  dropEngine("Switching on-device model");
  loadingModelId = modelId;
  const p = (async () => {
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    if (loadingModelId !== modelId) throw new Error("On-device engine stopped");
    const w = new Worker(new URL("./webllmWorker.ts", import.meta.url), {
      type: "module",
    });
    worker = w;
    const e = await track(CreateWebWorkerMLCEngine(w, modelId));
    if (worker !== w) throw new Error("On-device engine stopped");
    engine = e;
    loadedModelId = modelId;
    loadingModelId = null;
    loading = null;
    return e;
  })();
  loading = p;
  p.catch(() => {
    if (loading === p) dropEngine();
  });
  return p;
}

/**
 * Wait until the chosen on-device model is loaded into the worker (cold start
 * takes tens of seconds). Used so a safety check never races the model load.
 */
export function ensureWebLLMLoaded(): Promise<void> {
  const { modelId } = useAISettings.getState().webllm;
  if (!modelId || !getCatalogEntry(modelId)) return Promise.resolve();
  return serial(async () => {
    if (!(await checkWebGPU()).supported) return;
    if (!(await isModelInstalled(modelId))) return;
    await loadEngine(modelId);
  });
}

/** Stop everything (used before wiping data). */
export function shutdownWebLLM(): void {
  dropEngine("On-device engine shut down");
  installWorker?.terminate();
  installWorker = null;
}

/* --------------------------------------------------------- install worker */

let installWorker: Worker | null = null;

/** Download (if needed) a model on a dedicated worker. Rejects with AbortError when cancelled. */
export async function installModel(
  modelId: string,
  onProgress?: (p: InstallProgress) => void,
  signal?: AbortSignal
): Promise<void> {
  const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const w = new Worker(new URL("./webllmWorker.ts", import.meta.url), {
    type: "module",
  });
  installWorker = w;
  const cancelled = new Promise<never>((_, reject) => {
    signal?.addEventListener("abort", () => {
      w.terminate();
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
  try {
    await Promise.race([
      CreateWebWorkerMLCEngine(w, modelId, {
        initProgressCallback: (r) =>
          onProgress?.({ progress: r.progress, text: r.text ?? "" }),
      }),
      cancelled,
    ]);
  } finally {
    // Files are now in the browser cache; free the GPU memory
    w.terminate();
    if (installWorker === w) installWorker = null;
  }
}

/* ------------------------------------------------------------ misc helpers */

export interface WebGPUCheck {
  supported: boolean;
  /** Short reason when unsupported. */
  reason?: "no-api" | "no-adapter" | "device-failed";
  /** Adapter description when the browser exposes it. */
  adapter?: string;
}

/** Does this browser expose a usable WebGPU adapter and device? */
export async function checkWebGPU(): Promise<WebGPUCheck> {
  const gpu = (
    navigator as Navigator & {
      gpu?: {
        requestAdapter: () => Promise<{
          requestDevice: () => Promise<{ destroy: () => void }>;
          info?: { description?: string; vendor?: string; architecture?: string };
        } | null>;
      };
    }
  ).gpu;
  if (!gpu || typeof gpu.requestAdapter !== "function") {
    return { supported: false, reason: "no-api" };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return { supported: false, reason: "no-adapter" };
    const device = await adapter.requestDevice();
    device.destroy();
    const info = adapter.info;
    return {
      supported: true,
      adapter: [info?.vendor, info?.architecture, info?.description]
        .filter(Boolean)
        .join(" "),
    };
  } catch {
    return { supported: false, reason: "device-failed" };
  }
}

export async function isModelInstalled(modelId: string): Promise<boolean> {
  try {
    const { hasModelInCache } = await import("@mlc-ai/web-llm");
    return await hasModelInCache(modelId);
  } catch {
    return false;
  }
}

/** Delete a model from the browser cache (serialised with loads and chats). */
export function removeModel(modelId: string): Promise<void> {
  return serial(async () => {
    if (loadedModelId === modelId || loadingModelId === modelId) {
      dropEngine("Model removed");
    }
    const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
    await deleteModelAllInfoInCache(modelId);
  });
}

/* ------------------------------------------------------- context budgeting */

const estTokens = (text: string) => Math.ceil(text.length / 3.2) + 4;
const totalTokens = (m: ChatMessage[]) =>
  m.reduce((n, x) => n + estTokens(x.content), 0);

/** System blocks that can be dropped when space is short, cheapest to lose first. */
const OPTIONAL_BLOCKS: RegExp[] = [
  /^\[(PREVIOUS CONVERSATION SUMMARY|RESUMEN DE CONVERSACIÓN ANTERIOR)\]/,
  /^(ADAPTIVE INTELLIGENCE CONTEXT|CONTEXTO DE INTELIGENCIA ADAPTATIVA)/,
  /^(Here is relevant memory information|Aquí hay información relevante de la memoria)/,
  /^(MANNERS AND COURTESY|MANERAS Y CORTESÍA)/,
  /^(Time context|Contexto de tiempo)/,
];

/**
 * Fit messages into `budget` tokens: drop optional system blocks, then the
 * oldest history turns, then truncate the final user message. WebLLM models
 * have a 4k window shared by the prompt and the reply.
 */
export function fitToBudget(messages: ChatMessage[], budget: number): ChatMessage[] {
  const msgs = [...messages];
  if (totalTokens(msgs) <= budget) return msgs;

  for (const re of OPTIONAL_BLOCKS) {
    const i = msgs.findIndex((m) => m.role === "system" && re.test(m.content.trim()));
    if (i >= 0) msgs.splice(i, 1);
    if (totalTokens(msgs) <= budget) return msgs;
  }

  // Oldest history turns first; the final user message is always kept
  const lastUserIdx = () => msgs.map((m) => m.role).lastIndexOf("user");
  while (totalTokens(msgs) > budget) {
    const keep = lastUserIdx();
    const i = msgs.findIndex((m, idx) => m.role !== "system" && idx !== keep);
    if (i < 0) break;
    msgs.splice(i, 1);
  }
  if (totalTokens(msgs) <= budget) return msgs;

  // Last resort: truncate the final user message
  const idx = lastUserIdx();
  if (idx >= 0) {
    const others = totalTokens(msgs) - estTokens(msgs[idx].content);
    const room = Math.max(200, budget - others);
    msgs[idx] = {
      ...msgs[idx],
      content: msgs[idx].content.slice(0, Math.floor((room - 16) * 3.2)),
    };
  }
  return msgs;
}

/** WebLLM accepts a single leading system message, so merge all of them. */
function mergeSystem(messages: ChatMessage[]): ChatMessage[] {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const rest = messages.filter((m) => m.role !== "system");
  return system ? [{ role: "system", content: system }, ...rest] : rest;
}

/** Turn a WebLLM/WebGPU failure into a typed error a parent can act on. */
function classify(err: unknown): OpenAIError {
  if (err instanceof OpenAIError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (/out of memory|oom|allocat|memory/i.test(msg)) {
    return new OpenAIError("WEBLLM_OOM", msg);
  }
  if (/context window|exceed|too long|prompt tokens|max.*tokens/i.test(msg)) {
    return new OpenAIError("WEBLLM_CONTEXT", msg);
  }
  if (/device.*lost|lost.*device|GPUDevice|disposed|destroyed/i.test(msg)) {
    return new OpenAIError("WEBLLM_DEVICE_LOST", msg);
  }
  return new OpenAIError("API_ERROR", msg);
}

const MAX_OUTPUT_TOKENS = 512;

export const webllmEngine: TextEngine = {
  cancel() {
    dropEngine("On-device reply timed out");
  },

  complete(req) {
    const { modelId } = useAISettings.getState().webllm;
    if (!modelId) {
      return Promise.reject(new OpenAIError("NO_ENGINE", "No on-device model selected"));
    }
    const entry = getCatalogEntry(modelId);
    if (!entry) {
      return Promise.reject(
        new OpenAIError("MODEL_NOT_INSTALLED", "That on-device model is no longer offered")
      );
    }
    const ctx = entry.contextWindow;
    const maxOut = Math.min(req.maxTokens ?? MAX_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS);

    return serial(async () => {
      if (!(await checkWebGPU()).supported) {
        throw new OpenAIError("WEBGPU_UNAVAILABLE", "WebGPU is not available");
      }
      if (!(await isModelInstalled(modelId))) {
        throw new OpenAIError("MODEL_NOT_INSTALLED", "Model is not downloaded");
      }

      // 10% safety margin on top of the reply budget; second try trims harder
      const base = ctx - maxOut - Math.ceil(ctx * 0.1);
      for (const factor of [1, 0.6]) {
        const messages = mergeSystem(fitToBudget(req.messages, Math.floor(base * factor)));
        try {
          const eng = await loadEngine(modelId);
          const out = await track(
            eng.chat.completions.create({
              messages,
              stream: false,
              max_tokens: maxOut,
              temperature: req.temperature,
              response_format: req.json ? { type: "json_object" } : undefined,
            })
          );
          return out.choices?.[0]?.message?.content ?? "";
        } catch (err) {
          const typed = classify(err);
          if (typed.code === "WEBLLM_DEVICE_LOST") dropEngine();
          if (typed.code === "WEBLLM_CONTEXT" && factor === 1) continue;
          throw typed;
        }
      }
      throw new OpenAIError("WEBLLM_CONTEXT", "Prompt too long for the on-device model");
    });
  },
};
