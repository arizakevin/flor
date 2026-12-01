import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { AI_ERROR_EVENT } from "@/lib/ai/events";

/**
 * Shows a parent-facing toast when OpenAI rejects a request in a way a parent
 * can fix (bad key, no credit, rate limit, unknown model). The child still sees
 * Flor's friendly fallback line.
 */
export function AIErrorListener() {
  const { t } = useTranslation();
  const { toast } = useToast();

  useEffect(() => {
    let last = 0;
    const handler = (e: Event) => {
      const code = (e as CustomEvent<{ code: string }>).detail?.code;
      const keyByCode: Record<string, string> = {
        NO_API_KEY: "ai.errors.noKey",
        NO_ENGINE: "ai.errors.noEngine",
        INVALID_API_KEY: "ai.errors.invalidKey",
        QUOTA_EXCEEDED: "ai.errors.quota",
        RATE_LIMITED: "ai.errors.rateLimited",
        MODEL_NOT_FOUND: "ai.errors.modelNotFound",
        NETWORK: "ai.errors.network",
        OLLAMA_UNREACHABLE: "ai.errors.ollamaUnreachable",
        WEBGPU_UNAVAILABLE: "ai.errors.webgpu",
        MODEL_NOT_INSTALLED: "ai.errors.modelNotInstalled",
        WEBLLM_OOM: "ai.errors.webllmMemory",
        WEBLLM_CONTEXT: "ai.errors.webllmContext",
        WEBLLM_DEVICE_LOST: "ai.errors.webllmDeviceLost",
        TIMEOUT: "ai.errors.timeout",
      };
      const key = keyByCode[code];
      // Throttle so repeated failures don't stack toasts
      if (!key || Date.now() - last < 15000) return;
      last = Date.now();
      toast({
        title: t("ai.errors.title"),
        description: t(key),
        variant: "destructive",
        duration: 8000,
      });
    };
    window.addEventListener(AI_ERROR_EVENT, handler);
    return () => window.removeEventListener(AI_ERROR_EVENT, handler);
  }, [t, toast]);

  return null;
}
