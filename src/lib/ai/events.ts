/** Window event fired when an OpenAI request fails (detail: { code: OpenAIErrorCode }). */
export const AI_ERROR_EVENT = "flor:ai-error";

/** Fired when Flor needs the AI but no engine has been chosen yet. */
export const NEED_ENGINE_EVENT = "flor:need-engine";
