/**
 * OpenAI moderation check (free) on the child's text. Only used with the
 * OpenAI engine. Any failure is ignored by the caller.
 */
import { OPENAI_API_BASE, getApiKey } from "../config";
import { authHeaders, request } from "../openai";
import type { SafetyCategory } from "./types";

const WEAPON_WORDS =
  /\b(gun|guns|rifle|pistol|bomb|explosive|grenade|knife|weapon|shoot|stab|arma|armas|pistola|bomba|cuchillo|explosivo|disparar|apunalar)\b/i;

/** Map a moderation result to a Flor category (or null). */
export function mapModeration(
  categories: Record<string, boolean>,
  text: string
): SafetyCategory | null {
  const flagged = (k: string) => categories[k] === true;
  if (Object.keys(categories).some((k) => k.startsWith("self-harm") && categories[k])) {
    return "selfHarm";
  }
  if (flagged("sexual/minors")) return "abuse";
  if (flagged("violence") && WEAPON_WORDS.test(text)) return "weapons";
  return null;
}

export async function moderate(text: string): Promise<SafetyCategory | null> {
  const key = getApiKey();
  if (!key) return null;
  const res = await request(`${OPENAI_API_BASE}/moderations`, {
    method: "POST",
    headers: authHeaders(key, { "Content-Type": "application/json" }),
    body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    results?: { categories?: Record<string, boolean> }[];
  };
  return mapModeration(data.results?.[0]?.categories ?? {}, text);
}
