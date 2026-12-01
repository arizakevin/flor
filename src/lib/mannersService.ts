// Manners service for tracking and detecting manners reminders

export interface MannersReminder {
  type:
    | "please"
    | "thank_you"
    | "excuse_me"
    | "sorry"
    | "greeting"
    | "polite_request";
  lastReminded: number;
  frequency: number; // minutes between reminders
}

export interface MannersSettings {
  enabled: boolean;
  frequency: number; // minutes between any manners reminder
  lastMannersReminder: number;
  lastHealthReminder: number;
  specificReminders: {
    please: MannersReminder;
    thank_you: MannersReminder;
    excuse_me: MannersReminder;
    sorry: MannersReminder;
    greeting: MannersReminder;
    polite_request: MannersReminder;
  };
}

class MannersService {
  private static instance: MannersService;
  private settings: MannersSettings;

  constructor() {
    this.settings = this.loadSettings();
  }

  static getInstance(): MannersService {
    if (!MannersService.instance) {
      MannersService.instance = new MannersService();
    }
    return MannersService.instance;
  }

  private loadSettings(): MannersSettings {
    const saved = localStorage.getItem("manners-settings");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (error) {
        console.warn("Failed to parse manners settings:", error);
      }
    }

    // Default settings
    return {
      enabled: true,
      frequency: 15, // 15 minutes between any manners reminder
      lastMannersReminder: 0,
      lastHealthReminder: 0,
      specificReminders: {
        please: { type: "please", lastReminded: 0, frequency: 20 },
        thank_you: { type: "thank_you", lastReminded: 0, frequency: 25 },
        excuse_me: { type: "excuse_me", lastReminded: 0, frequency: 30 },
        sorry: { type: "sorry", lastReminded: 0, frequency: 35 },
        greeting: { type: "greeting", lastReminded: 0, frequency: 10 },
        polite_request: {
          type: "polite_request",
          lastReminded: 0,
          frequency: 15,
        },
      },
    };
  }

  private saveSettings(): void {
    localStorage.setItem("manners-settings", JSON.stringify(this.settings));
  }

  /**
   * Check if it's appropriate to give a manners reminder
   */
  shouldRemindManners(): boolean {
    if (!this.settings.enabled) return false;

    const now = Date.now();
    const timeSinceLastManners = now - this.settings.lastMannersReminder;
    const minutesSinceLastManners = timeSinceLastManners / (1000 * 60);

    return minutesSinceLastManners >= this.settings.frequency;
  }

  /**
   * Check if it's appropriate to give a specific manners reminder
   */
  shouldRemindSpecificManners(
    type: keyof MannersSettings["specificReminders"]
  ): boolean {
    if (!this.settings.enabled) return false;

    const now = Date.now();
    const reminder = this.settings.specificReminders[type];
    const timeSinceLastReminder = now - reminder.lastReminded;
    const minutesSinceLastReminder = timeSinceLastReminder / (1000 * 60);

    return minutesSinceLastReminder >= reminder.frequency;
  }

  /**
   * Check if it's appropriate to give a health reminder
   */
  shouldRemindHealth(): boolean {
    if (!this.settings.enabled) return false;

    const now = Date.now();
    const timeSinceLastHealth = now - this.settings.lastHealthReminder;
    const minutesSinceLastHealth = timeSinceLastHealth / (1000 * 60);

    // Health reminders every 30 minutes
    return minutesSinceLastHealth >= 30;
  }

  /**
   * Record that a manners reminder was given
   */
  recordMannersReminder(
    type?: keyof MannersSettings["specificReminders"]
  ): void {
    const now = Date.now();
    this.settings.lastMannersReminder = now;

    if (type) {
      this.settings.specificReminders[type].lastReminded = now;
    }

    this.saveSettings();
  }

  /**
   * Record that a health reminder was given
   */
  recordHealthReminder(): void {
    this.settings.lastHealthReminder = Date.now();
    this.saveSettings();
  }

  /**
   * Get settings
   */
  getSettings(): MannersSettings {
    return { ...this.settings };
  }

  /**
   * Update settings
   */
  updateSettings(updates: Partial<MannersSettings>): void {
    this.settings = { ...this.settings, ...updates };
    this.saveSettings();
  }

  /**
   * Enable/disable manners reminders
   */
  setEnabled(enabled: boolean): void {
    this.settings.enabled = enabled;
    this.saveSettings();
  }

  /**
   * Set frequency for manners reminders
   */
  setFrequency(frequency: number): void {
    this.settings.frequency = frequency;
    this.saveSettings();
  }

  /**
   * Get time since last manners reminder
   */
  getTimeSinceLastMannersReminder(): { minutes: number; text: string } {
    const now = Date.now();
    const timeSince = now - this.settings.lastMannersReminder;
    const minutes = Math.floor(timeSince / (1000 * 60));

    if (minutes < 1) return { minutes: 0, text: "just now" };
    if (minutes === 1) return { minutes: 1, text: "1 minute ago" };
    if (minutes < 60) return { minutes, text: `${minutes} minutes ago` };

    const hours = Math.floor(minutes / 60);
    if (hours === 1) return { minutes, text: "1 hour ago" };
    return { minutes, text: `${hours} hours ago` };
  }

  /**
   * Get time since last health reminder
   */
  getTimeSinceLastHealthReminder(): { minutes: number; text: string } {
    const now = Date.now();
    const timeSince = now - this.settings.lastHealthReminder;
    const minutes = Math.floor(timeSince / (1000 * 60));

    if (minutes < 1) return { minutes: 0, text: "just now" };
    if (minutes === 1) return { minutes: 1, text: "1 minute ago" };
    if (minutes < 60) return { minutes, text: `${minutes} minutes ago` };

    const hours = Math.floor(minutes / 60);
    if (hours === 1) return { minutes, text: "1 hour ago" };
    return { minutes, text: `${hours} hours ago` };
  }

  /**
   * Detect if user's message lacks manners
   */
  detectMissingManners(
    message: string
  ): keyof MannersSettings["specificReminders"] | null {
    const lowerMessage = message.toLowerCase().trim();

    // Check for greetings
    if (!this.hasGreeting(lowerMessage)) {
      return "greeting";
    }

    // Check for please in requests
    if (this.isRequest(lowerMessage) && !this.hasPlease(lowerMessage)) {
      return "please";
    }

    // Check for thank you after receiving help
    if (
      this.isGratitudeContext(lowerMessage) &&
      !this.hasThankYou(lowerMessage)
    ) {
      return "thank_you";
    }

    // Check for excuse me when interrupting
    if (this.isInterruption(lowerMessage) && !this.hasExcuseMe(lowerMessage)) {
      return "excuse_me";
    }

    // Check for sorry when making mistakes
    if (this.isMistakeContext(lowerMessage) && !this.hasSorry(lowerMessage)) {
      return "sorry";
    }

    return null;
  }

  private hasGreeting(message: string): boolean {
    const greetings = [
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
    return greetings.some((greeting) => message.includes(greeting));
  }

  private isRequest(message: string): boolean {
    const requestWords = [
      "puedes",
      "can you",
      "could you",
      "would you",
      "puedo",
      "can i",
      "quiero",
      "i want",
      "necesito",
      "i need",
      "ayúdame",
      "help me",
      "dime",
      "tell me",
      "muéstrame",
      "show me",
      "enséñame",
      "teach me",
    ];
    return requestWords.some((word) => message.includes(word));
  }

  private hasPlease(message: string): boolean {
    const pleaseWords = ["por favor", "please", "porfa"];
    return pleaseWords.some((word) => message.includes(word));
  }

  private isGratitudeContext(message: string): boolean {
    const gratitudeContexts = [
      "gracias",
      "thanks",
      "thank you",
      "muchas gracias",
      "thank you very much",
      "te ayudo",
      "helped me",
      "me ayudaste",
      "you helped me",
    ];
    return gratitudeContexts.some((context) => message.includes(context));
  }

  private hasThankYou(message: string): boolean {
    const thankWords = ["gracias", "thanks", "thank you", "muchas gracias"];
    return thankWords.some((word) => message.includes(word));
  }

  private isInterruption(message: string): boolean {
    const interruptionWords = [
      "perdón",
      "sorry",
      "disculpa",
      "excuse me",
      "perdona",
      "pardon me",
    ];
    return interruptionWords.some((word) => message.includes(word));
  }

  private hasExcuseMe(message: string): boolean {
    const excuseWords = ["disculpa", "excuse me", "perdón", "pardon me"];
    return excuseWords.some((word) => message.includes(word));
  }

  private isMistakeContext(message: string): boolean {
    const mistakeContexts = [
      "me equivoqué",
      "i made a mistake",
      "estaba mal",
      "i was wrong",
      "no era así",
      "that wasn't right",
      "me confundí",
      "i was confused",
    ];
    return mistakeContexts.some((context) => message.includes(context));
  }

  private hasSorry(message: string): boolean {
    const sorryWords = ["lo siento", "sorry", "disculpa", "excuse me"];
    return sorryWords.some((word) => message.includes(word));
  }
}

export const mannersService = MannersService.getInstance();
export default mannersService;
