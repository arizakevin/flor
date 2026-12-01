// Welcome service for first-time user experience

export type RobotExpression = "happy" | "normal" | "thinking";

export interface WelcomeMessage {
  text: string;
  expression: RobotExpression;
  duration?: number; // Optional duration in ms for expression
}

/**
 * Service to handle first-time welcome experience for new subscribers
 */
class WelcomeService {
  /**
   * Get a random welcome message from the pool for first-time users
   */
  static getWelcomeMessage(
    t: (key: string, options?: any) => string,
    kidName?: string
  ): WelcomeMessage {
    // Create personalized welcome message - conditionally include name
    let nameText = "";
    if (kidName && kidName.trim() !== "") {
      nameText = ` ${kidName}`;
    }

    // Get random message from the pool
    const messagePool = [
      "firstTimeMessage1",
      "firstTimeMessage2",
      "firstTimeMessage3",
      "firstTimeMessage4",
      "firstTimeMessage5",
    ];

    const randomIndex = Math.floor(Math.random() * messagePool.length);
    const selectedMessageKey = messagePool[randomIndex];

    const welcomeText = t(`welcomeMessage.${selectedMessageKey}`, {
      name: nameText,
    });

    // Vary expressions for more dynamic feel
    const expressions: RobotExpression[] = ["happy", "happy", "normal"]; // Bias toward happy
    const randomExpression =
      expressions[Math.floor(Math.random() * expressions.length)];

    return {
      text: welcomeText,
      expression: randomExpression,
      duration: 3000, // Show expression for 3 seconds
    };
  }

  /**
   * Get a random welcome back message for returning users
   */
  static getWelcomeBackMessage(
    t: (key: string, options?: any) => string,
    kidName?: string
  ): WelcomeMessage {
    // Create personalized welcome back message - conditionally include name
    let nameText = "";
    if (kidName && kidName.trim() !== "") {
      nameText = ` ${kidName}`;
    }

    // Get random welcome back message from the pool
    const welcomeBackPool = [
      "welcomeBackMessage1",
      "welcomeBackMessage2",
      "welcomeBackMessage3",
      "welcomeBackMessage4",
      "welcomeBackMessage5",
    ];

    const randomIndex = Math.floor(Math.random() * welcomeBackPool.length);
    const selectedMessageKey = welcomeBackPool[randomIndex];

    const welcomeBackText = t(`welcomeMessage.${selectedMessageKey}`, {
      name: nameText,
    });

    // Vary expressions for returning users too
    const expressions: RobotExpression[] = ["happy", "happy", "normal"]; // Bias toward happy
    const randomExpression =
      expressions[Math.floor(Math.random() * expressions.length)];

    return {
      text: welcomeBackText,
      expression: randomExpression,
      duration: 2500, // Slightly shorter than first-time welcome
    };
  }

  // Note: Auth/subscription checking logic removed - now handled in Home.tsx
  // Since we're on a protected route, we know user is authenticated and subscribed
}

export { WelcomeService };
