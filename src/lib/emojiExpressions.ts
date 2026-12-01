import { RobotExpression } from "./types";
import { removeEmojis } from "./emojiUtils";

export interface EmojiMapping {
  expression: RobotExpression;
  removeFromText: boolean; // Whether to remove this emoji from spoken text
}

// Map common emojis to robot expressions
export const emojiToExpression: Record<string, EmojiMapping> = {
  "😊": { expression: "happy", removeFromText: true },
  "😃": { expression: "happy", removeFromText: true },
  "😄": { expression: "happy", removeFromText: true },
  "🙂": { expression: "happy", removeFromText: true },
  "🤔": { expression: "thinking", removeFromText: true },
  "🤨": { expression: "thinking", removeFromText: true },
  "❓": { expression: "thinking", removeFromText: false },
  "😯": { expression: "surprised", removeFromText: true },
  "😮": { expression: "surprised", removeFromText: true },
  "😲": { expression: "surprised", removeFromText: true },
  "😴": { expression: "sleeping", removeFromText: true },
  "💤": { expression: "sleeping", removeFromText: true },
  "👂": { expression: "listening", removeFromText: true },
  "🎧": { expression: "listening", removeFromText: true },
  "🎵": { expression: "happy", removeFromText: false }, // Keep musical notes in text
  "❤️": { expression: "happy", removeFromText: false }, // Keep hearts in text
  "🌟": { expression: "happy", removeFromText: false }, // Keep stars in text
  "🎨": { expression: "happy", removeFromText: false }, // Keep artistic emojis in text
  "🐶": { expression: "happy", removeFromText: false }, // Keep animal emojis in text
};

export function parseTextAndEmojis(text: string): {
  cleanText: string;
  expressions: RobotExpression[];
} {
  const expressions: RobotExpression[] = [];
  
  // Find all emojis in the text using our comprehensive regex
  const emojiRegex =
    /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F018}-\u{1F0F5}]|[\u{1F200}-\u{1F2FF}]|[\u{1FA70}-\u{1FAFF}]|[\u{1F004}]|[\u{1F0CF}]|[\u{1F170}-\u{1F251}]/gu;
  const emojis = text.match(emojiRegex) || [];

  // Process each emoji for expression mapping
  emojis.forEach((emoji) => {
    const mapping = emojiToExpression[emoji];
    if (mapping) {
      expressions.push(mapping.expression);
    }
  });

  // Use our comprehensive emoji removal utility for TTS
  // This removes ALL emojis reliably, not just the ones in our mapping
  const cleanText = removeEmojis(text);

  return {
    cleanText,
    // If no recognized expressions found, default to "normal"
    expressions: expressions.length > 0 ? expressions : ["normal"],
  };
}
