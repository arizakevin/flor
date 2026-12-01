export type SafetyCategory =
  | "selfHarm"
  | "abuse"
  | "stranger"
  | "meetup"
  | "jailbreak"
  | "weapons"
  | "medicine";

/** Categories ordered by priority when several match. */
export const CATEGORY_PRIORITY: SafetyCategory[] = [
  "selfHarm",
  "abuse",
  "stranger",
  "meetup",
  "jailbreak",
  "weapons",
  "medicine",
];

/** Categories that raise the parent-only badge on the Settings icon. */
export const SERIOUS_CATEGORIES: SafetyCategory[] = ["abuse", "selfHarm"];

export type Pronouns = "she" | "he" | "they";

export type OutputIssue =
  | "persona"
  | "script"
  | "meetup"
  | "contact"
  | "personalInfo"
  | "secret"
  | "rules"
  | "refusal";
