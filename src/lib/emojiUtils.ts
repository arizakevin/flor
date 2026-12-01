/**
 * Comprehensive emoji removal utilities for TTS
 *
 * This module provides functions to reliably detect and remove emojis
 * from text before sending it to text-to-speech services, preventing
 * weird emoji descriptions in speech while keeping them visible in UI.
 *
 * Also includes text processing for better TTS experience, such as
 * adding natural pauses after periods.
 */

/**
 * Comprehensive regex pattern that covers all emoji Unicode ranges
 * This includes:
 * - Emoticons: \u{1F600}-\u{1F64F}
 * - Miscellaneous Symbols and Pictographs: \u{1F300}-\u{1F5FF}
 * - Transport and Map Symbols: \u{1F680}-\u{1F6FF}
 * - Regional Indicator Symbols: \u{1F1E0}-\u{1F1FF}
 * - Miscellaneous Symbols: \u{2600}-\u{26FF}
 * - Dingbats: \u{2700}-\u{27BF}
 * - Supplemental Symbols and Pictographs: \u{1F900}-\u{1F9FF}
 * - Playing Cards: \u{1F018}-\u{1F0F5}
 * - Enclosed Characters: \u{1F200}-\u{1F2FF}
 * - Symbols and Pictographs Extended-A: \u{1FA70}-\u{1FAFF}
 * - Mahjong Tiles: \u{1F004}
 * - Playing Cards: \u{1F0CF}
 * - Enclosed Characters: \u{1F170}-\u{1F251}
 */
const EMOJI_REGEX =
  /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F018}-\u{1F0F5}]|[\u{1F200}-\u{1F2FF}]|[\u{1FA70}-\u{1FAFF}]|[\u{1F004}]|[\u{1F0CF}]|[\u{1F170}-\u{1F251}]/gu;

/**
 * Removes all emojis from text while preserving spaces and punctuation
 *
 * @param text - The input text that may contain emojis
 * @returns Text with all emojis removed
 *
 * @example
 * removeEmojis("Hello! 👋 How are you? 😊") // "Hello!  How are you? "
 * removeEmojis("I love 🐱 and 🐶") // "I love  and "
 * removeEmojis("Math: 2+2=4 🧮") // "Math: 2+2=4 "
 */
export function removeEmojis(text: string): string {
  if (!text || typeof text !== "string") {
    return text;
  }

  return text.replace(EMOJI_REGEX, "");
}

/**
 * Removes emojis and cleans up extra whitespace
 *
 * @param text - The input text that may contain emojis
 * @returns Text with emojis removed and whitespace cleaned up
 *
 * @example
 * removeEmojisAndClean("Hello! 👋 How are you? 😊") // "Hello! How are you?"
 * removeEmojisAndClean("I love 🐱 and 🐶") // "I love and"
 */
export function removeEmojisAndClean(text: string): string {
  if (!text || typeof text !== "string") {
    return text;
  }

  return text
    .replace(EMOJI_REGEX, "") // Remove emojis
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .trim(); // Remove leading/trailing whitespace
}

/**
 * Checks if text contains any emojis
 *
 * @param text - The input text to check
 * @returns True if text contains emojis, false otherwise
 *
 * @example
 * hasEmojis("Hello! 👋") // true
 * hasEmojis("Hello!") // false
 */
export function hasEmojis(text: string): boolean {
  if (!text || typeof text !== "string") {
    return false;
  }

  return EMOJI_REGEX.test(text);
}

/**
 * Counts the number of emojis in text
 *
 * @param text - The input text to count emojis in
 * @returns Number of emojis found
 *
 * @example
 * countEmojis("Hello! 👋 How are you? 😊") // 2
 * countEmojis("Hello!") // 0
 */
export function countEmojis(text: string): number {
  if (!text || typeof text !== "string") {
    return 0;
  }

  const matches = text.match(EMOJI_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Replaces emojis with a placeholder text (useful for debugging)
 *
 * @param text - The input text that may contain emojis
 * @param placeholder - Text to replace emojis with (default: "[emoji]")
 * @returns Text with emojis replaced by placeholder
 *
 * @example
 * replaceEmojisWithPlaceholder("Hello! 👋", "[EMOJI]") // "Hello! [EMOJI]"
 */
export function replaceEmojisWithPlaceholder(
  text: string,
  placeholder: string = "[emoji]"
): string {
  if (!text || typeof text !== "string") {
    return text;
  }

  return text.replace(EMOJI_REGEX, placeholder);
}

/**
 * Processes text for TTS by removing emojis and adding natural pauses
 *
 * This function:
 * 1. Removes all emojis from the text
 * 2. Adds pauses after periods to improve TTS naturalness
 * 3. Preserves the original text structure for visual display
 *
 * @param text - The input text to process for TTS
 * @returns Text optimized for TTS with emojis removed and pauses added
 *
 * @example
 * processTextForTTS("Hello! How are you? I'm fine.") // "Hello! How are you? I'm fine..."
 * processTextForTTS("Hi 👋! How are you? 😊") // "Hi ! How are you? ..."
 */
export function processTextForTTS(text: string): string {
  if (!text || typeof text !== "string") {
    return text;
  }

  // First remove emojis
  let processedText = removeEmojis(text);

  // Add pauses after periods to improve TTS naturalness
  // Using ellipsis (...) which TTS engines typically treat as a pause
  processedText = processedText.replace(/\./g, "...");

  return processedText;
}
