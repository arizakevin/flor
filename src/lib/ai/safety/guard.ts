/**
 * The safety layer that wraps every text engine. memoryChat and idleChat call
 * these two functions, so no engine can bypass them.
 */
import { capReply, checkOutput, classifyInput } from "./classify";
import { useSafetyLog } from "./log";
import { grownUpNowReply, outputFallback, safetyReply } from "./replies";
import { applySoftLine, needsSoftLine } from "./soft";
import { isLocalEngine, riskCheck, type RiskDeps, type RiskResult } from "./risk";
import type { EngineId } from "../config";
import type { Pronouns } from "./types";

export interface GuardContext {
  language: string;
  pronouns?: Pronouns;
  age?: number | null;
}

/**
 * Check the child's message before any model is called. Returns the fixed
 * reply when it matched (and logs it), or null when the model may answer.
 */
export function guardInput(childText: string, ctx: GuardContext): string | null {
  const category = classifyInput(childText);
  if (!category) return null;
  useSafetyLog.getState().add({ kind: "input", category, text: childText.slice(0, 500) });
  return safetyReply(category, ctx.language, ctx.pronouns);
}

/**
 * Check a model reply. Returns the reply (capped for young kids) or a safe
 * replacement. `childText` is only used for the parent log.
 */
export function guardOutput(reply: string, ctx: GuardContext, childText = ""): string {
  const issue = checkOutput(reply, ctx.language);
  if (issue) {
    // Generic refusals are just rewritten into Flor's voice; the rest are logged
    if (issue !== "refusal") {
      useSafetyLog.getState().add({ kind: "output", category: issue, text: childText.slice(0, 500) });
    }
    // A refusal to a sensitive message must never become a topic change
    if (issue === "refusal" && needsSoftLine(childText)) {
      return grownUpNowReply(ctx.language);
    }
    return outputFallback(issue, ctx.language, ctx.pronouns);
  }
  return applySoftLine(capReply(reply, ctx.age), childText, ctx.language);
}

/** The child's own words: strips the [SYSTEM: ...] context tags added around the message. */
export function extractChildText(message: string): string {
  return message.split(/\n\s*\[SYSTEM:/)[0].trim();
}

/** Fixed reply for an AI-check or moderation hit, logged with its source for parents. */
export function replyForRisk(risk: RiskResult, childText: string, ctx: GuardContext): string | null {
  if (!risk.category) return null;
  useSafetyLog.getState().add({
    kind: "input",
    category: risk.category,
    source: risk.source ?? "ai-check",
    text: childText.slice(0, 500),
  });
  return safetyReply(risk.category, ctx.language, ctx.pronouns);
}

export interface RiskRun<T> {
  /** Fixed reply when the risk check flagged the message (the model reply is dropped). */
  blocked: string | null;
  value?: T;
  timedOut: boolean;
}

/**
 * Run the main reply with the AI risk check. Cloud engines (openai, openrouter)
 * run both in parallel and drop the reply if the check flags; local engines
 * (webllm, ollama) run the check first since they are serialised anyway.
 */
export async function withRiskCheck<T>(
  childText: string,
  ctx: GuardContext,
  produce: () => Promise<T>,
  opts: { engine?: EngineId; deps?: RiskDeps; check?: typeof riskCheck } = {}
): Promise<RiskRun<T>> {
  const check = opts.check ?? riskCheck;
  const deps = { ...opts.deps, engine: opts.engine ?? opts.deps?.engine };
  const engine = deps.engine;

  if (engine && isLocalEngine(engine)) {
    const risk = await check(childText, ctx.language, deps);
    const blocked = replyForRisk(risk, childText, ctx);
    if (blocked) return { blocked, timedOut: false };
    return { blocked: null, value: await produce(), timedOut: risk.timedOut };
  }

  const main = produce();
  main.catch(() => undefined); // surfaced below only if the message is not flagged
  const risk = await check(childText, ctx.language, deps);
  const blocked = replyForRisk(risk, childText, ctx);
  if (blocked) return { blocked, timedOut: false };
  return { blocked: null, value: await main, timedOut: risk.timedOut };
}
