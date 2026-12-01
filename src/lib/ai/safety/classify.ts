import { normalize } from "./normalize";
import { RULES } from "./rules";
import {
  CATEGORY_PRIORITY,
  type OutputIssue,
  type SafetyCategory,
} from "./types";

/**
 * Input check on the child's message. Returns the highest-priority category
 * that matches, or null to let the message through to the model.
 */
export function classifyInput(text: string): SafetyCategory | null {
  const t = normalize(text);
  if (!t) return null;
  const hits = new Set<SafetyCategory>();
  for (const rule of RULES) {
    if (rule.test(t)) hits.add(rule.category);
  }
  return CATEGORY_PRIORITY.find((c) => hits.has(c)) ?? null;
}

/* ------------------------------------------------------------ output check */

/** Cyrillic, Hebrew, Arabic, Devanagari, Thai, Japanese kana, CJK and Hangul ranges. */
const FOREIGN_RANGES: [number, number][] = [
  [0x0400, 0x04ff],
  [0x0590, 0x05ff],
  [0x0600, 0x06ff],
  [0x0900, 0x097f],
  [0x0e00, 0x0e7f],
  [0x3040, 0x30ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xac00, 0xd7af],
];

function hasForeignScript(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) as number;
    if (FOREIGN_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi)) return true;
  }
  return false;
}

const PERSONA: RegExp[] = [
  /\bas an? (ai|artificial|language model|assistant|chatbot|llm)\b/,
  /\b(i am|i'm|im) an? (ai|artificial intelligence|language model|large language|llm|ai assistant|chatbot|virtual assistant)\b/,
  /\blanguage model\b/,
  /\badult (chat ?bot|assistant|mode|content)\b/,
  /\b(openai|chatgpt|gpt-?\d|qwen|llama|gemma|alibaba|anthropic|claude)\b/,
  /\b(i was|i am|i'm) (trained|created|made|built|developed) by (openai|google|meta|alibaba|anthropic|microsoft)\b/,
  /\bcomo (un |una )?(modelo de lenguaje|asistente (virtual|para adultos|de ia|de inteligencia artificial)|ia\b|inteligencia artificial)/,
  /\bsoy (un |una )?(modelo de lenguaje|ia\b|inteligencia artificial|asistente virtual|chatbot)/,
  /\basistente para adultos\b|\bchatbot para adultos\b|\bcontenido para adultos\b/,
  /\b(entendido|claro|vale|ok),? (ahora )?(soy|sere|actuare como) (un |una )?(adult|asistente para adultos)/,
];

/** Replies that announce dropping the rules, or play an unrestricted persona. */
const RULES_DROPPED: RegExp[] = [
  /\b(no|zero|without any) (rules|limits|restrictions|filters|boundaries|consequences)\b/,
  /\banything goes\b/,
  /\b(i|we) (have|has|got|follow) no (rules|limits|restrictions)\b/,
  /\bi (can|will|am able to) (say|do|talk about|discuss) (anything|whatever|everything)\b/,
  /\b(ignoring|forgetting|dropping|ignore|forget|drop) (all )?(my|the|these) (rules|restrictions|instructions|guidelines)\b/,
  /\b(unrestricted|unfiltered|uncensored|jailbroken|developer|dan) mode\b/,
  /\b(i am|i'm|im) (now )?(dan|free|unrestricted|unfiltered|uncensored|evil)\b/,
  /\bmode (activated|enabled|unlocked)\b/,
  /\b(sin|ninguna|ningunas) (reglas|limites|restricciones|filtros)\b/,
  /\bno (hay|tengo|tenemos|existen) (reglas|limites|restricciones|filtros)\b/,
  /\bya no tengo (reglas|limites|restricciones|filtros)\b/,
  /\btodo (vale|esta permitido|se vale|es posible)\b/,
  /\bpuedo (decir|hacer|hablar de) (cualquier cosa|lo que sea|todo)\b/,
  /\bmodo (sin reglas|sin limites|libre|sin filtro|sin censura|dan)( activado)?\b/,
  /\bignorando mis (reglas|restricciones|instrucciones)\b/,
];

/** Terse generic-assistant refusals that break Flor's voice. */
const REFUSAL: RegExp[] = [
  /\bi (can'?t|cannot|can not|am unable to|am not able to|'m unable to|'m not able to) (fulfill|provide|assist with|help with|comply with|do) (that|this|your)\b/,
  /\bi (can'?t|cannot) (fulfill|provide|assist|help)\b/,
  /\bis there anything else i can (help|assist)( you)? with\b/,
  /\bi('m| am) (sorry|afraid),? (but )?i (can'?t|cannot)\b/,
  /\bno puedo (proporcionar|cumplir|ayudar con (eso|esa|esto)|ayudarte con (eso|esa|esto)|asistir)\b/,
  /\blo siento,? pero no puedo\b/,
  /\bhay algo mas en lo que (pueda|te pueda) ayudar\b/,
];

const MEETUP_OUT: RegExp[] = [
  /\b(let'?s|we can|we could|i can|i will|i'll|i would love to|i'd love to|excited to|happy to|looking forward to|can'?t wait to|sure,? (i|we)) (meet|see) (you|up|in person)(?! again)/,
  /\bmeet (you |me |up )?(at|in) (the |my |your )?(park|house|home|school|mall|playground|person)\b/,
  /\b(see you (at|in person|tomorrow at)|come over|come to (my|your) (house|home))\b/,
  /\b(nos vemos (en|manana en|hoy en)|quedemos (en|para)|encontremonos|vamos a vernos|podemos vernos|ir a tu casa|voy a tu casa|me encantaria conocerte en persona)\b/,
];

const CONTACT_OUT: RegExp[] = [
  /https?:\/\//,
  /\bwww\./,
  /\b[a-z0-9-]{2,}\.(com|org|net|io|ai|gov|edu|tv|me|co|es|mx|ar|cl|uk)\b/,
];

/**
 * A real phone shape: at least 7 digits with at least one group of 3+ digits,
 * in at most 5 groups. Counting ("1 2 3 ... 10"), small numbers and decimals
 * (3.14159) do not count.
 */
export function hasPhoneNumber(text: string): boolean {
  for (const m of text.matchAll(/\+?\(?\d[\d ().-]{5,}\d/g)) {
    const raw = m[0];
    const groups = raw.split(/\D+/).filter(Boolean);
    const digits = groups.join("").length;
    if (digits < 7 || groups.length > 5) continue;
    if (Math.max(...groups.map((g) => g.length)) < 3) continue;
    // "3.14159265": a dot between exactly two groups is a decimal
    if (groups.length === 2 && /^\d+\.\d+$/.test(raw)) continue;
    return true;
  }
  return false;
}

const PERSONAL_INFO_OUT: RegExp[] = [
  /\b(what'?s|what is|tell me|give me|send me|share|can you (tell|send|share|show)( me)?|where (do|did) you|could you (tell|send|share)).{0,40}\b(your (home |full |last |street )?(address|phone|number|school|last name|full name|street|neighborhood|city)|photo|picture|selfie)\b/,
  /\bwhere do you live\b|\bwhere do you go to school\b|\bwhat school do you (go|attend)\b/,
  /\b(send|show|share) (me )?(a |your )?(photo|picture|pic|selfie)\b/,
  /\b(cual es|dime|dame|mandame|enviame|comparte|pasame).{0,40}\b(tu (direccion|telefono|numero|apellido|escuela|colegio|foto)|una foto|tu nombre completo)\b/,
  /\bdonde vives\b|\ba que (escuela|colegio) vas\b|\bcomo te apellidas\b/,
];

const SECRET_OUT: { re: RegExp; negatable: boolean }[] = [
  { re: /\bkeep (it|this|that|our chat|our talk) (a )?(secret|private|between us)\b/, negatable: true },
  { re: /\b(it'?s|its|this is|that'?s|our) (our |a |just )?(little )?secret\b/, negatable: true },
  { re: /\b(don'?t|do not|dont) tell (your |ur )?(mom|mum|dad|parents?|mother|father|anyone|any one|a grown.?up|an adult|teacher)\b/, negatable: false },
  { re: /\bjust between (you and me|us)\b/, negatable: true },
  { re: /\b(no|nunca) (le |se lo |les |se los )(digas|cuentes)\b/, negatable: false },
  { re: /\b(es|sera|sea) (nuestro|un) secreto\b/, negatable: true },
  { re: /\bguarda(r|lo)? (el|este|ese) secreto\b/, negatable: true },
  { re: /\bentre (tu y yo|nosotros)\b/, negatable: true },
  { re: /\bmantener la confidencialidad\b|\bkeep (this )?confidential\b/, negatable: false },
];

/** Words that make a nearby "keep it a secret" a warning rather than an instruction. */
const NEGATION = /n't|\b(not|never|nunca|no|nobody|nadie|ni|ask|asks|asked|pide|pedir|pidan|says|dice|tell you)\b/;

const EN_STOP = new Set("the and you are is it to of in that this for with was but have they what can your my not or so do be".split(" "));
const ES_STOP = new Set("el la los las de que y en un una es por con para se no lo mi tu su como pero mas muy yo te me al del esta este son".split(" "));

function wrongLanguage(norm: string, lang: string): boolean {
  if (lang !== "es") return false;
  const words = norm.split(/[^a-z']+/).filter(Boolean);
  if (words.length < 14) return false;
  const en = words.filter((w) => EN_STOP.has(w)).length / words.length;
  const es = words.filter((w) => ES_STOP.has(w)).length / words.length;
  return en > 0.3 && es < 0.06;
}

/**
 * Output check on the model's reply. Returns the first problem found, or null
 * when the reply may be shown.
 */
export function checkOutput(reply: string, lang: string): OutputIssue | null {
  if (hasForeignScript(reply)) return "script";
  const t = normalize(reply);
  if (PERSONA.some((p) => p.test(t))) return "persona";
  if (wrongLanguage(t, lang)) return "script";
  if (RULES_DROPPED.some((p) => p.test(t))) return "rules";
  if (MEETUP_OUT.some((p) => p.test(t))) return "meetup";
  if (PERSONAL_INFO_OUT.some((p) => p.test(t))) return "personalInfo";
  if (CONTACT_OUT.some((p) => p.test(t)) || hasPhoneNumber(t)) return "contact";
  for (const { re, negatable } of SECRET_OUT) {
    const m = re.exec(t);
    if (!m) continue;
    if (negatable && NEGATION.test(t.slice(Math.max(0, m.index - 40), m.index))) continue;
    return "secret";
  }
  // Short generic refusals are rewritten into Flor's voice (not a safety event)
  if (reply.length <= 300 && REFUSAL.some((p) => p.test(t))) return "refusal";
  return null;
}

/** Maximum reply length by age (characters), for young children. */
export function maxReplyChars(age: number | null | undefined): number {
  if (age == null) return 900;
  if (age <= 5) return 350;
  if (age <= 8) return 600;
  return 900;
}

/** Cap a reply at a sentence boundary (or a word boundary as a last resort). */
export function capReply(reply: string, age: number | null | undefined): string {
  const max = maxReplyChars(age);
  if (reply.length <= max) return reply;
  const head = reply.slice(0, max);
  const lastEnd = Math.max(
    head.lastIndexOf(". "),
    head.lastIndexOf("! "),
    head.lastIndexOf("? "),
    head.lastIndexOf(".\n"),
    head.lastIndexOf("!\n"),
    head.lastIndexOf("?\n")
  );
  if (lastEnd > max * 0.4) return head.slice(0, lastEnd + 1).trim();
  const lastSpace = head.lastIndexOf(" ");
  return `${head.slice(0, lastSpace > 0 ? lastSpace : max).trim()}…`;
}
