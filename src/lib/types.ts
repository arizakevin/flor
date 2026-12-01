export type RobotExpression =
  | "normal"
  | "happy"
  | "listening"
  | "thinking"
  | "surprised"
  | "sleeping"
  | "waking"
  | "falling_asleep"
  | "confused";
export type RobotStatus =
  | "idle"
  | "processing"
  | "normal"
  | "sleeping"
  | "thinking"
  | "ready";

export interface Conversation {
  id: number;
  userId: number | null;
  messages: Message[];
}

export interface Message {
  id: number;
  conversationId: number;
  content: string;
  isFromUser: boolean;
  timestamp: string;
}

export interface ActivityTopic {
  id: number;
  name: string;
  description: string;
  samplePrompts: string[];
}

export interface Memory {
  id: string;
  timestamp: number;
  type: "fact" | "preference" | "interaction";
  content: string;
}

export interface ConversationContext {
  recentMessages: {
    role: "user" | "assistant";
    content: string;
    timestamp: number;
  }[];
  memories: Memory[];
  childProfile: {
    name?: string;
    interests?: string[];
    learningStyle?: string;
    lastInteractions?: {
      topic: string;
      timestamp: number;
    }[];
  };
}

export interface MemoryEntry {
  key: string;
  value: any;
  timestamp: number;
  category?: string;
  relevance?: number;
}

// AI Memory System related types
export interface AIMemoryResponse {
  saveInMemory?: { [key: string]: any } | null;
  shouldCheckMemory?: boolean;
  selectedMemoryKeys?: string[];
}

export interface AIWithMemoryRequestOptions {
  message: string;
  language?: string;
  includeMemoryKeys?: boolean;
  memoryValues?: MemoryEntry[];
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
    timeSinceLastStateChange?: number; // in minutes
  };
  aiPronouns?: "she" | "he" | "they";
  // Child profile fields (also used by welcome messages)
  favoriteTopics?: string[];
  favoriteColor?: string;
  favoriteAnimal?: string;
  kidName?: string;
  // Welcome message specific fields
  generateWelcome?: boolean;
  birthDate?: string;
  isFirstTime?: boolean;
  currentDate?: string;
  preferences?: {
    interests?: string[];
    favoriteTopics?: string[];
    favoriteColor?: string;
    favoriteAnimal?: string;
  };
}

export interface AIWithMemoryResponse {
  response: string;
  saveInMemory: { [key: string]: any } | null;
  shouldCheckMemory: boolean;
  selectedMemoryKeys: string[];
  // Welcome message specific fields
  message?: string; // Alias for response (for backward compatibility)
  expression?: "happy" | "normal" | "thinking";
  duration?: number;
  error?: string;
  /** Set when the error came from OpenAI (e.g. INVALID_API_KEY, QUOTA_EXCEEDED). */
  errorCode?: string;
}
