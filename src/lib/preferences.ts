import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Language } from "@/hooks/use-preferences";
import { detectBrowserLanguage } from "@/lib/browserLanguage";
import { debugLog } from "./debugLog";

interface PreferencesState {
  kidName: string;
  dateOfBirth: string | null; // ISO date string (YYYY-MM-DD)
  pronouns: "she" | "he" | "they" | null; // User's preferred pronouns (they for groups/classrooms, null when skipped)
  language: Language;
  favoriteTopics: string[];
  favoriteColor: string; // User's favorite color
  favoriteAnimal: string; // User's favorite animal
  interactionCount: number;
  lastInteractionTime: number;
  quietHoursEnabled: boolean;
  quietHoursStart: number; // 0-23 hour format
  quietHoursEnd: number; // 0-23 hour format
  // Parental Controls
  maxInteractionsPerDay: number | null;
  maxInteractionsPerHour: number | null;
  enableHealthReminders: boolean;
  healthReminderInterval: number; // minutes
  lastHealthReminder: number;
  lastMannersReminder: number;
  dailyInteractionCount: number;
  hourlyInteractionCount: number;
  lastHourlyReset: number;
  // Robot State Tracking
  robotState: {
    wasSleeping: boolean;
    justWokeUp: boolean;
    currentState: string;
    lastStateChange: number;
  };
  // AI Identity
  aiPronouns: "she" | "he" | "they";
  // Core Educational Features (Always Active)
  // These features are fundamental to the app's educational philosophy
  // and cannot be disabled by users

  // Intelligence Settings
  preferredComplexityLevel: number; // 0-1, user's preferred complexity

  // Privacy Settings
  skipNameRequirement: boolean; // Allow anonymous usage without name
  skipAgeRequirement: boolean; // Allow usage without age/date of birth

  // Audio Settings
  enableSoundEffects: boolean; // Enable/disable sound effects
  enableTTS: boolean; // Enable/disable text-to-speech
  preferredRealtimeVoice: string; // OpenAI Realtime voice for live calls
  florVoiceStyle: "robot" | "natural"; // Robot-girl effect chain on realtime voice, or the raw voice
  florVoicePitch: number; // Semitones added by the robot voice (0 to 8)
  florVoiceRobot: number; // Robot effect amount in percent (0 to 100)
  muteMicWhileAISpeaks: boolean; // Mute mic during AI speech to reduce echo (disables interrupt when on)

  // UI Settings
  showPresetButtons: boolean; // Show Animals, Science, Math, Stories preset buttons on main view

  // Parent PIN Protection
  settingsPinEnabled: boolean; // Require 4-digit PIN to open settings
  settingsPinHash: string | null; // SHA-256 hash of PIN, null when not set

  // Welcome Experience
  hasSeenFirstWelcome: boolean; // Track if user has seen first-time welcome 
  lastWelcomeBackShown: number | null; // Timestamp of last welcome back message

  // Grace Period for First Welcome
  gracePeriodStart: number | null; // Timestamp when grace period started (after first welcome)
  gracePeriodInteractions: number; // Number of interactions during grace period
  gracePeriodWarningShown: boolean; // Whether warning toast has been shown
}

interface PreferencesStore extends PreferencesState {
  setState: (
    updater:
      | Partial<PreferencesState>
      | ((state: PreferencesState) => PreferencesState)
  ) => void;
  isQuietTime: () => boolean;
  getTimeOfDay: () => "morning" | "afternoon" | "evening" | "night";
  getCalculatedAge: () => number | null;
  getTimeSinceLastInteraction: () => {
    duration: number;
    unit: "minutes" | "hours" | "days";
    text: string;
  };
  // Parental Control Methods
  incrementInteraction: () => void;
  resetDailyCount: () => void;
  resetHourlyCount: () => void;
  resetAllCounters: () => void;
  isDailyLimitReached: () => boolean;
  isHourlyLimitReached: () => boolean;
  shouldShowHealthReminder: () => boolean;
  updateHealthReminder: () => void;
  getRemainingInteractions: () => {
    daily: number | null;
    hourly: number | null;
  };
  // Limit checking methods
  isAnyLimitReached: () => boolean;
  isApproachingDailyLimit: () => boolean;
  isApproachingHourlyLimit: () => boolean;
  isApproachingAnyLimit: () => boolean;
  isInQuietHours: () => boolean;
  isApproachingQuietHours: () => boolean;
  getLimitStatus: () => {
    isQuietTime: boolean;
    isAnyLimitReached: boolean;
    isApproachingAnyLimit: boolean;
    isApproachingQuietHours: boolean;
    canInteract: boolean;
    remainingInteractions: {
      daily: number | null;
      hourly: number | null;
    };
  };
  // Robot State Methods
  updateRobotState: (newState: string) => void;
  getRobotStateForAI: () => {
    wasSleeping: boolean;
    justWokeUp: boolean;
    currentState: string;
    timeSinceLastStateChange: number;
  };
  // Privacy Methods
  isProfileCompletionRequired: () => boolean;
  getMissingProfileFields: () => string[];
  markFirstWelcomeAsSeen: () => void;
  triggerFirstWelcome: () => void;
  markWelcomeBackAsSeen: () => void;
  // Grace Period Methods
  startGracePeriod: () => void;
  incrementGracePeriodInteractions: () => void;
  isGracePeriodActive: () => boolean;
  shouldShowGracePeriodWarning: () => boolean;
  markGracePeriodWarningShown: () => void;
  endGracePeriod: () => void;
  detectAndSetLanguage: () => void;
  /** Reset all preferences to initial defaults. Used when clearing all local data. */
  resetToDefault: () => void;
}

const initialState: PreferencesState = {
  kidName: "",
  dateOfBirth: null,
  pronouns: null, // Default to no pronouns selected
  language: "en", // Default to English, will be detected on first use
  favoriteTopics: [],
  favoriteColor: "", // Empty by default - only set when user explicitly chooses
  favoriteAnimal: "", // Empty by default
  interactionCount: 0,
  lastInteractionTime: Date.now(),
  quietHoursEnabled: true, // Enable quiet hours by default
  quietHoursStart: 21, // 9 PM
  quietHoursEnd: 7, // 7 AM
  // Parental Controls
  maxInteractionsPerDay: 100, // Generous daily limit for active learning
  maxInteractionsPerHour: 20, // Generous hourly limit for focused sessions
  enableHealthReminders: true,
  healthReminderInterval: 30, // 30 minutes
  lastHealthReminder: 0,
  lastMannersReminder: 0,
  dailyInteractionCount: 0,
  hourlyInteractionCount: 0,
  lastHourlyReset: Date.now(),
  // Robot State Tracking
  robotState: {
    wasSleeping: false,
    justWokeUp: false,
    currentState: "idle",
    lastStateChange: Date.now(),
  },
  // AI Identity
  aiPronouns: "she" as const,

  // Intelligence Settings
  preferredComplexityLevel: 0.5, // Default medium complexity

  // Privacy Settings
  skipNameRequirement: false, // Default to requiring name
  skipAgeRequirement: false, // Default to requiring age

  // Audio Settings
  enableSoundEffects: true, // Default to enabling sound effects
  enableTTS: true, // Default to enabling text-to-speech
  preferredRealtimeVoice: "coral", // Warm, feminine default
  florVoiceStyle: "robot",
  florVoicePitch: 4,
  florVoiceRobot: 35,
  muteMicWhileAISpeaks: true, // Default on (eco mode): reduce echo, enable Listen/Stop to interrupt

  // UI Settings
  showPresetButtons: true, // Show preset buttons (Animals, Science, Math, Stories) by default

  // Parent PIN Protection
  settingsPinEnabled: false,
  settingsPinHash: null,

  // Welcome Experience
  hasSeenFirstWelcome: false, // Default to not having seen first-time welcome
  lastWelcomeBackShown: null, // No welcome back shown yet

  // Grace Period for First Welcome
  gracePeriodStart: null, // No grace period started yet
  gracePeriodInteractions: 0, // No interactions during grace period yet
  gracePeriodWarningShown: false, // Warning not shown yet
};

const usePreferences = create<PreferencesStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      setState: set,

      // Check if current time is within quiet hours
      isQuietTime: () => {
        const state = get();
        if (!state.quietHoursEnabled) return false;

        const now = new Date();
        const currentHour = now.getHours();
        const start = state.quietHoursStart;
        const end = state.quietHoursEnd;

        // Handle cases where quiet hours span midnight
        let isQuiet = false;
        if (start > end) {
          // e.g., 22:00 - 07:00
          isQuiet = currentHour >= start || currentHour < end;
        } else {
          // e.g., 07:00 - 22:00
          isQuiet = currentHour >= start && currentHour < end;
        }
        
        // Only log if we're in a debug environment or if it's unexpected
        // debugLog(`🕒 Quiet Time Check: Now=${currentHour}, Start=${start}, End=${end}, IsQuiet=${isQuiet}`);
        
        return isQuiet;
      },

      // Get time of day classification for contextual responses
      getTimeOfDay: () => {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 12) return "morning";
        if (hour >= 12 && hour < 17) return "afternoon";
        if (hour >= 17 && hour < 22) return "evening";
        return "night";
      },

      // Calculate time since last interaction
      getTimeSinceLastInteraction: () => {
        const state = get();
        const now = Date.now();
        const lastInteraction = state.lastInteractionTime;
        const diffMs = now - lastInteraction;

        // Convert to minutes
        const diffMinutes = Math.floor(diffMs / (1000 * 60));

        if (diffMinutes < 60) {
          return {
            duration: diffMinutes,
            unit: "minutes" as const,
            text: `${diffMinutes} minute${diffMinutes !== 1 ? "s" : ""}`,
          };
        }

        // Convert to hours
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

        if (diffHours < 24) {
          return {
            duration: diffHours,
            unit: "hours" as const,
            text: `${diffHours} hour${diffHours !== 1 ? "s" : ""}`,
          };
        }

        // Convert to days
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        return {
          duration: diffDays,
          unit: "days" as const,
          text: `${diffDays} day${diffDays !== 1 ? "s" : ""}`,
        };
      },

      // Parental Control Methods
      incrementInteraction: () => {
        const state = get();
        const now = Date.now();

        // Reset daily count if it's a new day
        const today = new Date().toDateString();
        const lastResetDay = new Date(state.lastHourlyReset).toDateString();
        if (today !== lastResetDay) {
          state.resetDailyCount();
        }

        // Reset hourly count if it's been an hour
        const hourDiff = now - state.lastHourlyReset;
        if (hourDiff >= 60 * 60 * 1000) {
          // 1 hour in milliseconds
          state.resetHourlyCount();
        }

        set((state) => ({
          ...state,
          dailyInteractionCount: state.dailyInteractionCount + 1,
          hourlyInteractionCount: state.hourlyInteractionCount + 1,
          lastInteractionTime: now,
        }));
      },

      resetDailyCount: () => {
        set((state) => ({
          ...state,
          dailyInteractionCount: 0,
        }));
      },

      resetHourlyCount: () => {
        set((state) => ({
          ...state,
          hourlyInteractionCount: 0,
          lastHourlyReset: Date.now(),
        }));
      },

      // Reset all interaction counters (for testing/debugging)
      resetAllCounters: () => {
        set((state) => ({
          ...state,
          dailyInteractionCount: 0,
          hourlyInteractionCount: 0,
          lastHourlyReset: Date.now(),
          interactionCount: 0,
        }));
      },

      isDailyLimitReached: () => {
        const state = get();
        return (
          state.maxInteractionsPerDay !== null &&
          state.maxInteractionsPerDay > 0 &&
          state.dailyInteractionCount >= state.maxInteractionsPerDay
        );
      },

      isHourlyLimitReached: () => {
        const state = get();
        return (
          state.maxInteractionsPerHour !== null &&
          state.maxInteractionsPerHour > 0 &&
          state.hourlyInteractionCount >= state.maxInteractionsPerHour
        );
      },

      shouldShowHealthReminder: () => {
        const state = get();
        if (!state.enableHealthReminders) return false;

        const now = Date.now();
        const timeSinceLastReminder = now - state.lastHealthReminder;
        const reminderIntervalMs = state.healthReminderInterval * 60 * 1000;

        return timeSinceLastReminder >= reminderIntervalMs;
      },

      updateHealthReminder: () => {
        set((state) => ({
          ...state,
          lastHealthReminder: Date.now(),
        }));
      },

      getRemainingInteractions: () => {
        const state = get();
        return {
          daily:
            state.maxInteractionsPerDay && state.maxInteractionsPerDay > 0
              ? Math.max(
                  0,
                  state.maxInteractionsPerDay - state.dailyInteractionCount
                )
              : null,
          hourly:
            state.maxInteractionsPerHour && state.maxInteractionsPerHour > 0
              ? Math.max(
                  0,
                  state.maxInteractionsPerHour - state.hourlyInteractionCount
                )
              : null,
        };
      },

      // Check if any limit is reached (daily or hourly)
      isAnyLimitReached: () => {
        const state = get();
        return state.isDailyLimitReached() || state.isHourlyLimitReached();
      },

      // Check if approaching daily limit (within 3 interactions)
      isApproachingDailyLimit: () => {
        const state = get();
        if (!state.maxInteractionsPerDay || state.maxInteractionsPerDay <= 0)
          return false;
        const remaining =
          state.maxInteractionsPerDay - state.dailyInteractionCount;
        return remaining <= 3 && remaining > 0;
      },

      // Check if approaching hourly limit (within 2 interactions)
      isApproachingHourlyLimit: () => {
        const state = get();
        if (!state.maxInteractionsPerHour || state.maxInteractionsPerHour <= 0)
          return false;
        const remaining =
          state.maxInteractionsPerHour - state.hourlyInteractionCount;
        return remaining <= 2 && remaining > 0;
      },

      // Check if approaching any limit
      isApproachingAnyLimit: () => {
        const state = get();
        return (
          state.isApproachingDailyLimit() || state.isApproachingHourlyLimit()
        );
      },

      // Check if in quiet hours
      isInQuietHours: () => {
        const state = get();
        if (!state.quietHoursEnabled) return false;

        const now = new Date();
        const currentHour = now.getHours();
        const startHour = state.quietHoursStart;
        const endHour = state.quietHoursEnd;

        // Handle overnight quiet hours (e.g., 21:00 to 07:00)
        if (startHour > endHour) {
          return currentHour >= startHour || currentHour < endHour;
        }
        // Handle same-day quiet hours (e.g., 13:00 to 15:00)
        return currentHour >= startHour && currentHour < endHour;
      },

      // Check if approaching quiet hours (within 30 minutes)
      isApproachingQuietHours: () => {
        const state = get();
        if (!state.quietHoursEnabled) return false;

        const now = new Date();
        const currentMinute = now.getMinutes();
        const currentHour = now.getHours();
        const startHour = state.quietHoursStart;

        // Check if we're within 30 minutes of quiet hours start
        const minutesUntilQuietHours =
          startHour * 60 - (currentHour * 60 + currentMinute);
        return minutesUntilQuietHours <= 30 && minutesUntilQuietHours > 0;
      },

      // Get limit status for UI display
      getLimitStatus: () => {
        const state = get();
        const isQuietTime = state.isQuietTime();
        const isAnyLimitReached = state.isAnyLimitReached();
        const isApproachingAnyLimit = state.isApproachingAnyLimit();
        const isApproachingQuietHours = state.isApproachingQuietHours();

        return {
          isQuietTime,
          isAnyLimitReached,
          isApproachingAnyLimit,
          isApproachingQuietHours,
          canInteract: !isQuietTime && !isAnyLimitReached,
          remainingInteractions: state.getRemainingInteractions(),
        };
      },

      // Robot State Methods
      updateRobotState: (newState: string) => {
        const state = get();
        const now = Date.now();
        const wasSleeping = state.robotState.currentState === "sleeping";
        const justWokeUp = wasSleeping && newState !== "sleeping";

        set({
          robotState: {
            wasSleeping,
            justWokeUp,
            currentState: newState,
            lastStateChange: now,
          },
        });
      },

      getRobotStateForAI: () => {
        const state = get();
        const now = Date.now();
        const timeSinceLastStateChange = Math.floor(
          (now - state.robotState.lastStateChange) / (1000 * 60)
        ); // in minutes

        return {
          wasSleeping: state.robotState.wasSleeping,
          justWokeUp: state.robotState.justWokeUp,
          currentState: state.robotState.currentState,
          timeSinceLastStateChange,
        };
      },

      getCalculatedAge: () => {
        const state = get();
        if (!state.dateOfBirth) return null;

        const birthDate = new Date(state.dateOfBirth);
        const today = new Date();

        // Check if the date is valid
        if (isNaN(birthDate.getTime())) return null;

        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();

        // Adjust age if birthday hasn't occurred this year
        if (
          monthDiff < 0 ||
          (monthDiff === 0 && today.getDate() < birthDate.getDate())
        ) {
          age--;
        }

        // Return null for invalid ages (negative)
        return age >= 0 ? age : null;
      },

      // Privacy Methods
      isProfileCompletionRequired: () => {
        const state = get();
        const isNameMissing = !state.kidName || state.kidName.trim() === "";
        const isDateOfBirthMissing = !state.dateOfBirth;

        // Check if profile completion is required based on user preferences
        const nameRequired = !state.skipNameRequirement && isNameMissing;
        const ageRequired = !state.skipAgeRequirement && isDateOfBirthMissing;

        return nameRequired || ageRequired;
      },

      getMissingProfileFields: () => {
        const state = get();
        const missingFields: string[] = [];

        if (
          !state.skipNameRequirement &&
          (!state.kidName || state.kidName.trim() === "")
        ) {
          missingFields.push("name");
        }

        if (!state.skipAgeRequirement && !state.dateOfBirth) {
          missingFields.push("dateOfBirth");
        }

        return missingFields;
      },

      // Mark first-time welcome as seen (called after showing the welcome)
      markFirstWelcomeAsSeen: () => {
        set({ hasSeenFirstWelcome: true });
      },

      // Mark that user should see first-time welcome (called from success page)
      triggerFirstWelcome: () => {
        set({ hasSeenFirstWelcome: false }); // Ensure they will see first-time welcome
      },

      // Mark welcome back as shown
      markWelcomeBackAsSeen: () => {
        set({ lastWelcomeBackShown: Date.now() });
      },

      // Grace Period Management
      startGracePeriod: () => {
        set({
          gracePeriodStart: Date.now(),
          gracePeriodInteractions: 0,
          gracePeriodWarningShown: false,
        });
      },

      incrementGracePeriodInteractions: () => {
        set((state) => ({
          gracePeriodInteractions: state.gracePeriodInteractions + 1,
        }));
      },

      isGracePeriodActive: () => {
        const state = get();
        if (!state.gracePeriodStart) return false;

        const now = Date.now();
        const gracePeriodDuration = 30 * 60 * 1000; // 30 minutes in milliseconds
        const maxInteractions = 10;

        // Check if grace period has expired by time or interactions
        const timeExpired = now - state.gracePeriodStart > gracePeriodDuration;
        const interactionsExceeded =
          state.gracePeriodInteractions >= maxInteractions;

        return !timeExpired && !interactionsExceeded;
      },

      shouldShowGracePeriodWarning: () => {
        const state = get();
        if (!state.gracePeriodStart || state.gracePeriodWarningShown)
          return false;

        const now = Date.now();
        const gracePeriodDuration = 30 * 60 * 1000; // 30 minutes
        const warningTime = 5 * 60 * 1000; // 5 minutes before end

        const timeRemaining =
          gracePeriodDuration - (now - state.gracePeriodStart);
        return timeRemaining <= warningTime && timeRemaining > 0;
      },

      markGracePeriodWarningShown: () => {
        set({ gracePeriodWarningShown: true });
      },

      endGracePeriod: () => {
        set({
          gracePeriodStart: null,
          gracePeriodInteractions: 0,
          gracePeriodWarningShown: false,
        });
      },

      detectAndSetLanguage: () => {
        const detected = detectBrowserLanguage();
        debugLog("Browser language detected:", detected);
        const currentLanguage = get().language;

        // Only set if it's different from current and not already set by user
        if (detected !== currentLanguage && currentLanguage === "en") {
          debugLog("Setting language to detected:", detected);
          set({ language: detected });
        }
      },

      resetToDefault: () => set(initialState),
    }),
    {
      name: "preferences",
      partialize: (state) =>
        Object.fromEntries(
          Object.entries(state).filter(
            ([, v]) => typeof v !== "function"
          )
        ) as Partial<PreferencesState>,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PreferencesState>;
        const pick = <K extends keyof PreferencesState>(
          key: K,
          defaultValue: PreferencesState[K]
        ): PreferencesState[K] =>
          p[key] !== undefined ? (p[key] as PreferencesState[K]) : defaultValue;
        const pickNull = <K extends keyof PreferencesState>(
          key: K
        ): PreferencesState[K] =>
          p[key] !== undefined ? (p[key] as PreferencesState[K]) : current[key];
        return {
          ...current,
          ...p,
          // Echo reduction - migrate undefined to true for existing users
          muteMicWhileAISpeaks: pick("muteMicWhileAISpeaks", true),
          florVoiceStyle: pick("florVoiceStyle", "robot"),
          florVoicePitch: pick("florVoicePitch", 4),
          florVoiceRobot: pick("florVoiceRobot", 35),
          // User-changeable settings - explicit merge for migration safety
          enableSoundEffects: pick("enableSoundEffects", true),
          showPresetButtons: pick("showPresetButtons", true),
          settingsPinEnabled: pick("settingsPinEnabled", false),
          settingsPinHash: p.settingsPinHash !== undefined ? p.settingsPinHash : null,
          quietHoursEnabled: pick("quietHoursEnabled", true),
          quietHoursStart: pick("quietHoursStart", 21),
          quietHoursEnd: pick("quietHoursEnd", 7),
          maxInteractionsPerDay: pickNull("maxInteractionsPerDay"),
          maxInteractionsPerHour: pickNull("maxInteractionsPerHour"),
          enableHealthReminders: pick("enableHealthReminders", true),
          healthReminderInterval: pick("healthReminderInterval", 30),
          preferredComplexityLevel: pick("preferredComplexityLevel", 0.5),
          aiPronouns: pick("aiPronouns", "she"),
        };
      },
    }
  )
);

export { usePreferences, type PreferencesState, type PreferencesStore };
