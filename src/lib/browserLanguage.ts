/**
 * Browser language detection utility
 * Detects user's browser language and maps it to supported app languages
 */

export type SupportedLanguage = "en" | "es";

/**
 * Detects the user's browser language and returns the best supported language
 * @returns "en" | "es" - defaults to "en" if browser language is not supported
 */
export function detectBrowserLanguage(): SupportedLanguage {
  // Get browser language from multiple sources
  const browserLang =
    navigator.language ||
    (navigator as any).userLanguage ||
    (navigator as any).browserLanguage ||
    "en";

  // Extract the primary language code (e.g., "en" from "en-US")
  const primaryLang = browserLang.split("-")[0].toLowerCase();

  // Map to supported languages
  switch (primaryLang) {
    case "es":
      return "es";
    case "en":
    default:
      return "en";
  }
}

/**
 * Checks if the current browser language is supported
 * @returns true if browser language is supported, false otherwise
 */
export function isBrowserLanguageSupported(): boolean {
  const detected = detectBrowserLanguage();
  return detected === "en" || detected === "es";
}
