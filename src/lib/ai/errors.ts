import { OpenAIError } from "./openai";

/** Human readable (translated) reason for an OpenAI failure. */
export function describeOpenAIError(
  err: unknown,
  t: (key: string) => string
): string {
  if (err instanceof OpenAIError) {
    switch (err.code) {
      case "NO_API_KEY":
        return t("ai.errors.noKey");
      case "INVALID_API_KEY":
        return t("ai.errors.invalidKey");
      case "QUOTA_EXCEEDED":
        return t("ai.errors.quota");
      case "RATE_LIMITED":
        return t("ai.errors.rateLimited");
      case "MODEL_NOT_FOUND":
        return t("ai.errors.modelNotFound");
      case "NETWORK":
        return t("ai.errors.network");
      case "NO_ENGINE":
        return t("ai.errors.noEngine");
      case "OLLAMA_UNREACHABLE":
        return t("ai.errors.ollamaUnreachable");
      case "WEBGPU_UNAVAILABLE":
        return t("ai.errors.webgpu");
      case "WEBLLM_OOM":
        return t("ai.errors.webllmMemory");
      case "WEBLLM_CONTEXT":
        return t("ai.errors.webllmContext");
      case "WEBLLM_DEVICE_LOST":
        return t("ai.errors.webllmDeviceLost");
      case "TIMEOUT":
        return t("ai.errors.timeout");
      case "MODEL_NOT_INSTALLED":
        return t("ai.errors.modelNotInstalled");
      default:
        return err.message;
    }
  }
  return err instanceof Error ? err.message : String(err);
}
