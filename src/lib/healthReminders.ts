import { usePreferences } from "./preferences";

export interface HealthReminder {
  id: string;
  type:
    | "water"
    | "food"
    | "exercise"
    | "screen_break"
    | "outdoor"
    | "playground";
  messageKey: string; // Translation key instead of hardcoded message
  emoji: string;
  priority: "low" | "medium" | "high";
  kidAge?: number; // For age-appropriate messages
}

export class HealthReminderService {
  private static instance: HealthReminderService;
  private reminderInterval: NodeJS.Timeout | null = null;

  static getInstance(): HealthReminderService {
    if (!HealthReminderService.instance) {
      HealthReminderService.instance = new HealthReminderService();
    }
    return HealthReminderService.instance;
  }

  startReminderService(): void {
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
    }

    // Check for reminders every minute
    this.reminderInterval = setInterval(() => {
      this.checkAndShowReminder();
    }, 60000); // 1 minute
  }

  stopReminderService(): void {
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
      this.reminderInterval = null;
    }
  }

  private checkAndShowReminder(): void {
    const preferences = usePreferences.getState();

    if (!preferences.enableHealthReminders) {
      return;
    }

    if (!preferences.shouldShowHealthReminder()) {
      return;
    }

    const reminder = this.generateHealthReminder();
    if (reminder) {
      this.showReminder(reminder);
      preferences.updateHealthReminder();
    }
  }

  private generateHealthReminder(): HealthReminder | null {
    const preferences = usePreferences.getState();
    const timeOfDay = preferences.getTimeOfDay();
    // Use average age for anonymous users, or calculated age for registered users
    const kidAge = preferences.skipAgeRequirement
      ? 8
      : preferences.getCalculatedAge() || 8;
    const currentHour = new Date().getHours();

    // Generate different reminders based on time of day and age
    const reminders = this.getRemindersForTime(timeOfDay, currentHour, kidAge);

    if (reminders.length === 0) {
      return null;
    }

    // Return a random reminder from the appropriate list
    const randomIndex = Math.floor(Math.random() * reminders.length);
    return reminders[randomIndex];
  }

  private getRemindersForTime(
    timeOfDay: "morning" | "afternoon" | "evening" | "night",
    currentHour: number,
    kidAge: number
  ): HealthReminder[] {
    const reminders: HealthReminder[] = [];

    // Water reminders (always appropriate)
    reminders.push({
      id: "water-1",
      type: "water",
      messageKey: "toast.healthMessages.water",
      emoji: "💧",
      priority: "medium",
    });

    // Age-appropriate food reminders
    if (timeOfDay === "morning" && currentHour >= 7 && currentHour <= 10) {
      reminders.push({
        id: "breakfast-1",
        type: "food",
        messageKey:
          kidAge <= 6
            ? "toast.healthMessages.breakfast"
            : "toast.healthMessages.breakfastOlder",
        emoji: "🥞",
        priority: "high",
        kidAge,
      });
    }

    if (timeOfDay === "afternoon" && currentHour >= 12 && currentHour <= 14) {
      reminders.push({
        id: "lunch-1",
        type: "food",
        messageKey:
          kidAge <= 6
            ? "toast.healthMessages.lunch"
            : "toast.healthMessages.lunchOlder",
        emoji: "🥪",
        priority: "high",
        kidAge,
      });
    }

    if (timeOfDay === "evening" && currentHour >= 17 && currentHour <= 19) {
      reminders.push({
        id: "dinner-1",
        type: "food",
        messageKey:
          kidAge <= 6
            ? "toast.healthMessages.dinner"
            : "toast.healthMessages.dinnerOlder",
        emoji: "🍽️",
        priority: "medium",
        kidAge,
      });
    }

    // Exercise reminders
    if (timeOfDay === "afternoon" || timeOfDay === "evening") {
      reminders.push({
        id: "exercise-1",
        type: "exercise",
        messageKey:
          kidAge <= 6
            ? "toast.healthMessages.exercise"
            : "toast.healthMessages.exerciseOlder",
        emoji: "🏃‍♀️",
        priority: "medium",
        kidAge,
      });
    }

    // Screen break reminders
    reminders.push({
      id: "screen-break-1",
      type: "screen_break",
      messageKey:
        kidAge <= 6
          ? "toast.healthMessages.screenBreak"
          : "toast.healthMessages.screenBreakOlder",
      emoji: "👀",
      priority: "high",
      kidAge,
    });

    // Outdoor activity reminders
    if (timeOfDay === "morning" || timeOfDay === "afternoon") {
      reminders.push({
        id: "outdoor-1",
        type: "outdoor",
        messageKey:
          kidAge <= 6
            ? "toast.healthMessages.outdoor"
            : "toast.healthMessages.outdoorOlder",
        emoji: "🌞",
        priority: "medium",
        kidAge,
      });
    }

    // Playground suggestions
    if (timeOfDay === "afternoon" && kidAge <= 10) {
      reminders.push({
        id: "playground-1",
        type: "playground",
        messageKey: "toast.healthMessages.playground",
        emoji: "🎪",
        priority: "low",
        kidAge,
      });
    }

    return reminders;
  }

  private showReminder(reminder: HealthReminder): void {
    // Create a toast notification
    const event = new CustomEvent("health-reminder", {
      detail: reminder,
    });
    window.dispatchEvent(event);
  }

  // Method to manually trigger a health reminder
  triggerHealthReminder(): HealthReminder | null {
    const preferences = usePreferences.getState();

    if (!preferences.enableHealthReminders) {
      return null;
    }

    const reminder = this.generateHealthReminder();
    if (reminder) {
      this.showReminder(reminder);
      preferences.updateHealthReminder();
    }
    return reminder;
  }
}

// Export singleton instance
export const healthReminderService = HealthReminderService.getInstance();
