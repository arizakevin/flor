import { create } from "zustand";
import { debugLog } from "./debugLog";
import { persist } from "zustand/middleware";

// Migrate old localStorage keys
const migrateOldKeys = () => {
  // Migrate ai-buddy-memory to flor-memory
  const oldMemory = localStorage.getItem('ai-buddy-memory');
  if (oldMemory && !localStorage.getItem('flor-memory')) {
    localStorage.setItem('flor-memory', oldMemory);
    localStorage.removeItem('ai-buddy-memory');
  }
  
  // Migrate aiBuddyThemeColor to florThemeColor
  const oldTheme = localStorage.getItem('aiBuddyThemeColor');
  if (oldTheme && !localStorage.getItem('florThemeColor')) {
    localStorage.setItem('florThemeColor', oldTheme);
    localStorage.removeItem('aiBuddyThemeColor');
  }
};

// Run migration on module load
migrateOldKeys();
import { Memory, MemoryEntry, ConversationContext } from "./types";
interface MemoryState {
  context: ConversationContext;
  conversationSummary: string | null;
  addMemory: (memory: Omit<Memory, "id" | "timestamp">) => void;
  addMessage: (role: "user" | "assistant", content: string) => void;
  setConversationSummary: (summary: string | null) => void;
  updateChildProfile: (
    profile: Partial<ConversationContext["childProfile"]>
  ) => void;
  getRelevantContext: (currentTopic?: string) => string;
  memoryEntries: MemoryEntry[];

  saveMemoryEntry: (entry: Omit<MemoryEntry, "timestamp">) => void;
  getMemoryByKeys: (keys: string[]) => MemoryEntry[];
  getRelevantMemories: (query: string) => MemoryEntry[];
  clearMemoryEntries: () => void;
  clearConversationHistory: () => void;
  /** Reset all memory and context to initial state. Used on logout to clear user data. */
  resetToDefault: () => void;
}

export const useMemoryStore = create<MemoryState>()(
  persist(
    (set, get) => ({
      context: {
        recentMessages: [],
        memories: [],
        childProfile: {},
      },
      conversationSummary: null,
      memoryEntries: [],

      addMemory: (memory) =>
        set((state) => ({
          context: {
            ...state.context,
            memories: [
              ...state.context.memories,
              {
                ...memory,
                id: crypto.randomUUID(),
                timestamp: Date.now(),
              },
            ].slice(-50), // Keep last 50 memories
          },
        })),

      addMessage: (role, content) =>
        set((state) => ({
          context: {
            ...state.context,
            recentMessages: [
              ...state.context.recentMessages,
              {
                role,
                content,
                timestamp: Date.now(),
              },
            ].slice(-20), // Keep last 20 messages so backend can summarize older ones
          },
        })),

      setConversationSummary: (summary) => set({ conversationSummary: summary }),

      updateChildProfile: (profile) =>
        set((state) => ({
          context: {
            ...state.context,
            childProfile: {
              ...state.context.childProfile,
              ...profile,
            },
          },
        })),

      getRelevantContext: (currentTopic) => {
        const state = get();
        const { memories, childProfile, recentMessages } = state.context;

        // Get relevant memories based on topic
        const relevantMemories = currentTopic
          ? memories.filter((m) =>
              m.content.toLowerCase().includes(currentTopic.toLowerCase())
            )
          : memories.slice(-5);

        // Format context string
        const contextParts = [
          // Child profile information
          childProfile.name ? `The child's name is ${childProfile.name}.` : "",
          childProfile.interests?.length
            ? `Their interests include: ${childProfile.interests.join(", ")}.`
            : "",
          childProfile.learningStyle
            ? `They learn best through ${childProfile.learningStyle}.`
            : "",

          // Recent relevant memories
          relevantMemories.length ? "Relevant previous interactions:" : "",
          ...relevantMemories.map((m) => `- ${m.content}`),

          // Recent conversation context
          recentMessages.length ? "Recent conversation:" : "",
          ...recentMessages.map((m) => `${m.role}: ${m.content}`),
        ].filter(Boolean);

        return contextParts.join("\n");
      },

      // Save new memory entry
      saveMemoryEntry: (entry) =>
        set((state) => ({
          memoryEntries: [
            ...state.memoryEntries,
            {
              ...entry,
              timestamp: Date.now(),
            },
          ].slice(-100), // Keep last 100 memory entries
        })),

      // Get memories by specific keys
      getMemoryByKeys: (keys) => {
        const state = get();
        return state.memoryEntries.filter((entry) => keys.includes(entry.key));
      },

      // Get relevant memories based on query
      getRelevantMemories: (query) => {
        const state = get();
        const queryLower = query.toLowerCase();

        return state.memoryEntries
          .filter((entry) => {
            const keyMatch = entry.key.toLowerCase().includes(queryLower);
            const valueMatch =
              typeof entry.value === "string"
                ? entry.value.toLowerCase().includes(queryLower)
                : false;

            return keyMatch || valueMatch;
          })
          .sort((a, b) => {
            if (a.relevance !== undefined && b.relevance !== undefined) {
              return b.relevance - a.relevance;
            }
            return b.timestamp - a.timestamp;
          });
      },

      // Clear all memory entries
      clearMemoryEntries: () =>
        set((state) => ({
          memoryEntries: [],
        })),

      clearConversationHistory: () => {
        debugLog("🧹 CLEARING CONVERSATION HISTORY");
        set((state) => {
          debugLog(
            "Before clear - recentMessages:",
            state.context.recentMessages.length
          );
          debugLog(
            "Before clear - memories:",
            state.context.memories.length
          );
          debugLog(
            "Before clear - memoryEntries:",
            state.memoryEntries.length
          );

          const newState = {
            context: {
              ...state.context,
              recentMessages: [],
              memories: [],
            },
            conversationSummary: null as string | null,
            memoryEntries: [],
          };

          debugLog(
            "After clear - recentMessages:",
            newState.context.recentMessages.length
          );
          debugLog(
            "After clear - memories:",
            newState.context.memories.length
          );
          debugLog(
            "After clear - memoryEntries:",
            newState.memoryEntries.length
          );

          return newState;
        });
      },
      resetToDefault: () =>
        set({
          context: {
            recentMessages: [],
            memories: [],
            childProfile: {},
          },
          conversationSummary: null,
          memoryEntries: [],
        }),
    }),
    {
      name: "flor-memory",
    }
  )
);

// Note: getMemoryByKeys expects normalized keys. Key normalization is handled in aiMemoryService.
