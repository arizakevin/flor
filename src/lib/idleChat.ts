import { usePreferences } from "./preferences";
import { idleChat } from "./ai/chat";
import { isEngineReady } from "./ai/config";
import i18next from "i18next";

const IDLE_CHECK_INTERVAL = 60000; // Check every minute
const IDLE_CHAT_THRESHOLD = 300000; // Start random chat after 5 minutes
const PRESENCE_CHECK_THRESHOLD = 900000; // Ask for presence after 15 minutes

export class IdleChatService {
  private static instance: IdleChatService;
  private intervalId: NodeJS.Timeout | null = null;
  private onChat: ((text: string) => void) | null = null;

  private constructor() {}

  static getInstance(): IdleChatService {
    if (!IdleChatService.instance) {
      IdleChatService.instance = new IdleChatService();
    }
    return IdleChatService.instance;
  }

  async generateIdleChat(
    type: "random_chat" | "presence_check"
  ): Promise<string> {
    const preferences = usePreferences.getState();
    const { favoriteTopics, language } = preferences;
    const kidName = preferences.skipNameRequirement
      ? null
      : preferences.kidName;
    const kidAge = preferences.skipAgeRequirement
      ? null
      : preferences.getCalculatedAge();

    try {
      return await idleChat({
        type,
        kidName,
        kidAge,
        favoriteTopics,
        language,
      });
    } catch (error) {
      console.error("Error generating idle chat:", error);
      // Use translations for fallback messages with current language
      return type === "presence_check"
        ? i18next.t("robot.presenceCheck", { lng: language })
        : i18next.t("robot.idleChat", { lng: language });
    }
  }

  private async checkIdleState() {
    // Nothing to say until a parent has chosen an engine
    if (!isEngineReady()) return;
    const preferences = usePreferences.getState();
    const timeSinceLastInteraction =
      Date.now() - preferences.lastInteractionTime;

    if (timeSinceLastInteraction >= PRESENCE_CHECK_THRESHOLD) {
      const message = await this.generateIdleChat("presence_check");
      this.onChat?.(message);
    } else if (timeSinceLastInteraction >= IDLE_CHAT_THRESHOLD) {
      const message = await this.generateIdleChat("random_chat");
      this.onChat?.(message);
    }
  }

  start(onChat: (text: string) => void) {
    this.onChat = onChat;
    if (!this.intervalId) {
      this.intervalId = setInterval(
        () => this.checkIdleState(),
        IDLE_CHECK_INTERVAL
      );
    }
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.onChat = null;
  }
}
