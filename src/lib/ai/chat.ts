/**
 * Text chat, ported from the former `memory-chat` and `idle-chat` server
 * functions. Runs entirely in the browser and calls OpenAI directly with the
 * parent's own key. Plan/limit/database code from the server was dropped.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { temperatureOrUndefined, DEFAULT_TEMPERATURE } from "./config";
import { chatCompletion } from "./engines";
import type { ChatMessage } from "./openai";
import {
  createWelcomeSystemPrompt,
  createWelcomeUserPrompt,
  isTodayBirthday,
  getSystemPrompt,
  getSpanishTimeOfDay,
  formatMemoryContext,
  getMemoryInstructions,
} from "./chatPrompts";
import { getIdleChatSystemPrompt } from "./idlePrompts";
import i18next from "i18next";
import { checkOutput, extractChildText, forceSoftLine, guardInput, guardOutput, withRiskCheck } from "./safety";
import { getEngine } from "./config";

// Conversation summarization
/** The stored summary is reused for this many turns before being rebuilt. */
const SUMMARY_REFRESH_EVERY = 8;
let summaryTurnsSinceRefresh = 0;
const SUMMARIZE_THRESHOLD = 14; // Summarize when history exceeds this many messages
const RECENT_MESSAGES_KEEP = 6; // Keep the last N messages verbatim

// Token caps. Higher than the old server values because reasoning models
// spend part of the cap on hidden reasoning and could return empty text.
const CHAT_MAX_TOKENS = 1500;
const WELCOME_MAX_TOKENS = 600;

export interface MemoryChatRequest {
  message: string;
  language?: string;
  includeMemoryKeys?: boolean;
  kidAge?: number | null;
  isQuietTime?: boolean;
  dailyLimit?: number | null;
  hourlyLimit?: number | null;
  dailyCount?: number;
  hourlyCount?: number;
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
  mannersEnabled?: boolean;
  lastMannersReminder?: number;
  lastHealthReminder?: number;
  intelligenceLevel?: "beginner" | "intermediate" | "advanced" | "expert";
  intelligenceScore?: number;
  suggestedComplexity?: number;
  complexityReasoning?: string;
  intelligenceConfidence?: number;
  memoryValues?: Array<{
    key: string;
    value: any;
    timestamp: number;
    category?: string;
    relevance?: number;
  }>;
  // Welcome message generation
  generateWelcome?: boolean;
  kidName?: string;
  birthDate?: string;
  isFirstTime?: boolean;
  currentDate?: string;
  preferences?: {
    favoriteTopics?: string[];
    favoriteColor?: string;
    favoriteAnimal?: string;
  };
}

export interface MemoryChatResponse {
  response?: string;
  message?: string;
  expression?: string;
  duration?: number;
  saveInMemory?: Record<string, any> | null;
  shouldCheckMemory?: boolean;
  selectedMemoryKeys?: string[];
  conversationSummary?: string;
  isWelcomeMessage?: boolean;
}

async function summarizeConversationHistory(
  messages: Array<{ role: string; content: string }>,
  language: string,
): Promise<{ summary: string; recentMessages: Array<{ role: string; content: string }> }> {
  if (messages.length <= SUMMARIZE_THRESHOLD) {
    return { summary: "", recentMessages: messages };
  }

  const splitIndex = messages.length - RECENT_MESSAGES_KEEP;
  const olderMessages = messages.slice(0, splitIndex);
  const recentMessages = messages.slice(splitIndex);

  const olderText = olderMessages
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  const summarizePrompt =
    language === "es"
      ? `Resume esta conversación entre un niño y Flor (un compañero robótico educativo) en 3-5 oraciones. Captura los temas principales, cualquier dato personal mencionado, y el tono emocional. Responde SOLO con el resumen, sin explicaciones adicionales.`
      : `Summarize this conversation between a child and Flor (an educational robotic companion) in 3-5 sentences. Capture the main topics, any personal facts mentioned, and emotional tone. Respond ONLY with the summary, no additional explanations.`;

  try {
    const content = await chatCompletion({
      purpose: "chat",
      messages: [
        { role: "system", content: summarizePrompt },
        { role: "user", content: olderText },
      ],
      maxTokens: 300,
    });
    const summary = content.trim();
    return { summary, recentMessages };
  } catch (err) {
    console.error("Summarization error:", err);
    return { summary: "", recentMessages: messages };
  }
}

/** Parse a JSON object, tolerating prose or code fences around it (small models). */
function parseLooseJson(text: string): Record<string, any> | null {
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" ? v : null;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      const v = JSON.parse(m[0]);
      return v && typeof v === "object" ? v : null;
    } catch {
      return null;
    }
  }
}

/** Gentle kid-facing line used when a model's output is unusable (never braces). */
function fallbackLine(language: string): string {
  return i18next.t("ai.garbled", { lng: language });
}

/** First usable string in a parsed object: preferred keys, then any top-level string. */
function firstString(obj: Record<string, any>, preferred: string[]): string | null {
  for (const k of preferred) {
    if (typeof obj[k] === "string" && obj[k].trim()) return obj[k];
  }
  for (const v of Object.values(obj)) {
    if (typeof v === "string" && v.trim()) return v;
  }
  return null;
}

/** Plain-text reply: never returns something that looks like JSON or a fence. */
function cleanReply(raw: string, language: string): string {
  const text = raw.trim();
  if (!text) return fallbackLine(language);
  const parsed = parseLooseJson(text);
  if (parsed) return firstString(parsed, ["response", "message", "text"]) ?? fallbackLine(language);
  // Truncated or malformed JSON / code fence: don't show or speak braces
  if (/^[[{`]/.test(text)) return fallbackLine(language);
  return text;
}

/**
 * Text chat entry point. Safety layer, input side: the pattern rules run first,
 * then the AI risk check (in parallel with the reply on cloud engines, before
 * it on local ones). A hit gets the fixed reply and the model reply is dropped.
 */
export async function memoryChat(
  params: MemoryChatRequest
): Promise<MemoryChatResponse> {
  if (params.generateWelcome) return memoryChatCore(params);
  if (!params.message) throw new Error("Message is required");

  const language = params.language ?? "en";
  const childText = extractChildText(params.message);
  const ctx = { language, pronouns: params.aiPronouns, age: params.kidAge };

  const fixed = (response: string): MemoryChatResponse => ({
    response,
    shouldCheckMemory: false,
    selectedMemoryKeys: [],
    saveInMemory: null,
  });

  const rule = guardInput(childText, ctx);
  if (rule) return fixed(rule);

  const run = await withRiskCheck(childText, ctx, () => memoryChatCore(params), {
    engine: getEngine(),
  });
  if (run.blocked) return fixed(run.blocked);
  const res = run.value as MemoryChatResponse;
  // The AI check did not answer in time: lean on the soft line for sensitive messages
  if (run.timedOut && res.response) {
    res.response = forceSoftLine(res.response, childText, language);
  }
  return res;
}

async function memoryChatCore(
  params: MemoryChatRequest
): Promise<MemoryChatResponse> {
  const {
    message,
    language = "en",
    includeMemoryKeys,
    kidAge,
    isQuietTime,
    dailyLimit,
    hourlyLimit,
    dailyCount,
    hourlyCount,
    aiPronouns,
    memoryValues,
    mannersEnabled = false,
    lastMannersReminder = 0,
    lastHealthReminder = 0,
    intelligenceLevel,
    intelligenceScore,
    suggestedComplexity,
    complexityReasoning,
    intelligenceConfidence,
    generateWelcome = false,
    kidName,
    birthDate,
    isFirstTime = false,
    currentDate,
    preferences,
  } = params;
  const validatedData = params;

  if (!message) {
    throw new Error("Message is required");
  }

  if (generateWelcome) {
    return generateWelcomeMessage({
      language,
      kidName,
      kidAge,
      birthDate,
      isFirstTime,
      currentDate,
      preferences,
    });
  }

  // Initialize time context
  let timeContext: Record<string, unknown> | null = null;

  // Detect if the message is about the robot's origins/identity
  const robotKeywords = [
    "quién te hizo",
    "who made you",
    "quién te creó",
    "who created you",
    "de dónde vienes",
    "where do you come from",
    "cómo naciste",
    "how were you born",
    "quién eres",
    "who are you",
    "qué eres",
    "what are you",
    "tu creador",
    "your creator",
    "tu padre",
    "your father",
    "kevin",
    "ariza",
    "ada",
  ];

  const isAboutRobot = robotKeywords.some((keyword) =>
    message.toLowerCase().includes(keyword.toLowerCase())
  );

  // Check if manners reminder should be given
  const shouldRemindManners =
    mannersEnabled &&
    lastMannersReminder &&
    Date.now() - lastMannersReminder >= 15 * 60 * 1000; // 15 minutes

  // Health reminder logic - respect 1-hour initial delay like frontend
  const shouldRemindHealth =
    mannersEnabled &&
    lastHealthReminder &&
    lastHealthReminder > 0 && // Ensure it's been set (not 0)
    // Check if it's been at least 1 hour since the initial delay was set
    // AND at least 30 minutes since the last actual reminder
    Date.now() - lastHealthReminder >= 60 * 60 * 1000; // 1 hour minimum

  // Extract time context if present in the message
  const timeContextMatch = message.match(
    /\[SYSTEM: Time context:\n([\s\S]*?)\]/
  );
  if (timeContextMatch && timeContextMatch[1]) {
    try {
      timeContext = JSON.parse(timeContextMatch[1]);
    } catch (error) {
      console.error("Error parsing time context:", error);
    }
  }

  // Process message to extract conversation history if present
  let userMessage = message;
  let conversationHistory = "";

  // Extract conversation history if present in the message
  const conversationHistoryMatch = userMessage.match(
    /\[SYSTEM: Recent conversation history:\n([\s\S]*?)\]/
  );
  if (conversationHistoryMatch && conversationHistoryMatch[1]) {
    conversationHistory = conversationHistoryMatch[1];

    // Remove the system tag from the user message
    userMessage = message
      .replace(/\[SYSTEM: Recent conversation history:\n[\s\S]*?\]/, "")
      .trim();
  }

  // Safety layer, output side (the input side lives in memoryChat)
  const childText = extractChildText(message);
  const guardCtx = { language, pronouns: aiPronouns, age: kidAge };

  // Generate system prompt using the comprehensive function
  const messageContext = {
    aiPronouns,
    kidAge,
    isQuietTime,
    dailyLimit,
    hourlyLimit,
    dailyCount,
    hourlyCount,
    robotState: validatedData.robotState ?? {
      wasSleeping: false,
      justWokeUp: false,
      currentState: "normal",
      timeSinceLastStateChange: 0,
    },
    kidName: validatedData.kidName,
    favoriteTopics: validatedData.favoriteTopics,
    favoriteColor: validatedData.favoriteColor,
    favoriteAnimal: validatedData.favoriteAnimal,
  };

  let systemPrompt = getSystemPrompt(language, messageContext);

  // Add health reminder if needed
  if (shouldRemindHealth) {
    const healthReminder =
      language === "es"
        ? "\n\nRECORDATORIO DE SALUD: Es un buen momento para recordar gentilmente sobre la importancia de tomar agua, estirarse, o hacer una pausa para cuidar el cuerpo."
        : "\n\nHEALTH REMINDER: This is a good time to gently remind about the importance of drinking water, stretching, or taking a break to care for the body.";
    systemPrompt += healthReminder;
  }

  // Add robot identity context if the message is about robot origins
  if (isAboutRobot) {
    const robotIdentityContext =
      language === "es"
        ? "\n\nCONTEXTO DE IDENTIDAD: El niño está preguntando sobre tu origen o identidad. Responde de manera apropiada para su edad, mencionando que fuiste creada por Kevin para ser una compañera de aprendizaje y diversión. Sé amigable y evita detalles técnicos complejos."
        : "\n\nIDENTITY CONTEXT: The child is asking about your origin or identity. Respond age-appropriately, mentioning that you were created by Kevin to be a learning and fun companion. Be friendly and avoid complex technical details.";
    systemPrompt += robotIdentityContext;
  }

  // Construct the messages array for the OpenAI request
  const messages: Array<{ role: string; content: string }> = [];

  // Add conversation history FIRST (as user messages, not system messages)
  // This prevents it from overriding the system prompt
  if (conversationHistory) {
    // Parse conversation history and add as user/assistant messages
    const historyLines = conversationHistory.split("\n");
    let currentUserMessage = "";
    let currentAssistantMessage = "";

    for (const line of historyLines) {
      if (line.startsWith("user:")) {
        // Save previous assistant message if exists
        if (currentAssistantMessage) {
          messages.push({
            role: "assistant",
            content: currentAssistantMessage.trim(),
          });
          currentAssistantMessage = "";
        }
        currentUserMessage = line.replace("user:", "").trim();
      } else if (line.startsWith("assistant:")) {
        // Save previous user message if exists
        if (currentUserMessage) {
          messages.push({
            role: "user",
            content: currentUserMessage.trim(),
          });
          currentUserMessage = "";
        }
        currentAssistantMessage = line.replace("assistant:", "").trim();
      } else if (currentAssistantMessage) {
        // Continue building assistant message
        currentAssistantMessage += " " + line.trim();
      }
    }

    // Add final messages
    if (currentUserMessage) {
      messages.push({
        role: "user",
        content: currentUserMessage.trim(),
      });
    }
    if (currentAssistantMessage) {
      messages.push({
        role: "assistant",
        content: currentAssistantMessage.trim(),
      });
    }
  }

  // Summarize older conversation history if it's too long
  let conversationSummary = "";
  if (messages.length > SUMMARIZE_THRESHOLD) {
    // Reuse the summary the client already stored instead of paying for a new
    // one every turn; refresh it every SUMMARY_REFRESH_EVERY turns.
    const stored = message.match(/\[SYSTEM: Previous conversation summary:\n([\s\S]*?)\]/)?.[1]?.trim();
    const reuse = !!stored && summaryTurnsSinceRefresh < SUMMARY_REFRESH_EVERY;
    let result: { summary: string; recentMessages: Array<{ role: string; content: string }> };
    if (reuse) {
      summaryTurnsSinceRefresh++;
      result = { summary: stored as string, recentMessages: messages.slice(-RECENT_MESSAGES_KEEP) };
    } else {
      summaryTurnsSinceRefresh = 0;
      result = await summarizeConversationHistory(messages, language);
    }
    conversationSummary = result.summary;
    messages.length = 0;
    if (conversationSummary) {
      messages.push({
        role: "system",
        content: language === "es"
          ? `[RESUMEN DE CONVERSACIÓN ANTERIOR]\n${conversationSummary}`
          : `[PREVIOUS CONVERSATION SUMMARY]\n${conversationSummary}`,
      });
    }
    for (const m of result.recentMessages) {
      messages.push(m);
    }
  }

  // Add the main system prompt AFTER conversation history
  messages.unshift({
    role: "system",
    content: systemPrompt,
  });

  // Detect missing manners in user message
  const lowerMessage = userMessage.toLowerCase();

  // Check if user has already greeted in this message or recent conversation
  const greetingWords = [
    "hola",
    "hello",
    "hi",
    "hey",
    "buenos días",
    "good morning",
    "buenas tardes",
    "good afternoon",
    "buenas noches",
    "good evening",
    "saludos",
    "greetings",
  ];

  const hasGreeted = greetingWords.some(
    (greeting) =>
      lowerMessage.includes(greeting) ||
      conversationHistory.toLowerCase().includes(greeting)
  );

  // Check if user said please
  const hasPlease =
    lowerMessage.includes("por favor") || lowerMessage.includes("please");

  // Check if user said thank you
  const hasThankYou =
    lowerMessage.includes("gracias") || lowerMessage.includes("thank you");

  let missingManners: string | null = null;

  // Only remind about greeting if they haven't greeted AND it's the start of a conversation
  if (!hasGreeted && conversationHistory.trim() === "") {
    missingManners = "greeting";
  }
  // Only remind about please if they made a request without it
  else if (
    !hasPlease &&
    (lowerMessage.includes("quiero") ||
      lowerMessage.includes("puedes") ||
      lowerMessage.includes("i want") ||
      lowerMessage.includes("can you"))
  ) {
    missingManners = "please";
  }
  // Only remind about thank you if they received help but didn't thank
  else if (
    !hasThankYou &&
    (lowerMessage.includes("ayuda") ||
      lowerMessage.includes("help") ||
      lowerMessage.includes("explica") ||
      lowerMessage.includes("explain"))
  ) {
    missingManners = "thank_you";
  }

  // Add manners context if needed
  if (mannersEnabled && (shouldRemindManners || missingManners)) {
    let mannersContext = "";

    if (language === "es") {
      mannersContext = "MANERAS Y CORTESÍA: ";
      if (missingManners) {
        switch (missingManners) {
          case "greeting":
            mannersContext +=
              "El niño no saludó en esta conversación. Recuérdale gentilmente que es bueno saludar al comenzar una conversación, pero solo si es realmente el inicio de la conversación.";
            break;
          case "please":
            mannersContext +=
              "El niño hizo una petición sin decir 'por favor'. Recuérdale amablemente que 'por favor' hace las peticiones más educadas, pero solo si la petición es directa.";
            break;
          case "thank_you":
            mannersContext +=
              "El niño recibió ayuda pero no dijo 'gracias'. Recuérdale gentilmente que 'gracias' muestra aprecio.";
            break;
          case "excuse_me":
            mannersContext +=
              "El niño interrumpió sin decir 'disculpa'. Recuérdale que 'disculpa' es educado al interrumpir.";
            break;
          case "sorry":
            mannersContext +=
              "El niño cometió un error pero no se disculpó. Recuérdale que 'lo siento' muestra que nos importan los sentimientos de otros.";
            break;
        }
      } else if (shouldRemindManners) {
        mannersContext +=
          "Es un buen momento para recordar gentilmente sobre la importancia de los buenos modales en las conversaciones.";
      }
    } else {
      mannersContext = "MANNERS AND COURTESY: ";
      if (missingManners) {
        switch (missingManners) {
          case "greeting":
            mannersContext +=
              "The child didn't greet in this conversation. Gently remind them that it's nice to greet when starting a conversation, but only if it's truly the beginning of the conversation.";
            break;
          case "please":
            mannersContext +=
              "The child made a request without saying 'please'. Kindly remind them that 'please' makes requests more polite, but only if the request is direct.";
            break;
          case "thank_you":
            mannersContext +=
              "The child received help but didn't say 'thank you'. Gently remind them that 'thank you' shows appreciation.";
            break;
          case "excuse_me":
            mannersContext +=
              "The child interrupted without saying 'excuse me'. Remind them that 'excuse me' is polite when interrupting.";
            break;
          case "sorry":
            mannersContext +=
              "The child made a mistake but didn't apologize. Remind them that 'sorry' shows we care about others' feelings.";
            break;
        }
      } else if (shouldRemindManners) {
        mannersContext +=
          "This is a good time to gently remind about the importance of good manners in conversations.";
      }
    }

    if (mannersContext) {
      messages.push({
        role: "system",
        content: mannersContext,
      });
    }
  }

  // Add memory-specific instructions
  const memoryInstructions = getMemoryInstructions(language);
  messages.push({
    role: "system",
    content: memoryInstructions,
  });

  // Add memory context if provided
  if (memoryValues && memoryValues.length > 0) {
    const memoryContext = formatMemoryContext(memoryValues);
    messages.push({
      role: "system",
      content:
        language === "es"
          ? `Aquí hay información relevante de la memoria:\n${memoryContext}`
          : `Here is relevant memory information:\n${memoryContext}`,
    });
  }

  // Add intelligence context if provided
  if (intelligenceLevel && suggestedComplexity !== undefined) {
    const intelligenceContext =
      language === "es"
        ? `CONTEXTO DE INTELIGENCIA ADAPTATIVA:
      - Nivel de inteligencia detectado: ${intelligenceLevel}
      - Puntuación de inteligencia: ${Math.round(intelligenceScore || 0)}/100
      - Complejidad sugerida: ${Math.round(suggestedComplexity * 100)}%
      - Razón del ajuste: ${
        (complexityReasoning as string) ||
        "Ajuste automático basado en interacciones previas"
      }
      - Confianza en la evaluación: ${Math.round(
        (intelligenceConfidence || 0) * 100
      )}%
      
      IMPORTANTE: Adapta tu respuesta a este nivel de complejidad. Si el nivel es 'beginner', usa lenguaje simple y conceptos básicos. Si es 'advanced' o 'expert', puedes usar conceptos más complejos y vocabulario sofisticado.`
        : `ADAPTIVE INTELLIGENCE CONTEXT:
      - Detected intelligence level: ${intelligenceLevel}
      - Intelligence score: ${Math.round(intelligenceScore || 0)}/100
      - Suggested complexity: ${Math.round(suggestedComplexity * 100)}%
      - Adjustment reasoning: ${
        (complexityReasoning as string) ||
        "Automatic adjustment based on previous interactions"
      }
      - Assessment confidence: ${Math.round(
        (intelligenceConfidence || 0) * 100
      )}%
      
      IMPORTANT: Adapt your response to this complexity level. If the level is 'beginner', use simple language and basic concepts. If it's 'advanced' or 'expert', you can use more complex concepts and sophisticated vocabulary.`;

    messages.push({
      role: "system",
      content: intelligenceContext,
    });
  }

  // Add time context if available
  if (timeContext) {
    const timeContextTyped = timeContext as {
      currentTime?: string;
      timeOfDay?: string;
      kidName?: string;
      timeSinceLastInteraction?: { text?: string };
    };

    messages.push({
      role: "system",
      content:
        language === "es"
          ? `Contexto de tiempo: Son las ${
              timeContextTyped.currentTime || "desconocida"
            } (${getSpanishTimeOfDay(
              timeContextTyped.timeOfDay || "unknown"
            )}). 
          ${
            isQuietTime
              ? "Es hora de descanso/noche."
              : "Es un momento activo del día."
          } 
          ${
            timeContextTyped.kidName
              ? `La última interacción con ${
                  timeContextTyped.kidName
                } fue hace ${
                  timeContextTyped.timeSinceLastInteraction?.text ||
                  "desconocido"
                }.`
              : "Es una nueva interacción."
          }
          ${
            dailyLimit && dailyCount !== undefined
              ? ` Límites diarios: ${dailyCount}/${dailyLimit} interacciones usadas.`
              : ""
          }
          ${
            hourlyLimit && hourlyCount !== undefined
              ? ` Límites por hora: ${hourlyCount}/${hourlyLimit} interacciones usadas.`
              : ""
          }`
          : `Time context: It's ${
              timeContextTyped.currentTime || "unknown"
            } (${timeContextTyped.timeOfDay || "unknown"}). 
          ${
            isQuietTime
              ? "It is quiet/night time."
              : "It is active time of day."
          } 
          ${
            timeContextTyped.kidName
              ? `The last interaction with ${timeContextTyped.kidName} was ${
                  timeContextTyped.timeSinceLastInteraction?.text || "unknown"
                } ago.`
              : "This is a new interaction."
          }
          ${
            dailyLimit && dailyCount !== undefined
              ? ` Daily limits: ${dailyCount}/${dailyLimit} interactions used.`
              : ""
          }
          ${
            hourlyLimit && hourlyCount !== undefined
              ? ` Hourly limits: ${hourlyCount}/${hourlyLimit} interactions used.`
              : ""
          }`,
    });
  }

  // Add the user's message (now cleaned of system tags)
  messages.push({
    role: "user",
    content: userMessage,
  });

  // If we're including memory keys, add instructions for the AI to check memory
  if (includeMemoryKeys) {
    const memoryKeysInstructions =
      language === "es"
        ? `IMPORTANTE: Después de tu respuesta normal, DEBES incluir información sobre memoria en formato JSON.
Formatea tu respuesta COMPLETA como un único objeto JSON válido con estos campos:
- "response": tu respuesta principal para el niño (esta es la única parte que verá el niño)
- "shouldCheckMemory": true si necesitas consultar la memoria, false si no
- "selectedMemoryKeys": array de claves específicas que quieres consultar (SOLO claves existentes)
- "saveInMemory": objeto con nueva información para guardar, o null si no hay nada nuevo

IMPORTANTE: Busca las claves de memoria disponibles en el mensaje después de "[SYSTEM: Available memory keys: [...]]"
Solo puedes solicitar claves que existan en esta lista. Si una clave no existe, debes preguntar directamente.

EJEMPLO DE RESPUESTA COMPLETA (cuando no hay claves disponibles o la que necesitas no existe):
{
"response": "¡Hola! Me encantaría saber cuál es tu animal favorito para recordarlo. 😊",
"shouldCheckMemory": false,
"selectedMemoryKeys": [],
"saveInMemory": null
}

EJEMPLO CUANDO HAY CLAVES DISPONIBLES:
{
"response": "¡Vamos a ver si recuerdo tu animal favorito! 😊",
"shouldCheckMemory": true,
"selectedMemoryKeys": ["animal_favorito"],
"saveInMemory": null
}

Si el niño menciona su animal favorito:
{
"response": "¡Me encanta que te gusten los elefantes! Son animales muy inteligentes. 😊",
"shouldCheckMemory": false,
"selectedMemoryKeys": [],
"saveInMemory": {"animal_favorito": "elefante"}
}`
        : `IMPORTANT: After your normal response, you MUST include memory information in JSON format.
Format your ENTIRE response as a single valid JSON object with these fields:
- "response": your main response to the child (this is the only part the child will see)
- "shouldCheckMemory": true if you need to check memory, false if not
- "selectedMemoryKeys": array of specific keys you want to check (ONLY existing keys)
- "saveInMemory": object with new information to save, or null if nothing new

IMPORTANT: Look for available memory keys in the message after "[SYSTEM: Available memory keys: [...]]"
You can only request keys that exist in this list. If a key doesn't exist, you must ask directly.

EXAMPLE COMPLETE RESPONSE (when no keys are available or the one you need doesn't exist):
{
"response": "Hello! I'd love to know what your favorite animal is so I can remember it. 😊",
"shouldCheckMemory": false,
"selectedMemoryKeys": [],
"saveInMemory": null
}

EXAMPLE WHEN KEYS ARE AVAILABLE:
{
"response": "Let me see if I remember your favorite animal! 😊",
"shouldCheckMemory": true,
"selectedMemoryKeys": ["favorite_animal"],
"saveInMemory": null
}

If the child mentions their favorite animal:
{
"response": "I love that you like elephants! They're very intelligent animals. 😊",
"shouldCheckMemory": false,
"selectedMemoryKeys": [],
"saveInMemory": {"favorite_animal": "elephant"}
}`;

    messages.push({
      role: "system",
      content: memoryKeysInstructions,
    });
  }

  const maxTokens = CHAT_MAX_TOKENS;
  const completion = await chatCompletion({
    purpose: "chat",
    messages: messages as ChatMessage[],
    json: !!includeMemoryKeys,
    maxTokens,
  });

  if (includeMemoryKeys) {
    const parsedResponse = parseLooseJson(completion);
    const text = parsedResponse
      ? firstString(parsedResponse, ["response", "message", "text"])
      : null;
    if (parsedResponse && text) {
      parsedResponse.response = guardOutput(text, guardCtx, childText);
      if (conversationSummary) {
        parsedResponse.conversationSummary = conversationSummary;
      }
      return parsedResponse as MemoryChatResponse;
    } else {
      // Not valid JSON (small models): show cleaned text, skip memory features
      const responseData: MemoryChatResponse = {
        response: guardOutput(cleanReply(completion, language), guardCtx, childText),
        shouldCheckMemory: false,
        selectedMemoryKeys: [],
        saveInMemory: null,
      };
      if (conversationSummary) responseData.conversationSummary = conversationSummary;
      return responseData;
    }
  }

  const responseData: MemoryChatResponse = {
    response: guardOutput(cleanReply(completion, language), guardCtx, childText),
    saveInMemory: null,
    shouldCheckMemory: false,
    selectedMemoryKeys: [],
  };
  if (conversationSummary) responseData.conversationSummary = conversationSummary;
  return responseData;
}

interface WelcomeParams {
  language: string;
  kidName?: string;
  kidAge?: number | null;
  birthDate?: string;
  isFirstTime: boolean;
  currentDate?: string;
  preferences?: MemoryChatRequest["preferences"];
}

async function generateWelcomeMessage(
  p: WelcomeParams
): Promise<MemoryChatResponse> {
  const { language, kidName, kidAge, birthDate, isFirstTime, currentDate, preferences } = p;

  if (!currentDate) {
    throw new Error("currentDate is required for welcome generation");
  }

  const today = new Date(currentDate);
  const locale = language === "es" ? "es-ES" : "en-US";
  const dayOfWeek = today.toLocaleDateString(locale, { weekday: "long" });
  const month = today.toLocaleDateString(locale, { month: "long" });
  const day = today.getDate();
  const year = today.getFullYear();

  const isBirthday = birthDate ? isTodayBirthday(birthDate, currentDate) : false;
  const birthdayAge = isBirthday && kidAge ? kidAge : null;

  const systemPrompt = createWelcomeSystemPrompt(
    language,
    dayOfWeek,
    month,
    day,
    year,
    isBirthday,
    birthdayAge
  );
  const userPrompt = createWelcomeUserPrompt(
    kidName,
    kidAge || undefined,
    isFirstTime,
    preferences
  );

  const content = await chatCompletion({
    purpose: "chat",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    maxTokens: WELCOME_MAX_TOKENS,
    temperature: temperatureOrUndefined(DEFAULT_TEMPERATURE.welcome),
    json: true,
  });
  if (!content.trim()) {
    throw new Error("Empty welcome response");
  }
  // Small models may ignore JSON mode: use the first string, or the plain text
  const parsed = parseLooseJson(content);
  const welcomeText = parsed
    ? firstString(parsed, ["message", "response", "text"])
    : /^[[{`]/.test(content.trim())
    ? null
    : content.trim();
  if (!welcomeText) throw new Error("Unusable welcome response");
  // Safety layer, output side: an unsafe welcome falls back to the static one
  if (checkOutput(welcomeText, language)) throw new Error("Unsafe welcome response");
  const aiResponse: { message?: string; expression?: string; duration?: number } = {
    ...(parsed ?? {}),
    message: welcomeText,
  };

  return {
    message: aiResponse.message,
    expression: aiResponse.expression || "happy",
    duration: aiResponse.duration || 8000,
    isWelcomeMessage: true,
  };
}

export interface IdleChatRequest {
  type: "presence_check" | "random_chat";
  kidName?: string | null;
  kidAge?: number | null;
  favoriteTopics?: string[];
  language?: string;
  memoryValues?: Record<string, unknown>[];
  isQuietTime?: boolean;
  dailyLimit?: number;
  hourlyLimit?: number;
  dailyCount?: number;
  hourlyCount?: number;
}

/** Port of the former `idle-chat` server function. */
export async function idleChat(req: IdleChatRequest): Promise<string> {
  const language = req.language ?? "en";
  const kidName = req.kidName ?? undefined;
  const favoriteTopics = req.favoriteTopics ?? [];

  if (req.type === "presence_check") {
    return language === "es"
      ? `¡Hola ${kidName || "pequeño"}! ¿Sigues ahí? ¡Me gusta mucho hablar contigo!`
      : `Hey ${kidName || "there"}! Are you still there? I miss talking with you!`;
  }

  const systemPrompt = getIdleChatSystemPrompt(
    language,
    kidName,
    favoriteTopics,
    req.memoryValues ?? [],
    req.kidAge ?? undefined,
    req.isQuietTime,
    req.dailyLimit,
    req.hourlyLimit,
    req.dailyCount,
    req.hourlyCount
  );

  const completion = await chatCompletion({
    purpose: "idle",
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content:
          language === "es"
            ? `Genera un mensaje amistoso y casual para iniciar una conversación con ${
                kidName || "el niño"
              }${
                favoriteTopics.length
                  ? `. Tal vez pregunta sobre sus intereses como ${favoriteTopics.join(", ")}`
                  : ""
              }.`
            : `Generate a friendly, casual message to start a conversation with ${
                kidName || "the child"
              }${
                favoriteTopics.length
                  ? `. Maybe ask about their interests like ${favoriteTopics.join(", ")}`
                  : ""
              }.`,
      },
    ],
    maxTokens: CHAT_MAX_TOKENS,
    temperature: temperatureOrUndefined(DEFAULT_TEMPERATURE.idle),
  });

  return (
    (completion &&
      guardOutput(cleanReply(completion, language), {
        language,
        age: req.kidAge,
      })) ||
    (language === "es"
      ? `¡Hola ${kidName || "pequeño"}! ¿Cómo estás hoy? ¡Me encanta hablar contigo!`
      : `Hey ${kidName || "there"}! How are you doing today? I love talking with you!`)
  );
}
