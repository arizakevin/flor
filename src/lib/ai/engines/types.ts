import type { ChatMessage } from "../openai";

/** Which prompt a text request belongs to (selects the OpenAI model). */
export type Purpose = "chat" | "idle";

/** Engine-neutral text completion request. Prompts are shared by all engines. */
export interface CompletionRequest {
  purpose: Purpose;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  /** Ask for a JSON object (best effort; small models may still fail). */
  json?: boolean;
}

/** The one interface every text engine implements. */
export interface TextEngine {
  complete(req: CompletionRequest): Promise<string>;
  /** Abort in-flight work (called on timeout) so nothing is left hanging. */
  cancel?(): void;
}
