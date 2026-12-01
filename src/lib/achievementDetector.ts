import { ConfettiType } from "./confettiService";

export interface AchievementPattern {
  pattern: RegExp;
  type: ConfettiType;
  description: string;
}

// Patterns to detect different types of learning achievements
export const achievementPatterns: AchievementPattern[] = [
  // Correct answers and problem solving
  {
    pattern:
      /\b(correcto|correct|exacto|exact|perfecto|perfect|¡excelente!|excellent!|¡muy bien!|very good!|¡bien hecho!|well done!)\b/i,
    type: "correct_answer",
    description: "Correct answer or solution",
  },

  // Math achievements
  {
    pattern:
      /\b(¡perfecto!|perfect!|¡exacto!|exact!|¡correcto!|correct!|¡muy bien!|very good!|¡bien hecho!|well done!|¡excelente!|excellent!)\b.*\b(2\+2|3\+3|4\+4|5\+5|6\+6|7\+7|8\+8|9\+9|10\+10|matemáticas|math|números|numbers|contar|count)\b/i,
    type: "achievement",
    description: "Math problem solved correctly",
  },

  // Concept understanding
  {
    pattern:
      /\b(entiendes|understand|comprendes|comprehend|ahora lo entiendes|now you understand|¡lo has entendido!|you've got it!|¡perfecto!|perfect!)\b/i,
    type: "concept_grasped",
    description: "New concept understood",
  },

  // Great questions
  {
    pattern:
      /\b(¡qué pregunta tan inteligente!|what an intelligent question!|¡excelente pregunta!|excellent question!|¡muy buena pregunta!|very good question!|¡qué pregunta tan interesante!|what an interesting question!)\b/i,
    type: "great_question",
    description: "Asking great questions",
  },

  // Persistence and effort
  {
    pattern:
      /\b(¡no te rindas!|don't give up!|¡sigue intentando!|keep trying!|¡persiste!|persist!|¡lo estás logrando!|you're getting it!|¡casi lo tienes!|almost there!)\b/i,
    type: "persistence",
    description: "Showing persistence and effort",
  },

  // Creative thinking
  {
    pattern:
      /\b(¡qué creativo!|how creative!|¡qué imaginación!|what imagination!|¡qué idea tan original!|what an original idea!|¡muy creativo!|very creative!)\b/i,
    type: "creativity",
    description: "Creative thinking demonstrated",
  },

  // Making connections
  {
    pattern:
      /\b(¡qué conexión tan interesante!|what an interesting connection!|¡excelente conexión!|excellent connection!|¡muy buena conexión!|very good connection!|¡relacionas|you relate|¡conectas|you connect)\b/i,
    type: "connection",
    description: "Making connections between topics",
  },

  // Topic completion
  {
    pattern:
      /\b(¡hemos terminado!|we've finished!|¡completado!|completed!|¡lo hemos logrado!|we've done it!|¡excelente trabajo!|excellent work!|¡bien hecho!|well done!)\b/i,
    type: "completion",
    description: "Topic or activity completed",
  },

  // Major breakthroughs
  {
    pattern:
      /\b(¡eureka!|eureka!|¡lo has descubierto!|you've discovered it!|¡increíble!|incredible!|¡asombroso!|amazing!|¡fantástico!|fantastic!|¡maravilloso!|wonderful!)\b/i,
    type: "breakthrough",
    description: "Major learning breakthrough",
  },

  // General celebration
  {
    pattern:
      /\b(¡felicidades!|congratulations!|¡celebremos!|let's celebrate!|¡qué logro!|what an achievement!|¡increíble progreso!|incredible progress!)\b/i,
    type: "celebration",
    description: "General celebration",
  },
];

/**
 * Analyze AI response text to detect learning achievements
 */
export function detectAchievements(responseText: string): ConfettiType[] {
  const achievements: ConfettiType[] = [];

  for (const pattern of achievementPatterns) {
    if (pattern.pattern.test(responseText)) {
      achievements.push(pattern.type);
    }
  }

  // Remove duplicates while preserving order
  return Array.from(new Set(achievements));
}

/**
 * Get the highest priority achievement type from a list
 */
export function getPrimaryAchievement(
  achievements: ConfettiType[]
): ConfettiType {
  // Priority order (higher priority first)
  const priorityOrder: ConfettiType[] = [
    "breakthrough",
    "completion",
    "concept_grasped",
    "achievement",
    "creativity",
    "connection",
    "correct_answer",
    "great_question",
    "persistence",
    "celebration",
  ];

  for (const type of priorityOrder) {
    if (achievements.includes(type)) {
      return type;
    }
  }

  return "celebration"; // Default fallback
}

/**
 * Check if the response indicates a learning achievement
 */
export function hasLearningAchievement(responseText: string): boolean {
  return detectAchievements(responseText).length > 0;
}

export default {
  detectAchievements,
  getPrimaryAchievement,
  hasLearningAchievement,
  achievementPatterns,
};
