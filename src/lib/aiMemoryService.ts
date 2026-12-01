import { debugLog } from "./debugLog";
import { useMemoryStore } from "./memoryService";
import { usePreferences } from "./preferences";
import { intelligenceService } from "./intelligenceService";
import { OpenAIError } from "./ai/openai";
import { AI_ERROR_EVENT, NEED_ENGINE_EVENT } from "./ai/events";
import { isEngineReady } from "./ai/config";
import i18next from "i18next";
import { memoryChat, type MemoryChatRequest } from "./ai/chat";
import type {
  AIWithMemoryRequestOptions,
  AIWithMemoryResponse,
  MemoryEntry,
} from "./types";


// Enable for more detailed debugging
const DEBUG_MEMORY = true;

/**
 * Until a parent has chosen an engine Flor answers with a short static greeting
 * (never an error) and asks the UI to open the engine chooser.
 */
function staticGreeting(language: string): AIWithMemoryResponse {
  window.dispatchEvent(new CustomEvent(NEED_ENGINE_EVENT));
  const text = i18next.t("setup.staticGreeting", { lng: language });
  return {
    response: text,
    message: text,
    expression: "happy",
    duration: 8000,
    saveInMemory: null,
    shouldCheckMemory: false,
    selectedMemoryKeys: [],
  };
}

/**
 * Handles AI requests with memory integration
 * @param options Request options including message and memory-related flags
 * @returns AI response with memory-related data
 */
export async function fetchAIWithMemory(
  options: AIWithMemoryRequestOptions
): Promise<AIWithMemoryResponse> {
  if (!isEngineReady()) return staticGreeting(options.language ?? "en");
  return await fetchAIWithMemoryCloud(options);
}

/**
 * Cloud AI implementation (original logic)
 */
async function fetchAIWithMemoryCloud(
  options: AIWithMemoryRequestOptions
): Promise<AIWithMemoryResponse> {
  const {
    message,
    language = "en",
    includeMemoryKeys = false,
    memoryValues = [],
    kidAge,
    isQuietTime,
    dailyLimit,
    hourlyLimit,
    dailyCount,
    hourlyCount,
    robotState,
    favoriteTopics,
    favoriteColor,
    favoriteAnimal,
    kidName,
  } = options;

  if (DEBUG_MEMORY) {
    debugLog("Memory API Request:", {
      message: message.substring(0, 50) + (message.length > 50 ? "..." : ""),
      language,
      includeMemoryKeys,
      memoryValuesCount: memoryValues.length,
    });

    if (memoryValues.length > 0) {
      debugLog("Memory values being sent:", memoryValues);
    }
  }

  // Create the request payload
  const payload: any = {
    message,
    language,
  };

  // If memory values are provided, include them in the request
  if (memoryValues && memoryValues.length > 0) {
    payload.memoryValues = memoryValues;
  }

  // If kid age is provided and not null, include it in the request
  if (kidAge !== undefined && kidAge !== null) {
    payload.kidAge = kidAge;
  }

  // Add limit context if provided
  if (isQuietTime !== undefined) {
    payload.isQuietTime = isQuietTime;
  }
  if (dailyLimit !== undefined && dailyLimit !== null) {
    payload.dailyLimit = dailyLimit;
  }
  if (hourlyLimit !== undefined && hourlyLimit !== null) {
    payload.hourlyLimit = hourlyLimit;
  }
  if (dailyCount !== undefined) {
    payload.dailyCount = dailyCount;
  }
  if (hourlyCount !== undefined) {
    payload.hourlyCount = hourlyCount;
  }

  // Add robot state if provided
  if (robotState !== undefined) {
    payload.robotState = robotState;
  }

  // Add child profile preferences for system prompt personalization
  if (favoriteTopics?.length) payload.favoriteTopics = favoriteTopics;
  if (favoriteColor) payload.favoriteColor = favoriteColor;
  if (favoriteAnimal) payload.favoriteAnimal = favoriteAnimal;
  if (kidName) payload.kidName = kidName;

  // Add manners context (always active)
  payload.mannersEnabled = true; // Always active
  payload.lastMannersReminder = 0; // Will be updated by the service
  payload.lastHealthReminder = 0; // Will be updated by the service

  // Add intelligence context (always active)
  const intelligenceLevel = intelligenceService.getIntelligenceLevel();
  const difficultyAdjustment = intelligenceService.getDifficultyAdjustment();

  payload.intelligenceLevel = intelligenceLevel.level;
  payload.intelligenceScore = intelligenceLevel.score;
  payload.suggestedComplexity = difficultyAdjustment.suggestedComplexity;
  payload.complexityReasoning = difficultyAdjustment.reasoning;
  payload.intelligenceConfidence = intelligenceLevel.confidence;

  // Include the memory keys flag if true
  if (includeMemoryKeys) {
    payload.includeMemoryKeys = true;
  }

  // Add welcome message parameters if this is a welcome message request
  if (options.generateWelcome) {
    payload.generateWelcome = true;
    if (options.kidName) payload.kidName = options.kidName;
    if (options.birthDate) payload.birthDate = options.birthDate;
    if (options.isFirstTime !== undefined) payload.isFirstTime = options.isFirstTime;
    if (options.currentDate) payload.currentDate = options.currentDate;
    if (options.preferences) payload.preferences = options.preferences;
  }

  try {
    debugLog("Sending memory chat request to OpenAI");
    const data = await memoryChat(payload as MemoryChatRequest);

    if (DEBUG_MEMORY) {
      debugLog("Memory API Response:", data);
    }

    // Extract memory-related fields from the response with defaults
    const {
      response: aiResponse = "",
      saveInMemory = null,
      shouldCheckMemory = false,
      selectedMemoryKeys = [],
      conversationSummary = null,
    } = data || {};

    // Store conversation summary if the backend produced one
    if (conversationSummary) {
      const memoryStore = useMemoryStore.getState();
      memoryStore.setConversationSummary(conversationSummary);
    }

    // Verify we have at least a response field
    if (!aiResponse && aiResponse !== "") {
      console.error(
        "Invalid API response format - missing response field:",
        data
      );
    }

    // Process any memory entries that need to be saved
    if (saveInMemory) {
      if (DEBUG_MEMORY) {
        debugLog("Saving memory entries:", saveInMemory);
      }

      const memoryStore = useMemoryStore.getState();

      // Save each key-value pair as a separate memory entry
      Object.entries(saveInMemory).forEach(([key, value]) => {
        // Type guard for object values
        const isObject = typeof value === "object" && value !== null;

        // Extract category with type safety
        let category = "general";
        if (
          isObject &&
          "category" in value &&
          typeof value.category === "string"
        ) {
          category = value.category;
        }

        // Extract relevance with type safety
        let relevance = 0.5;
        if (
          isObject &&
          "relevance" in value &&
          typeof value.relevance === "number"
        ) {
          relevance = value.relevance;
        }

        // Extract actual value with type safety
        let actualValue = value;
        if (isObject) {
          if ("value" in value) {
            actualValue = value.value;
          } else if ("data" in value) {
            actualValue = value.data;
          }
        }

        // Normalize the key before saving
        const canonicalKey = normalizeMemoryKey(key);
        memoryStore.saveMemoryEntry({
          key: canonicalKey,
          value: actualValue,
          category,
          relevance,
        });

        if (DEBUG_MEMORY) {
          debugLog(
            `Memory saved: key=${canonicalKey}, value=${JSON.stringify(
              actualValue
            )}, category=${category}, relevance=${relevance}`
          );
        }
      });
    }

    return {
      response: aiResponse || data?.message || "",
      message: data?.message, // For welcome messages
      expression: data?.expression as AIWithMemoryResponse["expression"], // For welcome messages
      duration: data?.duration, // For welcome messages
      saveInMemory,
      shouldCheckMemory,
      selectedMemoryKeys,
    };
  } catch (error) {
    console.error("Error in fetchAIWithMemory:", error);

    // Tell the parent-facing UI (toast) what went wrong, e.g. a rejected key
    if (error instanceof OpenAIError) {
      window.dispatchEvent(
        new CustomEvent(AI_ERROR_EVENT, { detail: { code: error.code } })
      );
    }

    // Return a language-aware default response in case of error
    const fallbackMessage =
      language === "es"
        ? "Estoy teniendo problemas para conectarme ahora mismo. ¿Podrías intentar de nuevo en un momento?"
        : "I'm having trouble connecting right now. Could you try again in a moment?";

    return {
      response: fallbackMessage,
      error: error instanceof Error ? error.message : String(error),
      errorCode: error instanceof OpenAIError ? error.code : undefined,
      saveInMemory: null,
      shouldCheckMemory: false,
      selectedMemoryKeys: [],
    };
  }
}

/**
 * Retrieves memory values based on selected keys
 * @param selectedKeys Array of memory keys to retrieve
 * @returns Array of memory entries matching the selected keys
 */
export function getMemoryValuesByKeys(selectedKeys: string[]): MemoryEntry[] {
  if (!selectedKeys || selectedKeys.length === 0) {
    return [];
  }

  // Normalize all requested keys
  const normalizedKeys = selectedKeys.map(normalizeMemoryKey);
  const memoryStore = useMemoryStore.getState();
  // Also normalize all stored keys for matching
  const results = memoryStore.memoryEntries.filter((entry) =>
    normalizedKeys.includes(normalizeMemoryKey(entry.key))
  );

  if (DEBUG_MEMORY) {
    debugLog(
      `Memory retrieval: requested keys=${selectedKeys.join(
        ", "
      )}, normalized keys=${normalizedKeys.join(", ")}, found=${
        results.length
      } entries`
    );
    if (results.length > 0) {
      debugLog("Retrieved memory values:", results);
    } else {
      debugLog("No memory entries found for the requested keys");
    }
  }

  return results;
}

/**
 * Handles the complete AI memory workflow
 * @param message User message to process
 * @param language Language code (default: 'en')
 * @param limitContext Optional limit context for AI awareness
 * @returns The AI response text
 */
export async function processAIWithMemory(
  message: string,
  language: string = "en",
  limitContext?: {
    isQuietTime?: boolean;
    dailyLimit?: number | null;
    hourlyLimit?: number | null;
    dailyCount?: number;
    hourlyCount?: number;
    kidAge?: number | null;
    robotState?: {
      wasSleeping?: boolean;
      justWokeUp?: boolean;
      currentState?: string;
      timeSinceLastStateChange?: number;
    };
    aiPronouns?: "she" | "he" | "they";
    favoriteTopics?: string[];
    favoriteColor?: string;
    favoriteAnimal?: string;
    kidName?: string;
  }
): Promise<string> {
  if (DEBUG_MEMORY) {
    debugLog(`===== Starting AI Memory Workflow =====`);
    debugLog(`Message: "${message}"`);
    debugLog(`Language: ${language}`);
  }

  // No engine yet: greet statically, don't touch history or counters
  if (!isEngineReady()) return staticGreeting(language).response;

  // Get available memory keys first
  const memoryStore = useMemoryStore.getState();
  const availableMemoryEntries = memoryStore.memoryEntries;

  // Get preferences for time information
  const preferences = usePreferences.getState();

  // Check quiet hours and time of day
  const isQuietTime = preferences.isQuietTime();
  const timeOfDay = preferences.getTimeOfDay();
  const timeSinceLastInteraction = preferences.getTimeSinceLastInteraction();
  // Get kid age, but handle anonymous users
  const kidAge = preferences.skipAgeRequirement
    ? null
    : preferences.getCalculatedAge();

  // Get current hour for time-based context
  const currentHour = new Date().getHours();
  const currentMinute = new Date().getMinutes();

  // Update last interaction time
  preferences.setState((state) => ({
    ...state,
    lastInteractionTime: Date.now(),
    interactionCount: state.interactionCount + 1,
  }));

  // Get recent conversation history
  const recentMessages = memoryStore.context.recentMessages;

  if (DEBUG_MEMORY) {
    debugLog(`Current memory entries: ${availableMemoryEntries.length}`);
    debugLog(`Recent messages: ${recentMessages.length}`);
    debugLog(`Time of day: ${timeOfDay}`);
    debugLog(`Is quiet time: ${isQuietTime}`);
    debugLog(`Time since last interaction: ${timeSinceLastInteraction.text}`);
  }

  // Create a list of available memory keys with metadata
  const availableKeys = availableMemoryEntries.map((entry) => ({
    key: entry.key,
    category: entry.category || "general",
    lastUpdated: new Date(entry.timestamp).toISOString(),
  }));

  if (DEBUG_MEMORY && availableKeys.length > 0) {
    debugLog("Available memory keys:", availableKeys);
  }

  // Format conversation history
  let conversationContext = "";
  if (recentMessages.length > 0) {
    conversationContext = recentMessages
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    if (DEBUG_MEMORY) {
      debugLog("Including conversation context:", conversationContext);
      debugLog("Recent messages count:", recentMessages.length);
    }
  } else {
  }

  // First, send available keys and check if we need to query memory
  // Start with the original message
  let memoryInfoMessage = message;

  // Add time context information
  const timeContext = {
    currentTime: `${currentHour.toString().padStart(2, "0")}:${currentMinute
      .toString()
      .padStart(2, "0")}`,
    timeOfDay: timeOfDay,
    isQuietTime: isQuietTime,
    timeSinceLastInteraction: timeSinceLastInteraction,
    kidName: preferences.skipNameRequirement
      ? null
      : preferences.kidName || null,
    language: preferences.language,
    dailyLimit: preferences.maxInteractionsPerDay,
    hourlyLimit: preferences.maxInteractionsPerHour,
    dailyCount: preferences.dailyInteractionCount,
    hourlyCount: preferences.hourlyInteractionCount,
  };

  memoryInfoMessage = `${memoryInfoMessage}\n\n[SYSTEM: Time context:\n${JSON.stringify(
    timeContext,
    null,
    2
  )}]`;

  // Prepend prior conversation summary if available
  const storedSummary = memoryStore.conversationSummary;
  if (storedSummary) {
    memoryInfoMessage = `${memoryInfoMessage}\n\n[SYSTEM: Previous conversation summary:\n${storedSummary}]`;
  }

  // Add conversation history if available
  if (conversationContext) {
    memoryInfoMessage = `${memoryInfoMessage}\n\n[SYSTEM: Recent conversation history:\n${conversationContext}]`;
  }

  // Add available memory keys
  if (availableKeys.length > 0) {
    memoryInfoMessage = `${memoryInfoMessage}\n\n[SYSTEM: Available memory keys: ${JSON.stringify(
      availableKeys
    )}]`;
  }

  // First request with available keys information
  const initialResponse = await fetchAIWithMemory({
    message: memoryInfoMessage,
    language,
    includeMemoryKeys: true,
    kidAge,
    isQuietTime: limitContext?.isQuietTime,
    dailyLimit: limitContext?.dailyLimit ?? undefined,
    hourlyLimit: limitContext?.hourlyLimit ?? undefined,
    dailyCount: limitContext?.dailyCount,
    hourlyCount: limitContext?.hourlyCount,
    robotState: limitContext?.robotState,
    aiPronouns: limitContext?.aiPronouns,
    favoriteTopics: limitContext?.favoriteTopics,
    favoriteColor: limitContext?.favoriteColor,
    favoriteAnimal: limitContext?.favoriteAnimal,
    kidName: limitContext?.kidName,
  });

  if (DEBUG_MEMORY) {
    debugLog("Initial response:", {
      shouldCheckMemory: initialResponse.shouldCheckMemory,
      selectedMemoryKeys: initialResponse.selectedMemoryKeys,
      hasMemoryToSave: !!initialResponse.saveInMemory,
    });
  }

  // After processing the user message, save it to conversation history
  memoryStore.addMessage("user", message);

  if (DEBUG_MEMORY) {
    debugLog("💾 SAVED USER MESSAGE TO CONVERSATION HISTORY:", message);
    debugLog(
      "Current conversation history after user message:",
      memoryStore.context.recentMessages
    );
  }

  // When we get a response, save the AI's response to conversation history as well
  let responseToReturn = "";

  if (
    !initialResponse.shouldCheckMemory ||
    !initialResponse.selectedMemoryKeys.length
  ) {
    responseToReturn = initialResponse.response;
    memoryStore.addMessage("assistant", responseToReturn);

    if (DEBUG_MEMORY) {
      debugLog(
        "💾 SAVED AI RESPONSE TO CONVERSATION HISTORY:",
        responseToReturn.substring(0, 100) + "..."
      );
      debugLog(
        "Current conversation history after AI response:",
        memoryStore.context.recentMessages
      );
    }

    // Update manners tracking if manners were mentioned
    if (
      responseToReturn.toLowerCase().includes("por favor") ||
      responseToReturn.toLowerCase().includes("please") ||
      responseToReturn.toLowerCase().includes("gracias") ||
      responseToReturn.toLowerCase().includes("thank you") ||
      responseToReturn.toLowerCase().includes("hola") ||
      responseToReturn.toLowerCase().includes("hello")
    ) {
      const preferences = usePreferences.getState();
      preferences.setState({ lastMannersReminder: Date.now() });
    }

    // Update intelligence tracking (always active)
    const wasSuccessful =
      !responseToReturn.toLowerCase().includes("problemas") &&
      !responseToReturn.toLowerCase().includes("trouble");
    const complexityLevel = 0.5; // Default complexity for now
    intelligenceService.updateIntelligenceLevel(
      message,
      responseToReturn,
      wasSuccessful,
      complexityLevel
    );

    if (DEBUG_MEMORY) {
      debugLog("No memory retrieval needed, returning initial response");
      debugLog(`===== Ending AI Memory Workflow =====`);
    }
    return responseToReturn;
  }

  // If the AI wants to check memory, validate the requested keys first
  const requestedKeys = initialResponse.selectedMemoryKeys;
  const validKeys = requestedKeys.filter((key) =>
    availableMemoryEntries.some((entry) => entry.key === key)
  );

  if (DEBUG_MEMORY) {
    if (validKeys.length < requestedKeys.length) {
      const invalidKeys = requestedKeys.filter(
        (key) => !validKeys.includes(key)
      );
      debugLog(`Some requested keys are invalid: ${invalidKeys.join(", ")}`);
    }
    debugLog(`Valid memory keys for retrieval: ${validKeys.join(", ")}`);
  }

  // Get memory values for valid keys only
  const memoryValues = getMemoryValuesByKeys(validKeys);

  // Make a second request with the memory values
  if (memoryValues.length > 0) {
    if (DEBUG_MEMORY) {
      debugLog("Making second request with memory values");
    }

    const contextAwareResponse = await fetchAIWithMemory({
      message,
      language,
      memoryValues,
      kidAge,
      isQuietTime: limitContext?.isQuietTime,
      dailyLimit: limitContext?.dailyLimit ?? undefined,
      hourlyLimit: limitContext?.hourlyLimit ?? undefined,
      dailyCount: limitContext?.dailyCount,
      hourlyCount: limitContext?.hourlyCount,
      robotState: limitContext?.robotState,
      aiPronouns: limitContext?.aiPronouns,
      favoriteTopics: limitContext?.favoriteTopics,
      favoriteColor: limitContext?.favoriteColor,
      favoriteAnimal: limitContext?.favoriteAnimal,
      kidName: limitContext?.kidName,
    });

    responseToReturn = contextAwareResponse.response;
    memoryStore.addMessage("assistant", responseToReturn);

    // Update manners tracking if manners were mentioned
    if (
      responseToReturn.toLowerCase().includes("por favor") ||
      responseToReturn.toLowerCase().includes("please") ||
      responseToReturn.toLowerCase().includes("gracias") ||
      responseToReturn.toLowerCase().includes("thank you") ||
      responseToReturn.toLowerCase().includes("hola") ||
      responseToReturn.toLowerCase().includes("hello")
    ) {
      const preferences = usePreferences.getState();
      preferences.setState({ lastMannersReminder: Date.now() });
    }

    // Update intelligence tracking (always active)
    const wasSuccessful =
      !responseToReturn.toLowerCase().includes("problemas") &&
      !responseToReturn.toLowerCase().includes("trouble");
    const complexityLevel = 0.5; // Default complexity for now
    intelligenceService.updateIntelligenceLevel(
      message,
      responseToReturn,
      wasSuccessful,
      complexityLevel
    );

    if (DEBUG_MEMORY) {
      debugLog("Context-aware response received");
      debugLog(`===== Ending AI Memory Workflow =====`);
    }

    return responseToReturn;
  }

  // If no memory values were found, return the initial response
  responseToReturn = initialResponse.response;
  memoryStore.addMessage("assistant", responseToReturn);

  // Update manners tracking if manners were mentioned
  if (
    responseToReturn.toLowerCase().includes("por favor") ||
    responseToReturn.toLowerCase().includes("please") ||
    responseToReturn.toLowerCase().includes("gracias") ||
    responseToReturn.toLowerCase().includes("thank you") ||
    responseToReturn.toLowerCase().includes("hola") ||
    responseToReturn.toLowerCase().includes("hello")
  ) {
    const preferences = usePreferences.getState();
    preferences.setState({ lastMannersReminder: Date.now() });
  }

  if (DEBUG_MEMORY) {
    debugLog("No memory values found, returning initial response");
    debugLog(`===== Ending AI Memory Workflow =====`);
  }

  return responseToReturn;
}

// Helper: Normalize memory keys for favorite animal
function normalizeMemoryKey(key: string): string {
  const animalKeys = [
    "animal_favorito",
    "pokemon_favorito",
    "favorite_animal",
    "favorite_pokemon",
  ];
  if (animalKeys.includes(key)) {
    // Use Spanish or English canonical key based on content
    if (key.includes("favorito") || key.includes("animal")) {
      return "animal_favorito";
    } else {
      return "favorite_animal";
    }
  }
  return key;
}

/**
 * Process welcome message with either local or cloud AI based on preferences
 * @param options Welcome message request options
 * @returns AI welcome response
 */
export async function processAIWelcomeMessage(
  options: AIWithMemoryRequestOptions
): Promise<AIWithMemoryResponse> {
    const response = await fetchAIWithMemory(options);
    return response;
  }

