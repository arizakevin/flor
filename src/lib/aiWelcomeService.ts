// AI-Generated Welcome Service using memory-chat function
// Leverages the existing, working memory-chat Edge Function

import { debugLog } from "@/lib/debugLog";
import { processAIWelcomeMessage } from "@/lib/aiMemoryService";
import { usePreferences } from "@/lib/preferences";

export interface AIWelcomeRequest {
  kidName?: string;
  birthDate?: string; // YYYY-MM-DD format
  age?: number;
  language: string;
  isFirstTime: boolean;
  currentDate: string; // YYYY-MM-DD format
  preferences?: {
    interests?: string[];
    favoriteColor?: string;
    favoriteAnimal?: string;
  };
}

export interface AIWelcomeResponse {
  success: boolean;
  message?: string;
  expression?: "happy" | "normal" | "thinking";
  duration?: number;
  error?: string;
}

/**
 * Service to generate AI-powered welcome messages using the memory-chat function
 */
class AIWelcomeService {
  private static readonly TIMEOUT_MS = 5000; // 5 seconds
  private static readonly FALLBACK_EXPRESSION = "happy" as const;
  private static readonly FALLBACK_DURATION = 8000; // 8 seconds

  /**
   * Generate AI welcome message with contextual data using memory-chat function
   */
  static async generateWelcomeMessage(
    request: AIWelcomeRequest
  ): Promise<AIWelcomeResponse> {
    try {
      debugLog(
        "🤖 AI Welcome: Starting generation with memory-chat function:",
        {
          kidName: request.kidName,
          age: request.age,
          birthDate: request.birthDate,
          isFirstTime: request.isFirstTime,
          currentDate: request.currentDate,
          language: request.language,
        }
      );

      // Check if using local AI - if so, use longer timeout
      const preferences = usePreferences.getState();
      // Use cloud AI
      const useLocalAI = false;
      const timeout = this.TIMEOUT_MS;
      
      debugLog(`🤖 AI Welcome: Using cloud AI with ${timeout}ms timeout`);

      // Create a timeout promise
      const timeoutPromise = new Promise<AIWelcomeResponse>((_, reject) => {
        setTimeout(() => {
          reject(new Error("AI welcome generation timeout"));
        }, timeout);
      });

      // Create the AI generation promise using memory-chat function
      const aiPromise = this.callMemoryChatFunction(request);

      // Race between AI response and timeout
      const result = await Promise.race([aiPromise, timeoutPromise]);

      debugLog("🤖 AI Welcome: Successfully generated:", result);
      return result;
    } catch (error) {
      console.warn("🤖 AI Welcome: Failed to generate, using fallback:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Call the AI service (local or cloud) for welcome message generation
   */
  private static async callMemoryChatFunction(
    request: AIWelcomeRequest
  ): Promise<AIWelcomeResponse> {
    try {
      const preferences = usePreferences.getState();
      debugLog(
        `🤖 AI Welcome: Using cloud AI for welcome message`
      );

      // Use the unified AI router that supports both local and cloud AI
      const response = await processAIWelcomeMessage({
        message: "generate_welcome", // Dummy message for the function
        language: request.language,
        generateWelcome: true, // Flag to trigger welcome generation
        kidName: request.kidName,
        birthDate: request.birthDate,
        kidAge: request.age,
        isFirstTime: request.isFirstTime,
        currentDate: request.currentDate,
        preferences: request.preferences,
        includeMemoryKeys: false, // We don't need memory for welcome messages
      });

      // Handle response from either local or cloud AI
      if (response.error) {
        throw new Error(`AI service returned error: ${response.error}`);
      }

      return {
        success: true,
        message: response.response || response.message || "Hello!",
        expression: response.expression || this.FALLBACK_EXPRESSION,
        duration: response.duration || this.FALLBACK_DURATION,
      };
    } catch (error) {
      throw new Error(
        `AI welcome generation failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }

  /**
   * Get current date in YYYY-MM-DD format
   */
  static getCurrentDate(): string {
    return new Date().toISOString().split("T")[0];
  }

  /**
   * Calculate age from birth date
   */
  static calculateAge(birthDate: string): number {
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birth.getDate())
    ) {
      age--;
    }

    return age;
  }

  /**
   * Check if today is the user's birthday
   */
  static isBirthday(birthDate: string): boolean {
    const today = new Date();
    const birth = new Date(birthDate);
    return (
      today.getMonth() === birth.getMonth() &&
      today.getDate() === birth.getDate()
    );
  }
}

export { AIWelcomeService };
