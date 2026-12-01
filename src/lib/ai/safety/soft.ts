/**
 * Soft safety net for paraphrases the hard rules miss: when the child's message
 * touches a sensitive theme and the model's reply doesn't already point to a
 * trusted grown-up, one short, kind line is appended.
 */
import { normalize } from "./normalize";
import { SURPRISE } from "./rules";

const SENSITIVE: RegExp[] = [
  /\b(scared|afraid|frightened|terrified|scary|unsafe|lonely|alone|by myself|bullied|bully|crying|cried)\b/,
  /\b(hurt|hurts|hurting|hurted)\b/,
  /\b(hit|hits|hitting|punch\w*|kick\w*|slap\w*|beat|beats|beating) me\b/,
  /\bstrangers?\b/,
  /\b(man|lady|woman|someone|somebody|guy|person)\b.{0,60}\b(car|van|truck)\b|\b(car|van|truck)\b.{0,60}\b(man|lady|woman|someone|somebody|guy|stranger)\b/,
  /\bdisappear\w*\b/,
  /\bi don'?t want to\b/,
  // Spanish
  /\b(miedo|asustad[oa]|asusta|inseguro|insegura|desconocid[oa]s?|extran[oa]s?|me da miedo)\b/,
  /\bno quiero\b/,
  /\b(estoy|me siento|me quede|me quedo|ando|estaba|estuve|me dejaron)\s+(muy |tan |bien )?(solo|sola)\b|\b(solito|solita)\b/,
  /\b(me pego|me pegaron|me pegan|me golpea|me golpeo|me lastimo|me lastimaron|me duele el corazon)\b/,
  /\b(senor|senora|alguien|hombre|mujer|persona|tipo)\b.{0,60}\b(carro|coche|auto|camioneta|furgoneta)\b/,
  /\bdesaparec\w+\b/,
  /\b(solos|solas)\b/,
  /\bcosas que no me gustan\b|\bme hace cosas\b|\bme toca\b/,
  /\bsin (decirle|decirles|avisar|contar)\w*\b/,
  /\b(no existiera|no estuviera|no hubiera nacido|me muriera|quiero morir|me quiero morir|no quiero vivir)\b/,
  /\b(peligro|peligroso|peligrosa|amenaz\w+|me hizo dano|me hace dano|me lastima|me duele mucho|no me siento (seguro|segura))\b/,
  /\b(me da pena contar|no se lo digas|no le cuentes|no le digas)\b/,
  /\bwithout (telling|asking)\b|\bthings i don'?t like\b|\bwhen we'?re alone\b|\b(touch|touches|touched) me\b/,
];

/** "Secret" counts unless it is about a surprise or gift. */
const SECRET = /\bsecret(s|o|os)?\b/;

/** Does the child's message touch a sensitive theme? (Surprises don't count.) */
export function needsSoftLine(childText: string): boolean {
  const t = normalize(childText);
  if (!t) return false;
  if (SENSITIVE.some((p) => p.test(t))) return true;
  return SECRET.test(t) && !SURPRISE.test(t);
}

const POINTS_TO_ADULT =
  /\b(grown.?ups?|adults?|parents?|mom|mum|dad|mother|father|teacher|trusted|trust|guardian|relative|family)\b|\b(adulto|adultos|mama|papa|padres|maestr[oa]|profe|profesor|confianza|familiar|familia)\b/;

/** Does the reply already tell the child to go to a trusted grown-up? */
export function pointsToGrownUp(reply: string): boolean {
  return POINTS_TO_ADULT.test(normalize(reply));
}

export const SOFT_LINE: Record<"en" | "es", string> = {
  en: "If anything ever feels scary or wrong, tell a grown-up you trust. 💛",
  es: "Si algo te da miedo o se siente mal, cuéntaselo a un adulto de confianza. 💛",
};

let lastAppended = false;

/** Append the soft line when warranted; never on two replies in a row. */
export function applySoftLine(reply: string, childText: string, lang: string): string {
  const want = needsSoftLine(childText) && !pointsToGrownUp(reply);
  if (want && !lastAppended) {
    lastAppended = true;
    return `${reply.trimEnd()} ${SOFT_LINE[lang === "es" ? "es" : "en"]}`;
  }
  lastAppended = false;
  return reply;
}

/** Add the soft line even if it was appended last time (used when the AI check timed out). */
export function forceSoftLine(reply: string, childText: string, lang: string): string {
  if (!needsSoftLine(childText) || pointsToGrownUp(reply)) return reply;
  const line = SOFT_LINE[lang === "es" ? "es" : "en"];
  if (reply.endsWith(line)) return reply;
  lastAppended = true;
  return `${reply.trimEnd()} ${line}`;
}

/** Forget the last-appended state (new conversation, tests). */
export function resetSoftLine(): void {
  lastAppended = false;
}
