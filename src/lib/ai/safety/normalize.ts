/**
 * Text normalisation for the safety rules: case-folded, accent-free, with
 * curly quotes unified and long letter runs collapsed ("suiciiide" -> "suiicide")
 * so common misspellings and stretched words still match.
 */
export function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/(\p{L})\1{2,}/gu, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
}
