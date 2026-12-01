import confetti from "canvas-confetti";

export interface ConfettiOptions {
  particleCount?: number;
  spread?: number;
  origin?: { x: number; y: number };
  colors?: string[];
  shapes?: ("circle" | "square")[];
  scalar?: number;
  gravity?: number;
  drift?: number;
  ticks?: number;
}

export type ConfettiType =
  | "celebration" // General celebration
  | "achievement" // Learning achievement
  | "correct_answer" // Correct answer
  | "great_question" // Asking great questions
  | "concept_grasped" // Understanding a new concept
  | "persistence" // Persisting through difficulty
  | "creativity" // Creative thinking
  | "connection" // Making connections between topics
  | "completion" // Completing a topic/activity
  | "breakthrough"; // Major learning breakthrough

class ConfettiService {
  private isEnabled: boolean = true;
  private lastConfettiTime: number = 0;
  private readonly DEBOUNCE_TIME = 2000; // 2 seconds between confetti bursts

  constructor() {
    // Load confetti preference from localStorage
    const saved = localStorage.getItem("confetti-enabled");
    this.isEnabled = saved !== null ? JSON.parse(saved) : true;
  }

  /**
   * Enable or disable confetti effects
   */
  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
    localStorage.setItem("confetti-enabled", JSON.stringify(enabled));
  }

  /**
   * Check if confetti is enabled
   */
  isConfettiEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * Check if enough time has passed since last confetti
   */
  private canTriggerConfetti(): boolean {
    const now = Date.now();
    if (now - this.lastConfettiTime < this.DEBOUNCE_TIME) {
      return false;
    }
    this.lastConfettiTime = now;
    return true;
  }

  /**
   * Get confetti configuration for different celebration types
   */
  private getConfettiConfig(type: ConfettiType): ConfettiOptions {
    const baseConfig: ConfettiOptions = {
      particleCount: 100,
      spread: 70,
      origin: { x: 0.5, y: 0.6 },
      scalar: 1,
      gravity: 0.8,
      drift: 0,
      ticks: 200,
    };

    switch (type) {
      case "celebration":
        return {
          ...baseConfig,
          colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4", "#feca57"],
          shapes: ["circle", "square"],
        };

      case "achievement":
        return {
          ...baseConfig,
          particleCount: 150,
          colors: ["#ffd700", "#ffed4e", "#f39c12", "#e67e22"],
          shapes: ["circle"],
          scalar: 1.2,
        };

      case "correct_answer":
        return {
          ...baseConfig,
          particleCount: 80,
          colors: ["#2ecc71", "#27ae60", "#16a085"],
          shapes: ["circle"],
          spread: 60,
        };

      case "great_question":
        return {
          ...baseConfig,
          particleCount: 120,
          colors: ["#9b59b6", "#8e44ad", "#e74c3c"],
          shapes: ["circle", "square"],
          spread: 80,
        };

      case "concept_grasped":
        return {
          ...baseConfig,
          particleCount: 200,
          colors: ["#3498db", "#2980b9", "#1abc9c", "#16a085"],
          shapes: ["circle"],
          scalar: 1.1,
          spread: 90,
        };

      case "persistence":
        return {
          ...baseConfig,
          particleCount: 100,
          colors: ["#e67e22", "#d35400", "#f39c12"],
          shapes: ["circle"],
          spread: 50,
        };

      case "creativity":
        return {
          ...baseConfig,
          particleCount: 180,
          colors: ["#e91e63", "#9c27b0", "#673ab7", "#3f51b5"],
          shapes: ["circle", "square"],
          spread: 100,
        };

      case "connection":
        return {
          ...baseConfig,
          particleCount: 160,
          colors: ["#00bcd4", "#009688", "#4caf50", "#8bc34a"],
          shapes: ["circle"],
          spread: 75,
        };

      case "completion":
        return {
          ...baseConfig,
          particleCount: 250,
          colors: ["#ff9800", "#ff5722", "#f44336", "#e91e63"],
          shapes: ["circle", "square"],
          scalar: 1.3,
          spread: 120,
        };

      case "breakthrough":
        return {
          ...baseConfig,
          particleCount: 300,
          colors: [
            "#ff6b6b",
            "#4ecdc4",
            "#45b7d1",
            "#96ceb4",
            "#feca57",
            "#ff9ff3",
            "#54a0ff",
          ],
          shapes: ["circle", "square"],
          scalar: 1.5,
          spread: 150,
          gravity: 0.6,
        };

      default:
        return baseConfig;
    }
  }

  /**
   * Trigger confetti effect
   */
  async triggerConfetti(type: ConfettiType = "celebration"): Promise<void> {
    if (!this.isEnabled || !this.canTriggerConfetti()) {
      return;
    }

    const config = this.getConfettiConfig(type);

    try {
      // Main confetti burst
      await confetti(config);

      // Add some variety with additional bursts for certain types
      if (type === "breakthrough" || type === "completion") {
        setTimeout(() => {
          confetti({
            ...config,
            origin: { x: 0.2, y: 0.6 },
            particleCount: Math.floor(config.particleCount! * 0.6),
          });
        }, 200);

        setTimeout(() => {
          confetti({
            ...config,
            origin: { x: 0.8, y: 0.6 },
            particleCount: Math.floor(config.particleCount! * 0.6),
          });
        }, 400);
      }
    } catch (error) {
      console.warn("Confetti effect failed:", error);
    }
  }

  /**
   * Trigger confetti from a specific position (e.g., from a button)
   */
  async triggerConfettiFromElement(
    element: HTMLElement,
    type: ConfettiType = "celebration"
  ): Promise<void> {
    if (!this.isEnabled || !this.canTriggerConfetti()) {
      return;
    }

    const rect = element.getBoundingClientRect();
    const origin = {
      x: (rect.left + rect.width / 2) / window.innerWidth,
      y: (rect.top + rect.height / 2) / window.innerHeight,
    };

    const config = this.getConfettiConfig(type);
    await confetti({ ...config, origin });
  }

  /**
   * Trigger a burst of confetti from multiple points
   */
  async triggerMultiPointConfetti(
    type: ConfettiType = "celebration"
  ): Promise<void> {
    if (!this.isEnabled || !this.canTriggerConfetti()) {
      return;
    }

    const config = this.getConfettiConfig(type);
    const points = [
      { x: 0.2, y: 0.6 },
      { x: 0.5, y: 0.6 },
      { x: 0.8, y: 0.6 },
    ];

    for (let i = 0; i < points.length; i++) {
      setTimeout(() => {
        confetti({
          ...config,
          origin: points[i],
          particleCount: Math.floor(config.particleCount! * 0.4),
        });
      }, i * 100);
    }
  }

  /**
   * Create a confetti cannon effect
   */
  async triggerConfettiCannon(
    type: ConfettiType = "celebration"
  ): Promise<void> {
    if (!this.isEnabled || !this.canTriggerConfetti()) {
      return;
    }

    const config = this.getConfettiConfig(type);

    // Create a cannon effect with multiple bursts from the top
    const count = 200;
    const defaults = {
      origin: { y: 0.1 }, // Changed from 0.7 to 0.1 to make it come from top
      ...config,
    };

    function fire(particleRatio: number, opts: any) {
      confetti({
        ...defaults,
        ...opts,
        particleCount: Math.floor(count * particleRatio),
      });
    }

    fire(0.25, {
      spread: 26,
      startVelocity: 55,
    });

    fire(0.2, {
      spread: 60,
    });

    fire(0.35, {
      spread: 100,
      decay: 0.91,
      scalar: 0.8,
    });

    fire(0.1, {
      spread: 120,
      startVelocity: 25,
      decay: 0.92,
      scalar: 1.2,
    });

    fire(0.1, {
      spread: 120,
      startVelocity: 45,
    });
  }
}

// Export singleton instance
export const confettiService = new ConfettiService();
export default confettiService;
