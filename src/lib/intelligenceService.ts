// Intelligence assessment and adaptive difficulty service

export interface IntelligenceLevel {
  level: "beginner" | "intermediate" | "advanced" | "expert";
  score: number; // 0-100
  confidence: number; // 0-1, how confident we are in this assessment
  lastUpdated: number;
  totalInteractions: number;
  successfulComplexInteractions: number;
  strugglingIndicators: number;
}

export interface IntelligenceIndicators {
  vocabulary: number; // 0-1, based on word complexity used
  reasoning: number; // 0-1, based on logical thinking demonstrated
  curiosity: number; // 0-1, based on question depth and follow-ups
  comprehension: number; // 0-1, based on understanding of explanations
  creativity: number; // 0-1, based on original ideas and connections
  persistence: number; // 0-1, based on willingness to tackle difficult topics
}

export interface DifficultyAdjustment {
  currentLevel: IntelligenceLevel["level"];
  suggestedComplexity: number; // 0-1, how complex the next response should be
  reasoning: string; // Why this adjustment was made
  confidence: number; // 0-1, confidence in this adjustment
}

class IntelligenceService {
  private intelligenceLevel: IntelligenceLevel = {
    level: "beginner",
    score: 30, // Start with beginner level
    confidence: 0.3,
    lastUpdated: Date.now(),
    totalInteractions: 0,
    successfulComplexInteractions: 0,
    strugglingIndicators: 0,
  };

  private readonly MIN_INTERACTIONS_FOR_ASSESSMENT = 5;
  private readonly CONFIDENCE_THRESHOLD = 0.7;
  private readonly SCORE_THRESHOLDS = {
    beginner: 0,
    intermediate: 40,
    advanced: 70,
    expert: 90,
  };

  constructor() {
    this.loadIntelligenceLevel();
  }

  private loadIntelligenceLevel(): void {
    const saved = localStorage.getItem("intelligence-level");
    if (saved) {
      try {
        this.intelligenceLevel = {
          ...this.intelligenceLevel,
          ...JSON.parse(saved),
        };
      } catch (error) {
        console.warn("Failed to parse intelligence level:", error);
      }
    }
  }

  private saveIntelligenceLevel(): void {
    localStorage.setItem(
      "intelligence-level",
      JSON.stringify(this.intelligenceLevel)
    );
  }

  /**
   * Analyze user message for intelligence indicators
   */
  analyzeUserMessage(message: string): IntelligenceIndicators {
    const indicators: IntelligenceIndicators = {
      vocabulary: this.assessVocabulary(message),
      reasoning: this.assessReasoning(message),
      curiosity: this.assessCuriosity(message),
      comprehension: this.assessComprehension(message),
      creativity: this.assessCreativity(message),
      persistence: this.assessPersistence(message),
    };

    return indicators;
  }

  private assessVocabulary(message: string): number {
    const words = message.toLowerCase().split(/\s+/);
    const complexWords = words.filter(
      (word) =>
        word.length > 6 ||
        /[^a-z]/.test(word) || // Contains special characters or numbers
        this.isComplexWord(word)
    );

    return Math.min(1, complexWords.length / Math.max(1, words.length));
  }

  private isComplexWord(word: string): boolean {
    const complexWordPatterns = [
      /tion$/,
      /sion$/,
      /ment$/,
      /ness$/,
      /ity$/,
      /able$/,
      /ible$/,
      /ph/,
      /ch/,
      /th/,
      /qu/,
      /x/,
      /z/,
      /j/,
      /k/,
      /v/,
      /w/,
      /y/,
    ];

    return complexWordPatterns.some((pattern) => pattern.test(word));
  }

  private assessReasoning(message: string): number {
    const reasoningIndicators = [
      /\b(porque|because|why|how|what if|imagine|suppose)\b/i,
      /\b(if|then|therefore|so|thus|hence)\b/i,
      /\b(compare|contrast|difference|similar|same)\b/i,
      /\b(analyze|examine|investigate|explore)\b/i,
      /\b(problem|solution|solve|figure out)\b/i,
    ];

    const matches = reasoningIndicators.filter((pattern) =>
      pattern.test(message)
    );
    return Math.min(1, matches.length / reasoningIndicators.length);
  }

  private assessCuriosity(message: string): number {
    const curiosityIndicators = [
      /\?/g, // Question marks
      /\b(what|why|how|when|where|who)\b/i,
      /\b(tell me|explain|show me|teach me)\b/i,
      /\b(more|again|another|different)\b/i,
      /\b(interesting|fascinating|amazing|wow)\b/i,
    ];

    const matches = curiosityIndicators.reduce((count, pattern) => {
      return count + (message.match(pattern) || []).length;
    }, 0);

    return Math.min(1, matches / 5); // Normalize by expected max
  }

  private assessComprehension(message: string): number {
    const comprehensionIndicators = [
      /\b(understand|got it|makes sense|I see)\b/i,
      /\b(so you mean|in other words|that means)\b/i,
      /\b(like|similar to|just like|reminds me of)\b/i,
      /\b(but|however|although|except)\b/i,
      /\b(also|additionally|furthermore|moreover)\b/i,
    ];

    const matches = comprehensionIndicators.filter((pattern) =>
      pattern.test(message)
    );
    return Math.min(1, matches.length / comprehensionIndicators.length);
  }

  private assessCreativity(message: string): number {
    const creativityIndicators = [
      /\b(imagine|pretend|what if|suppose)\b/i,
      /\b(create|make|build|design|invent)\b/i,
      /\b(story|story|tale|adventure|journey)\b/i,
      /\b(colors|shapes|sounds|feelings|emotions)\b/i,
      /\b(magic|fantasy|dream|wish|hope)\b/i,
    ];

    const matches = creativityIndicators.filter((pattern) =>
      pattern.test(message)
    );
    return Math.min(1, matches.length / creativityIndicators.length);
  }

  private assessPersistence(message: string): number {
    const persistenceIndicators = [
      /\b(again|try|attempt|keep|continue)\b/i,
      /\b(difficult|hard|challenging|tough)\b/i,
      /\b(learn|practice|study|work on)\b/i,
      /\b(never give up|don't stop|keep going)\b/i,
      /\b(progress|improve|better|getting better)\b/i,
    ];

    const matches = persistenceIndicators.filter((pattern) =>
      pattern.test(message)
    );
    return Math.min(1, matches.length / persistenceIndicators.length);
  }

  /**
   * Update intelligence level based on user interaction
   */
  updateIntelligenceLevel(
    userMessage: string,
    aiResponse: string,
    wasSuccessful: boolean = true,
    complexityLevel: number = 0.5
  ): void {
    const indicators = this.analyzeUserMessage(userMessage);
    const overallScore = this.calculateOverallScore(indicators);

    this.intelligenceLevel.totalInteractions++;

    if (wasSuccessful && complexityLevel > 0.6) {
      this.intelligenceLevel.successfulComplexInteractions++;
    }

    if (!wasSuccessful || this.detectStruggling(userMessage, aiResponse)) {
      this.intelligenceLevel.strugglingIndicators++;
    }

    // Update score with weighted average
    const weight = Math.min(0.1, 1 / this.intelligenceLevel.totalInteractions);
    this.intelligenceLevel.score =
      this.intelligenceLevel.score * (1 - weight) + overallScore * weight;

    // Update confidence based on number of interactions
    this.intelligenceLevel.confidence = Math.min(
      1,
      this.intelligenceLevel.totalInteractions / 20
    );

    // Determine level based on score
    this.intelligenceLevel.level = this.determineLevel(
      this.intelligenceLevel.score
    );
    this.intelligenceLevel.lastUpdated = Date.now();

    this.saveIntelligenceLevel();
  }

  private calculateOverallScore(indicators: IntelligenceIndicators): number {
    const weights = {
      vocabulary: 0.2,
      reasoning: 0.25,
      curiosity: 0.15,
      comprehension: 0.2,
      creativity: 0.1,
      persistence: 0.1,
    };

    return Object.entries(weights).reduce((score, [key, weight]) => {
      return (
        score + indicators[key as keyof IntelligenceIndicators] * weight * 100
      );
    }, 0);
  }

  private detectStruggling(userMessage: string, aiResponse: string): boolean {
    const strugglingIndicators = [
      /\b(don't understand|confused|lost|help)\b/i,
      /\b(too hard|difficult|complicated|complex)\b/i,
      /\b(repeat|again|slow down|simpler)\b/i,
      /\b(what|huh|sorry|pardon)\b/i,
      /\b(stuck|can't|unable|impossible)\b/i,
    ];

    return strugglingIndicators.some(
      (pattern) => pattern.test(userMessage) || pattern.test(aiResponse)
    );
  }

  private determineLevel(score: number): IntelligenceLevel["level"] {
    if (score >= this.SCORE_THRESHOLDS.expert) return "expert";
    if (score >= this.SCORE_THRESHOLDS.advanced) return "advanced";
    if (score >= this.SCORE_THRESHOLDS.intermediate) return "intermediate";
    return "beginner";
  }

  /**
   * Get current intelligence level
   */
  getIntelligenceLevel(): IntelligenceLevel {
    return { ...this.intelligenceLevel };
  }

  /**
   * Get difficulty adjustment for next interaction
   */
  getDifficultyAdjustment(): DifficultyAdjustment {
    const level = this.intelligenceLevel;
    const isStruggling =
      level.strugglingIndicators > level.successfulComplexInteractions;
    const hasEnoughData =
      level.totalInteractions >= this.MIN_INTERACTIONS_FOR_ASSESSMENT;

    let suggestedComplexity = 0.5; // Default medium complexity
    let reasoning = "Using default complexity level";

    if (hasEnoughData) {
      if (isStruggling) {
        // Decrease difficulty
        suggestedComplexity = Math.max(0.2, level.score / 100 - 0.2);
        reasoning = "User seems to be struggling, reducing complexity";
      } else {
        // Increase difficulty based on intelligence level
        suggestedComplexity = Math.min(0.9, level.score / 100 + 0.1);
        reasoning = `User demonstrates ${level.level} level intelligence, increasing complexity`;
      }
    } else {
      reasoning = "Insufficient data for assessment, using default complexity";
    }

    return {
      currentLevel: level.level,
      suggestedComplexity,
      reasoning,
      confidence: level.confidence,
    };
  }

  /**
   * Reset intelligence level (for testing or new user)
   */
  resetIntelligenceLevel(): void {
    this.intelligenceLevel = {
      level: "beginner",
      score: 30,
      confidence: 0.3,
      lastUpdated: Date.now(),
      totalInteractions: 0,
      successfulComplexInteractions: 0,
      strugglingIndicators: 0,
    };
    this.saveIntelligenceLevel();
  }

  /**
   * Get complexity level description for AI prompts
   */
  getComplexityDescription(): string {
    const level = this.intelligenceLevel.level;
    const score = this.intelligenceLevel.score;

    const descriptions = {
      beginner: `Use simple, clear language with basic concepts. Explain things step-by-step with examples. Avoid complex vocabulary and abstract ideas. Current intelligence score: ${Math.round(
        score
      )}/100.`,
      intermediate: `Use moderately complex language and concepts. Provide detailed explanations with some abstract thinking. Include intermediate vocabulary and logical reasoning. Current intelligence score: ${Math.round(
        score
      )}/100.`,
      advanced: `Use sophisticated language and complex concepts. Engage in abstract thinking and advanced reasoning. Challenge the user with thought-provoking questions and ideas. Current intelligence score: ${Math.round(
        score
      )}/100.`,
      expert: `Use highly sophisticated language and expert-level concepts. Engage in complex abstract thinking and advanced problem-solving. Challenge the user with expert-level topics and reasoning. Current intelligence score: ${Math.round(
        score
      )}/100.`,
    };

    return descriptions[level];
  }
}

export const intelligenceService = new IntelligenceService();
export default intelligenceService;
