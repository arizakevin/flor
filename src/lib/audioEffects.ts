import { RobotExpression } from "./types";
import { debugLog } from "./debugLog";

class AudioEffects {
  private audioContext: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private isMuted: boolean = false;
  private isSleeping: boolean = false;
  private isPageVisible: boolean = true;

  // Debounce timestamps for each sound type
  private readonly lastSoundTimes: Map<string, number> = new Map();

  // Debounce intervals (in milliseconds) - significantly increased to reduce frequency
  private readonly DEBOUNCE_INTERVALS = {
    wake: 5000,
    happy: 3000,
    thinking: 4000,
    surprised: 2000,
    listening: 2000,
    idle: 8000,
    sleepy: 4000,
    bouncy: 3000,
    blink: 1000,
    expression: 2000,
  };

  constructor() {
    // Initialize on first user interaction
    const initAudio = () => {
      if (!this.audioContext) {
        this.audioContext = new AudioContext();
        this.gainNode = this.audioContext.createGain();
        this.gainNode.connect(this.audioContext.destination);
        this.gainNode.gain.value = 0.1; // Default low volume
        document.removeEventListener("click", initAudio);
      }
    };
    document.addEventListener("click", initAudio);

    // Initialize page visibility detection
    this.initializePageVisibilityDetection();
  }

  muteEffects() {
    this.isMuted = true;
  }

  unmuteEffects() {
    this.isMuted = false;
  }

  setSleeping(sleeping: boolean) {
    this.isSleeping = sleeping;
    debugLog(`😴 Audio sleeping state: ${sleeping ? "SILENT" : "ACTIVE"}`);
  }

  private initializePageVisibilityDetection() {
    // Set initial visibility state
    this.isPageVisible = !document.hidden;
    debugLog(
      `👁️ Initial page visibility: ${this.isPageVisible ? "VISIBLE" : "HIDDEN"}`
    );

    // Listen for visibility changes
    const handleVisibilityChange = () => {
      const wasVisible = this.isPageVisible;
      this.isPageVisible = !document.hidden;

      if (wasVisible !== this.isPageVisible) {
        debugLog(
          `👁️ Page visibility changed: ${
            this.isPageVisible ? "VISIBLE" : "HIDDEN"
          }`
        );

        if (!this.isPageVisible) {
          debugLog("🔇 Page not focused - sound effects will be silenced");
        } else {
          debugLog("🔊 Page focused - sound effects re-enabled");
        }
      }
    };

    // Listen for page visibility changes
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Listen for window focus/blur events as additional detection
    const handleWindowFocus = () => {
      if (!this.isPageVisible) {
        this.isPageVisible = true;
        debugLog("👁️ Window focused - sound effects re-enabled");
      }
    };

    const handleWindowBlur = () => {
      if (this.isPageVisible) {
        this.isPageVisible = false;
        debugLog("👁️ Window blurred - sound effects will be silenced");
      }
    };

    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("blur", handleWindowBlur);

    // Listen for page show/hide events (for mobile and some browsers)
    const handlePageShow = () => {
      if (!this.isPageVisible) {
        this.isPageVisible = true;
        debugLog("👁️ Page shown - sound effects re-enabled");
      }
    };

    const handlePageHide = () => {
      if (this.isPageVisible) {
        this.isPageVisible = false;
        debugLog("👁️ Page hidden - sound effects will be silenced");
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("pagehide", handlePageHide);
  }

  private canPlaySound(soundType: string): boolean {
    const now = Date.now();
    const lastTime = this.lastSoundTimes.get(soundType) || 0;
    const debounceInterval =
      this.DEBOUNCE_INTERVALS[
        soundType as keyof typeof this.DEBOUNCE_INTERVALS
      ] || 500;

    return now - lastTime >= debounceInterval;
  }

  private updateLastSoundTime(soundType: string) {
    this.lastSoundTimes.set(soundType, Date.now());
  }

  private async playSoundWithDebounce(
    soundType: string,
    soundFunction: () => void
  ) {
    // Check user's sound effects preference
    const userPrefs = JSON.parse(
      localStorage.getItem("preferences-store") || "{}"
    );
    const enableSoundEffects = userPrefs?.state?.enableSoundEffects ?? true;

    if (
      this.isMuted ||
      this.isSleeping ||
      !this.isPageVisible ||
      !this.audioContext ||
      !this.gainNode ||
      !enableSoundEffects
    ) {
      if (!this.isPageVisible) {
        debugLog(
          `🔇 Audio blocked: ${soundType} sound silenced (page not focused)`
        );
      } else if (!enableSoundEffects) {
        debugLog(
          `🔇 Audio blocked: ${soundType} sound silenced (user disabled sound effects)`
        );
      }
      return;
    }

    if (!this.canPlaySound(soundType)) {
      debugLog(`🔇 Audio debounced: ${soundType} sound blocked (too soon)`);
      return;
    }

    this.updateLastSoundTime(soundType);
    debugLog(`🔊 Playing ${soundType} sound`);
    soundFunction();
  }

  private async createTone(
    frequency: number | number[],
    duration: number,
    type: OscillatorType = "sine",
    gainValue: number = 0.1
  ) {
    // Check user's sound effects preference
    const userPrefs = JSON.parse(
      localStorage.getItem("preferences-store") || "{}"
    );
    const enableSoundEffects = userPrefs?.state?.enableSoundEffects ?? true;

    if (
      this.isMuted ||
      !this.isPageVisible ||
      !this.audioContext ||
      !this.gainNode ||
      !enableSoundEffects
    )
      return;

    const frequencies = Array.isArray(frequency) ? frequency : [frequency];

    frequencies.forEach((freq, index) => {
      const oscillator = this.audioContext!.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freq, this.audioContext!.currentTime);

      const gainNode = this.audioContext!.createGain();
      gainNode.connect(this.audioContext!.destination);
      gainNode.gain.setValueAtTime(gainValue, this.audioContext!.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        this.audioContext!.currentTime + duration
      );

      oscillator.connect(gainNode);
      oscillator.start(this.audioContext!.currentTime + index * 0.05);
      oscillator.stop(this.audioContext!.currentTime + duration + index * 0.05);
    });
  }

  playBlinkSound() {
    this.playSoundWithDebounce("blink", () => {
      this.createTone(2000, 0.05, "sine", 0.05);
    });
  }

  playHappySound() {
    this.playSoundWithDebounce("happy", () => {
      // Playful ascending melody
      const happyNotes = [440, 523.25, 659.25, 783.99];
      happyNotes.forEach((note, i) => {
        setTimeout(() => this.createTone(note, 0.15, "sine", 0.08), i * 100);
      });
    });
  }

  playThinkingSound() {
    this.playSoundWithDebounce("thinking", () => {
      // More complex thinking sound
      const baseFreq = 180;
      for (let i = 0; i < 3; i++) {
        setTimeout(() => {
          this.createTone([baseFreq, baseFreq * 1.5], 0.3, "sine", 0.05);
        }, i * 400);
      }
    });
  }

  playSurprisedSound() {
    this.playSoundWithDebounce("surprised", () => {
      // More dramatic surprise sound
      this.createTone(300, 0.05, "square", 0.05);
      setTimeout(() => this.createTone([600, 750], 0.15, "square", 0.05), 50);
    });
  }

  playListeningStartSound() {
    this.playSoundWithDebounce("listening", () => {
      // More musical notification
      this.createTone([440, 550], 0.1, "sine", 0.08);
      setTimeout(() => this.createTone([660, 880], 0.15, "sine", 0.08), 100);
    });
  }

  playListeningEndSound() {
    this.playSoundWithDebounce("listening", () => {
      // Musical end notification
      this.createTone([880, 660], 0.1, "sine", 0.08);
      setTimeout(() => this.createTone([550, 440], 0.15, "sine", 0.08), 100);
    });
  }

  playIdleSound() {
    this.playSoundWithDebounce("idle", () => {
      // Gentle ambient sound
      this.createTone([180, 220], 0.3, "sine", 0.03);
    });
  }

  playSleepySound() {
    this.playSoundWithDebounce("sleepy", () => {
      // Gentle descending lullaby-like sound
      const sleepyNotes = [440, 392, 349.23, 329.63];
      sleepyNotes.forEach((note, i) => {
        setTimeout(() => this.createTone(note, 0.3, "sine", 0.05), i * 300);
      });
    });
  }

  playWakeSound() {
    this.playSoundWithDebounce("wake", () => {
      // Gentle ascending wake up sound
      const wakeNotes = [329.63, 349.23, 392, 440];
      wakeNotes.forEach((note, i) => {
        setTimeout(() => this.createTone(note, 0.2, "sine", 0.05), i * 200);
      });
    });
  }

  playBouncySound() {
    this.playSoundWithDebounce("bouncy", () => {
      // Playful bouncy sound
      this.createTone(440, 0.1, "sine", 0.08);
      setTimeout(() => this.createTone(880, 0.05, "sine", 0.08), 100);
      setTimeout(() => this.createTone(440, 0.1, "sine", 0.08), 200);
    });
  }

  playExpressionSound(expression: RobotExpression) {
    this.playSoundWithDebounce("expression", () => {
      switch (expression) {
        case "happy":
          this.playHappySound();
          break;
        case "thinking":
          this.playThinkingSound();
          break;
        case "surprised":
          this.playSurprisedSound();
          break;
        case "listening":
          this.playListeningStartSound();
          break;
        case "sleeping":
          this.playSleepySound();
          break;
      }
    });
  }

  // Utility method to clear debounce timestamps (useful for testing)
  clearDebounceTimestamps() {
    this.lastSoundTimes.clear();
    debugLog("Audio debounce timestamps cleared");
  }

  // Method to get current debounce status (useful for debugging)
  getDebounceStatus() {
    const now = Date.now();
    const status: Record<string, boolean> = {};

    for (const [soundType, lastTime] of Array.from(
      this.lastSoundTimes.entries()
    )) {
      const debounceInterval =
        this.DEBOUNCE_INTERVALS[
          soundType as keyof typeof this.DEBOUNCE_INTERVALS
        ] || 500;
      status[soundType] = now - lastTime >= debounceInterval;
    }

    return status;
  }

  // Method to check if a specific sound can be played right now
  canPlaySoundNow(soundType: string): boolean {
    return this.canPlaySound(soundType);
  }

  // Method to force play a sound (bypasses debounce - use with caution)
  forcePlaySound(soundType: string, soundFunction: () => void) {
    // Check user's sound effects preference
    const userPrefs = JSON.parse(
      localStorage.getItem("preferences-store") || "{}"
    );
    const enableSoundEffects = userPrefs?.state?.enableSoundEffects ?? true;

    if (
      this.isMuted ||
      !this.isPageVisible ||
      !this.audioContext ||
      !this.gainNode ||
      !enableSoundEffects
    ) {
      if (!this.isPageVisible) {
        debugLog(
          `🔇 Force play blocked: ${soundType} sound silenced (page not focused)`
        );
      } else if (!enableSoundEffects) {
        debugLog(
          `🔇 Force play blocked: ${soundType} sound silenced (user disabled sound effects)`
        );
      }
      return;
    }

    this.updateLastSoundTime(soundType);
    soundFunction();
    debugLog(`Force playing ${soundType} sound`);
  }

  // Method to get current page visibility status
  getPageVisibilityStatus(): boolean {
    return this.isPageVisible;
  }

  // Method to get comprehensive audio status for debugging
  getAudioStatus() {
    return {
      isMuted: this.isMuted,
      isSleeping: this.isSleeping,
      isPageVisible: this.isPageVisible,
      hasAudioContext: !!this.audioContext,
      hasGainNode: !!this.gainNode,
      canPlaySounds:
        !this.isMuted &&
        !this.isSleeping &&
        this.isPageVisible &&
        !!this.audioContext &&
        !!this.gainNode,
    };
  }

  // Test method to verify page visibility detection (for debugging)
  testPageVisibilityDetection() {
    debugLog("🧪 Testing page visibility detection:");
    debugLog("Current status:", this.getAudioStatus());
    debugLog("Document hidden:", document.hidden);
    debugLog("Document visibility state:", document.visibilityState);
    debugLog("Window focused:", document.hasFocus());

    // Test playing a sound
    debugLog("Testing sound playback...");
    this.playHappySound();
  }
}

export const audioEffects = new AudioEffects();

// Expose audioEffects globally for debugging in development
if (import.meta.env.DEV) {
  (window as any).audioEffects = audioEffects;
  debugLog(
    "🔧 AudioEffects exposed globally as window.audioEffects for debugging"
  );
}
