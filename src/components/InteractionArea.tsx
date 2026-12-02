import { useState, useEffect, useRef, useCallback } from "react";
import ControlsArea from "./ControlsArea";
import { motion, AnimatePresence } from "framer-motion";
import { RobotExpression, RobotStatus } from "@/lib/types";
import useAudio from "@/hooks/useAudio";
// import useWebcam from "@/hooks/useWebcam"; // Commented out for MVP
import { processAIWithMemory } from "@/lib/aiMemoryService";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { usePreferences } from "@/lib/preferences";
import { parseTextAndEmojis } from "@/lib/emojiExpressions";
import { processTextForTTS } from "@/lib/emojiUtils";
import { audioEffects } from "@/lib/audioEffects";
import { debugLog, debugWarn, debugError, debugInfo } from "@/lib/debugLog";
import { healthReminderService } from "@/lib/healthReminders";
import { useConfetti } from "@/hooks/useConfetti";
import { useParentalLimits } from "@/hooks/useParentalLimits";
import { useAISettings } from "@/lib/ai/config";
import { useConversationLoop } from "@/hooks/useConversationLoop";
import type { LoopEndReason } from "@/lib/conversationLoop";
import { canUseRealtime } from "@/lib/ai/liveVoice";
import {
  detectAchievements,
  getPrimaryAchievement,
} from "@/lib/achievementDetector";
import {
  getSmartTopicsForButton,
  getContextualGuidance,
} from "@/lib/smartTopicSelection";
import { useVoiceStore } from "@/stores/voiceStore";
import { RealtimeFlorAdapter } from "@/services/voice/realtimeFlorAdapter";
import {
  requestScreenWakeLock,
  type WakeLockSentinel,
} from "@/lib/screenWakeLock";

interface InteractionAreaProps {
  responseText: string;
  setResponseText: (text: string) => void;
  setRobotExpression: (expression: RobotExpression) => void;
  setStatusMessage: (message: string) => void;
  setRobotStatus: (status: RobotStatus) => void;
  setIsSpeaking: (isSpeaking: boolean) => void;
  setIsSleeping: (isSleeping: boolean) => void;
  isSleeping: boolean;
  robotStatus: string;
  wakeUpTrigger: number;
  setWakeUpTrigger: (trigger: number) => void;
  isWelcomeMessage?: boolean;
}

export default function InteractionArea({
  responseText,
  setResponseText,
  setRobotExpression,
  setStatusMessage,
  setRobotStatus,
  setIsSpeaking,
  setIsSleeping,
  isSleeping,
  robotStatus,
  wakeUpTrigger,
  setWakeUpTrigger,
  isWelcomeMessage = false,
}: InteractionAreaProps) {
  const { t, i18n } = useTranslation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [limitStatus, setLimitStatus] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [hasShownLimitAlert, setHasShownLimitAlert] = useState(false);
  const [currentToastId, setCurrentToastId] = useState<string | null>(null);
  const [isHandlingLimits, setIsHandlingLimits] = useState(false);
  const [pendingLimitAction, setPendingLimitAction] = useState<
    "quietTime" | "limitReached" | null
  >(null);
  // Modal state is now managed in Home.tsx to prevent re-renders
  // Removed unused warning states - AI handles limits naturally now
  const {
    toggleListening,
    isListening,
    transcript,
    isSpeechRecognitionSupported,
  } = useAudio();
  const { toast, dismiss } = useToast();
  // Hands-free conversation loop for the turn-based (non-realtime) voice path.
  // Its handlers are assigned further down, once the functions they call exist.
  const loopHandlers = useRef<{
    turn: (text: string) => void;
    end: (reason: LoopEndReason) => void;
  }>({ turn: () => undefined, end: () => undefined });
  const conversation = useConversationLoop({
    lang: i18n.language === "es" ? "es-ES" : "en-US",
    onTurn: (text) => loopHandlers.current.turn(text),
    onEnd: (reason) => loopHandlers.current.end(reason),
  });
  const preferredVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const preferences = usePreferences();
  const { triggerConfetti } = useConfetti();
  const planAwareLimits = useParentalLimits();
  const getLimitStatusRef = useRef(planAwareLimits.getLimitStatus);
  getLimitStatusRef.current = planAwareLimits.getLimitStatus;
  // Live (realtime) voice is opt-in: OpenAI engine + key + the live-voice
  // switch + WebRTC. Otherwise the turn-based text flow with the browser's free
  // speech recognition and synthesis is used.
  const realtimeAvailable = useAISettings((s) =>
    canUseRealtime({
      engine: s.engine,
      apiKey: s.apiKey,
      liveVoice: s.liveVoice,
      hasWebRTC: typeof RTCPeerConnection !== "undefined",
    })
  );
  const voiceState = useVoiceStore((s) => s.state);
  const realtimeAdapterRef = useRef<RealtimeFlorAdapter | null>(null);
  const realtimeTranscriptRef = useRef<string>("");
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);

  // Reset counters on mount if needed (check for new day/hour)
  useEffect(() => {
    const now = Date.now();
    const today = new Date().toDateString();
    const lastResetDay = new Date(preferences.lastHourlyReset).toDateString();

    // Reset daily count if it's a new day
    if (today !== lastResetDay) {
      debugLog("Resetting daily interaction count (new day detected)");
      preferences.resetDailyCount();
    }

    // Reset hourly count if it's been an hour (only for free plan mode)
    const hourDiff = now - preferences.lastHourlyReset;
    if (hourDiff >= 60 * 60 * 1000) {
      debugLog("Resetting hourly interaction count (new hour detected)");
      preferences.resetHourlyCount();
    }
  }, []); // Run once on mount

  // Limit modal is now handled in Home.tsx to prevent re-renders

  // Temporarily disabled preference subscription to prevent infinite loops
  // TODO: Implement a better way to handle preference changes

  // Removed unused speech synthesis state - handled internally

  // Local state to track speaking status (in addition to parent component's state)
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);

  // Streaming text state for TTS synchronization
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const streamingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const processedWelcomeRef = useRef<string | null>(null);

  // Add a ref to track the current utterance
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // iOS audio unlock mechanism - unlock audio on any user interaction
  useEffect(() => {
    const unlockIOSAudio = () => {
      try {
        // Create a silent audio context to unlock audio on iOS
        const audioContext = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        if (audioContext.state === "suspended") {
          audioContext
            .resume()
            .then(() => {
              debugLog("iOS audio context unlocked on user interaction");
            })
            .catch((error) => {
              debugError("iOS audio context unlock failed:", error);
            });
        }
      } catch (error) {
        debugError("iOS audio context creation failed:", error);
      }
    };

    // Add event listeners for user interactions that can unlock audio
    const events = ["click", "touchstart", "keydown", "mousedown"];
    events.forEach((event) => {
      document.addEventListener(event, unlockIOSAudio, { once: true });
    });

    // Cleanup
    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, unlockIOSAudio);
      });
    };
  }, []);

  // Cleanup streaming timeout on unmount
  useEffect(() => {
    return () => {
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }
    };
  }, []);

  // Cancel any ongoing TTS when component unmounts
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Re-acquire wake lock when page becomes visible (e.g. user switched back from another app)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        realtimeAdapterRef.current?.isConnected()
      ) {
        requestScreenWakeLock().then((sentinel) => {
          if (sentinel) wakeLockSentinelRef.current = sentinel;
        });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // Cleanup Realtime adapter and wake lock on unmount
  useEffect(() => {
    return () => {
      if (realtimeAdapterRef.current) {
        realtimeAdapterRef.current.stop();
        realtimeAdapterRef.current = null;
      }
      if (wakeLockSentinelRef.current) {
        wakeLockSentinelRef.current.release().catch(() => {});
        wakeLockSentinelRef.current = null;
      }
    };
  }, []);

  // Streaming text effect that syncs with TTS
  const startStreamingText = useCallback(
    (fullText: string, estimatedDuration: number) => {
      // Clear any existing streaming
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }

      setIsStreaming(true);
      setStreamingText("");

      // Calculate timing - account for TTS rate (0.9 = slower, so we need longer delays)
      const totalChars = fullText.length;
      const ttsRate = 0.9; // This should match the TTS rate setting
      const adjustedDuration = estimatedDuration / ttsRate;
      const charDelay = Math.max(
        30, // Increased minimum delay
        Math.min(150, adjustedDuration / totalChars) // Increased maximum delay
      ); // 30-150ms per character to match slower TTS

      let currentIndex = 0;

      const streamNextChar = () => {
        if (currentIndex < totalChars) {
          // Stream by word boundaries for the first few words to prevent width jitter
          let nextIndex = currentIndex + 1;

          // For the first 50 characters, try to stream by word boundaries to reduce layout shifts
          if (currentIndex < 50) {
            const remainingText = fullText.slice(currentIndex);
            const nextSpaceIndex = remainingText.indexOf(" ");
            const nextPunctuationIndex = remainingText.search(/[.!?,:;]/);

            // If we're near a word boundary and it's not too far, jump to it
            if (nextSpaceIndex !== -1 && nextSpaceIndex <= 3) {
              nextIndex = currentIndex + nextSpaceIndex + 1;
            } else if (
              nextPunctuationIndex !== -1 &&
              nextPunctuationIndex <= 2
            ) {
              nextIndex = currentIndex + nextPunctuationIndex + 1;
            }
          }

          setStreamingText(fullText.slice(0, nextIndex));
          currentIndex = nextIndex;

          // Variable delay based on punctuation for more natural rhythm
          let nextDelay = charDelay;
          const lastChar = fullText[nextIndex - 1];

          if (lastChar === "." || lastChar === "!" || lastChar === "?") {
            nextDelay *= 5; // Longer pause after sentences (increased for slower TTS)
          } else if (lastChar === "," || lastChar === ";") {
            nextDelay *= 2.5; // Medium pause after commas (increased for slower TTS)
          } else if (lastChar === " ") {
            nextDelay *= 0.9; // Slightly shorter pause for spaces (adjusted for slower TTS)
          }

          streamingTimeoutRef.current = setTimeout(streamNextChar, nextDelay);
        } else {
          // Streaming complete
          setIsStreaming(false);
          setStreamingText(fullText);
          // Don't reset processed welcome here - let it stay until a different message arrives
        }
      };

      // Start streaming after a brief delay
      streamingTimeoutRef.current = setTimeout(streamNextChar, 200);
    },
    []
  );

  // Stop streaming text effect
  const stopStreamingText = useCallback(() => {
    if (streamingTimeoutRef.current) {
      clearTimeout(streamingTimeoutRef.current);
      streamingTimeoutRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  // Update both local and parent speaking states together and handle sound effects
  const updateSpeakingState = useCallback(
    (speaking: boolean) => {
      setIsSpeakingLocal(speaking);
      setIsSpeaking(speaking);
      // The conversation loop never listens while Flor speaks
      conversation.speakingChanged(speaking);

      // Clear thinking state when speaking starts, but respect sleeping state
      if (speaking) {
        // Only change expression if not sleeping
        if (robotStatus !== "sleeping" && !isSleeping) {
          setRobotExpression("normal");
        }
        audioEffects.muteEffects();
      } else {
        // Stop streaming when speech ends
        stopStreamingText();
        audioEffects.unmuteEffects();

        // Handle pending limit action when speaking ends (TTS only - not during Realtime)
        if (pendingLimitAction && voiceState !== "active") {
          debugLog(
            "Speaking ended, now handling pending limit action:",
            pendingLimitAction
          );
          setIsSleeping(true);
          setRobotStatus("sleeping");
          setRobotExpression("sleeping");
          setStatusMessage(t("robot.sleeping"));
          setPendingLimitAction(null);
        }
      }
    },
    [
      setIsSpeaking,
      setRobotExpression,
      robotStatus,
      isSleeping,
      pendingLimitAction,
      stopStreamingText,
      voiceState,
    ]
  );

  // Robot expression is now managed directly in handleListen function

  // Initialize speech synthesis and load voices
  useEffect(() => {
    let voicesLoaded = false;
    let voicesAttempts = 0;
    const maxAttempts = 10;
    const attemptInterval = 500; // 500ms between attempts

    const loadVoices = () => {
      if ("speechSynthesis" in window && window.speechSynthesis) {
        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          // Prioritize voices in this order: Girl voices > Female child voices > Female voices > Any child voice
          let preferredVoices = voices.filter(
            (voice) =>
              voice.name.includes("Girl") ||
              (voice.name.includes("Female") && voice.name.includes("Child")) ||
              (voice.name.toLowerCase().includes("samantha") &&
                !voice.name.includes("Junior"))
          );

          if (preferredVoices.length === 0) {
            preferredVoices = voices.filter(
              (voice) =>
                (voice.name.includes("Female") &&
                  !voice.name.includes("Male")) ||
                voice.name.toLowerCase().includes("victoria") ||
                voice.name.toLowerCase().includes("siri") ||
                voice.name.toLowerCase().includes("karen") ||
                voice.name.toLowerCase().includes("tessa")
            );
          }

          if (preferredVoices.length === 0) {
            preferredVoices = voices.filter(
              (voice) =>
                voice.name.includes("Kid") ||
                voice.name.includes("Child") ||
                voice.name.includes("Junior")
            );
          }

          const currentLanguage = i18n.language;
          const langCode = currentLanguage === "es" ? "es" : "en";

          preferredVoices.sort((a, b) => {
            const aMatchesLang = a.lang.startsWith(langCode);
            const bMatchesLang = b.lang.startsWith(langCode);

            if (aMatchesLang && !bMatchesLang) return -1;
            if (!aMatchesLang && bMatchesLang) return 1;
            return 0;
          });

          if (preferredVoices.length > 0) {
            preferredVoiceRef.current = preferredVoices[0];
            voicesLoaded = true;
            debugLog(
              `Selected voice: ${preferredVoiceRef.current.name} (${preferredVoiceRef.current.lang})`
            );
          }
        }
      }
      return voicesLoaded;
    };

    // Try loading voices immediately
    if (!loadVoices() && voicesAttempts < maxAttempts) {
      // If voices aren't loaded, set up an interval to try again
      const intervalId = setInterval(() => {
        voicesAttempts++;
        if (loadVoices() || voicesAttempts >= maxAttempts) {
          clearInterval(intervalId);
          if (voicesAttempts >= maxAttempts) {
            debugWarn("Failed to load voices after maximum attempts");
            // Speech synthesis not supported - handled internally
          }
        }
      }, attemptInterval);

      return () => clearInterval(intervalId);
    }

    // Event listener for when voices change
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, [i18n.language]);

  // Add a function to safely stop speaking
  const stopSpeaking = useCallback(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (currentUtteranceRef.current) {
      currentUtteranceRef.current = null;
    }
    updateSpeakingState(false);
    // Only change expression if not sleeping
    if (robotStatus !== "sleeping" && !isSleeping) {
      setRobotExpression("normal");
      setStatusMessage(t("robot.ready"));
    }
  }, [updateSpeakingState, setRobotExpression, setStatusMessage, t]);

  // Modify the speakWithRobotVoice function
  const speakWithRobotVoice = useCallback(
    (text: string) => {
      // Check if TTS is enabled
      if (!preferences.enableTTS) {
        debugLog("🔇 TTS is disabled, skipping speech");
        return;
      }

      if (!("speechSynthesis" in window)) {
        debugError("Speech synthesis not supported in this browser");
        return;
      }

      // Check if speech synthesis is allowed (requires user interaction)
      if (window.speechSynthesis.speaking) {
        debugLog("Speech synthesis already in progress, skipping");
        return;
      }

      // Stop any ongoing speech first
      stopSpeaking();

      // Detect if we're on iOS/Safari
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari = /^((?!chrome|android).)*safari/i.test(
        navigator.userAgent
      );
      const isIOSSafari = isIOS && isSafari;

      // iOS audio unlock - try to unlock audio context before speaking
      if (isIOSSafari) {
        try {
          const audioContext = new (window.AudioContext ||
            (window as any).webkitAudioContext)();
          if (audioContext.state === "suspended") {
            audioContext
              .resume()
              .then(() => {
                debugLog("iOS audio context unlocked before speech");
              })
              .catch((error) => {
                debugError("iOS audio context unlock failed:", error);
              });
          }
        } catch (error) {
          debugError("iOS audio context unlock failed:", error);
        }
      }

      // Parse text and emojis for visual display
      const { cleanText: visualText, expressions } = parseTextAndEmojis(text);

      // Process text specifically for TTS (add pauses after periods)
      const cleanText = processTextForTTS(text);

      // Update robot expression based on emojis
      if (expressions.length > 0) {
        setRobotExpression(expressions[0]); // Use the first expression found
      }

      debugLog("Speech synthesis browser detection:", {
        isIOS,
        isSafari,
        isIOSSafari,
        userAgent: navigator.userAgent,
      });

      // Show text in console for debugging
      debugLog("Speaking text:", cleanText);

      // Wait a small moment before starting new speech
      setTimeout(() => {
        try {
          updateSpeakingState(true);
          setStatusMessage(t("robot.speaking"));

          // Check debug mode once at the top level
          const isDebugMode = import.meta.env?.VITE_DEBUG_MODE === "true";

          // Special handling for iOS Safari
          if (isIOSSafari) {
            if (isDebugMode) {
              debugLog("=== iOS SAFARI SPEECH DEBUG MODE ===");
            }

            // iOS requires user interaction to unlock audio - try to unlock it automatically
            try {
              // Create a silent audio context to unlock audio
              const audioContext = new (window.AudioContext ||
                (window as any).webkitAudioContext)();
              if (audioContext.state === "suspended") {
                audioContext
                  .resume()
                  .then(() => {
                    debugLog("iOS audio context unlocked successfully");
                  })
                  .catch((error) => {
                    debugError("iOS audio context unlock failed:", error);
                  });
              }
            } catch (error) {
              debugError("iOS audio context creation failed:", error);
            }
            const debugInfo = {
              browserInfo: {
                userAgent: navigator.userAgent,
                isIOS,
                isSafari,
              },
              speechSupport: {
                speechSynthesisExists: "speechSynthesis" in window,
                speechSynthesisUtteranceExists:
                  "SpeechSynthesisUtterance" in window,
                getVoicesWorks: false,
                voicesCount: 0,
                voicesLangs: "",
                voicesError: "",
              },
              operations: {
                cancelSuccess: false,
                utteranceCreated: false,
                speakCalled: false,
              },
              currentState: "Not started",
              lastLog: "",
            };

            // Check if getVoices works and how many voices are available
            try {
              if (
                window.speechSynthesis &&
                typeof window.speechSynthesis.getVoices === "function"
              ) {
                const voices = window.speechSynthesis.getVoices();
                debugInfo.speechSupport.getVoicesWorks = true;
                debugInfo.speechSupport.voicesCount = voices.length;
                debugInfo.speechSupport.voicesLangs = voices
                  .map((v) => `${v.name} (${v.lang})`)
                  .join(", ");
              } else {
                debugInfo.speechSupport.voicesError =
                  "speechSynthesis.getVoices not available";
              }
            } catch (error) {
              const e = error as Error;
              debugError("Error checking voices:", e);
              debugInfo.speechSupport.voicesError = e.toString();
            }

            // Create a debug overlay that will show the status (only if debug mode is enabled)
            let debugOverlay: HTMLDivElement | null = null;

            if (isDebugMode) {
              debugOverlay = document.createElement("div");
              debugOverlay.style.position = "fixed";
              debugOverlay.style.top = "0";
              debugOverlay.style.left = "0";
              debugOverlay.style.width = "100%";
              debugOverlay.style.backgroundColor = "rgba(0,0,0,0.8)";
              debugOverlay.style.color = "lime";
              debugOverlay.style.padding = "10px";
              debugOverlay.style.fontFamily = "monospace";
              debugOverlay.style.fontSize = "10px";
              debugOverlay.style.zIndex = "10000";
              debugOverlay.style.maxHeight = "30%";
              debugOverlay.style.overflowY = "auto";
            }

            // Add debug info to the overlay (only if debug mode is enabled)
            const updateDebugOverlay = () => {
              if (!debugOverlay) return;

              debugOverlay.innerHTML = `
                <div>📱 iOS SPEECH DEBUG</div>
                <div>UA: ${navigator.userAgent.substring(0, 50)}...</div>
                <div>Speech API: ${
                  debugInfo.speechSupport.speechSynthesisExists ? "✅" : "❌"
                }</div>
                <div>Utterance API: ${
                  debugInfo.speechSupport.speechSynthesisUtteranceExists
                    ? "✅"
                    : "❌"
                }</div>
                <div>Voices API: ${
                  debugInfo.speechSupport.getVoicesWorks ? "✅" : "❌"
                }</div>
                <div>Voices count: ${debugInfo.speechSupport.voicesCount}</div>
                <div>Cancel success: ${
                  debugInfo.operations.cancelSuccess ? "✅" : "❌"
                }</div>
                <div>Utterance created: ${
                  debugInfo.operations.utteranceCreated ? "✅" : "❌"
                }</div>
                <div>Speak called: ${
                  debugInfo.operations.speakCalled ? "✅" : "❌"
                }</div>
                <div>Speech state: ${
                  debugInfo.currentState || "Not started"
                }</div>
                <div>Log: ${debugInfo.lastLog || "None"}</div>
              `;
            };

            // Function to log and update overlay
            const logDebug = (message: string) => {
              debugLog(`[iOS Speech Debug] ${message}`);
              debugInfo.lastLog = message;
              if (debugOverlay) {
                updateDebugOverlay();
              }
            };

            if (debugOverlay) {
              updateDebugOverlay();
              document.body.appendChild(debugOverlay);
            }

            // Create the visible button for user interaction (only if debug mode is enabled)
            let unlockAudioContainer: HTMLDivElement | null = null;

            if (isDebugMode) {
              unlockAudioContainer = document.createElement("div");
              // Improved styling to match app design
              unlockAudioContainer.style.position = "fixed";
              unlockAudioContainer.style.top = "50%";
              unlockAudioContainer.style.left = "50%";
              unlockAudioContainer.style.transform = "translate(-50%, -50%)";
              unlockAudioContainer.style.backgroundColor = "white";
              unlockAudioContainer.style.padding = "24px";
              unlockAudioContainer.style.borderRadius = "16px";
              unlockAudioContainer.style.boxShadow =
                "0 8px 32px rgba(0,0,0,0.15)";
              unlockAudioContainer.style.zIndex = "9999";
              unlockAudioContainer.style.display = "flex";
              unlockAudioContainer.style.flexDirection = "column";
              unlockAudioContainer.style.alignItems = "center";
              unlockAudioContainer.style.gap = "16px";
              unlockAudioContainer.style.minWidth = "280px";
              unlockAudioContainer.style.border = "2px solid #f0f0f0";

              const messageText = document.createElement("p");
              messageText.textContent =
                "Tap below to enable robot voice (Debug Mode)";
              messageText.style.margin = "0";
              messageText.style.fontSize = "16px";
              messageText.style.fontWeight = "600";
              messageText.style.color = "#333";
              messageText.style.textAlign = "center";

              const unlockButton = document.createElement("button");
              unlockButton.textContent = "Enable Voice";
              unlockButton.style.padding = "12px 24px";
              unlockButton.style.backgroundColor = "#ec4899"; // Primary color
              unlockButton.style.color = "white";
              unlockButton.style.border = "none";
              unlockButton.style.borderRadius = "12px";
              unlockButton.style.cursor = "pointer";
              unlockButton.style.fontSize = "16px";
              unlockButton.style.fontWeight = "600";
              unlockButton.style.transition = "all 0.2s ease";
              unlockButton.style.boxShadow =
                "0 4px 12px rgba(236, 72, 153, 0.3)";

              // Add hover effect
              unlockButton.onmouseenter = () => {
                unlockButton.style.backgroundColor = "#db2777";
                unlockButton.style.transform = "translateY(-1px)";
              };
              unlockButton.onmouseleave = () => {
                unlockButton.style.backgroundColor = "#ec4899";
                unlockButton.style.transform = "translateY(0)";
              };

              unlockAudioContainer.appendChild(messageText);
              unlockAudioContainer.appendChild(unlockButton);
              document.body.appendChild(unlockAudioContainer);

              // Add a second test button
              const testButton = document.createElement("button");
              testButton.textContent = "Test Simple Sound";
              testButton.style.padding = "12px 24px";
              testButton.style.backgroundColor = "#f59e0b"; // Amber color
              testButton.style.color = "white";
              testButton.style.border = "none";
              testButton.style.borderRadius = "12px";
              testButton.style.cursor = "pointer";
              testButton.style.fontSize = "16px";
              testButton.style.fontWeight = "600";
              testButton.style.transition = "all 0.2s ease";
              testButton.style.boxShadow = "0 4px 12px rgba(245, 158, 11, 0.3)";

              // Add hover effect
              testButton.onmouseenter = () => {
                testButton.style.backgroundColor = "#d97706";
                testButton.style.transform = "translateY(-1px)";
              };
              testButton.onmouseleave = () => {
                testButton.style.backgroundColor = "#f59e0b";
                testButton.style.transform = "translateY(0)";
              };

              unlockAudioContainer.appendChild(testButton);

              // Test simple audio button
              testButton.onclick = () => {
                logDebug("Testing simple audio - creating audio context");
                try {
                  const audioContext = new (window.AudioContext ||
                    (window as any).webkitAudioContext)();
                  const oscillator = audioContext.createOscillator();
                  oscillator.type = "sine";
                  oscillator.frequency.value = 440; // A4 note
                  oscillator.connect(audioContext.destination);
                  oscillator.start();
                  setTimeout(() => {
                    oscillator.stop();
                    logDebug(
                      "Oscillator stopped - if you heard a beep, audio is working"
                    );
                  }, 500);
                  logDebug("Audio context created and oscillator started");
                } catch (error) {
                  const e = error as Error;
                  logDebug(`Audio test failed: ${e.toString()}`);
                }
              };

              // This is the key part: iOS requires an actual user interaction to allow audio
              unlockButton.onclick = () => {
                logDebug("Unlock button clicked");

                // Keep the debug overlay but remove the main container
                if (unlockAudioContainer) {
                  document.body.removeChild(unlockAudioContainer);
                }

                // Check if the browser is speaking
                try {
                  const speakingCheck = window.speechSynthesis.speaking;
                  logDebug(`Speech synthesis speaking check: ${speakingCheck}`);
                } catch (error) {
                  const e = error as Error;
                  logDebug(`Error checking speaking status: ${e.toString()}`);
                }

                // Cancel any previous speech
                try {
                  window.speechSynthesis.cancel();
                  debugInfo.operations.cancelSuccess = true;
                  logDebug("Previous speech canceled successfully");
                } catch (error) {
                  const e = error as Error;
                  logDebug(`Error canceling speech: ${e.toString()}`);
                }

                // Create and speak a very simple utterance
                try {
                  // First, let's try to initialize speech synthesis with an empty utterance
                  logDebug(
                    "Initializing speech synthesis with empty utterance"
                  );
                  const initUtterance = new SpeechSynthesisUtterance("");
                  window.speechSynthesis.speak(initUtterance);
                  window.speechSynthesis.cancel();

                  // Now create the real utterance
                  logDebug(
                    "Creating utterance with text: " +
                      cleanText.substring(0, 30) +
                      "..."
                  );
                  const simpleUtterance = new SpeechSynthesisUtterance(
                    cleanText
                  );
                  debugInfo.operations.utteranceCreated = true;

                  // Only set absolutely necessary properties
                  const language = i18n.language === "es" ? "es-ES" : "en-US";
                  logDebug(`Setting language to: ${language}`);
                  simpleUtterance.lang = language;

                  // Advanced debugging
                  simpleUtterance.onboundary = (e) => {
                    logDebug(
                      `Speech boundary reached: ${e.name} at ${e.charIndex}`
                    );
                  };

                  // Simple event handlers with streaming text for iOS
                  simpleUtterance.onstart = () => {
                    logDebug(
                      "iOS speech started successfully - beginning text streaming"
                    );
                    debugInfo.currentState = "SPEAKING";
                    updateSpeakingState(true);

                    // Calculate estimated duration for iOS
                    const wordsCount = cleanText.split(" ").length;
                    const estimatedDuration = (wordsCount / 150) * 60 * 1000;

                    // Start streaming text effect
                    startStreamingText(cleanText, estimatedDuration);
                    updateDebugOverlay();
                  };

                  simpleUtterance.onend = () => {
                    logDebug("iOS speech ended - stopping text streaming");
                    debugInfo.currentState = "ENDED";
                    updateSpeakingState(false);

                    // Ensure streaming is complete and shows full text
                    stopStreamingText();
                    setStreamingText(cleanText);

                    // Only change expression if not sleeping
                    if (robotStatus !== "sleeping" && !isSleeping) {
                      setRobotExpression("normal");
                      setStatusMessage(t("robot.ready"));
                    }
                    updateDebugOverlay();
                  };

                  simpleUtterance.onerror = (event) => {
                    const errorMsg = event.error
                      ? event.error
                      : "Unknown error";
                    logDebug(`iOS speech error: ${errorMsg}`);
                    debugInfo.currentState = `ERROR: ${errorMsg}`;
                    updateSpeakingState(false);

                    // Stop streaming and show full text on error
                    stopStreamingText();
                    setStreamingText(cleanText);

                    // Only change expression if not sleeping
                    if (robotStatus !== "sleeping" && !isSleeping) {
                      setRobotExpression("normal");
                      setStatusMessage(t("robot.ready"));
                    }
                    updateDebugOverlay();
                  };

                  // Actually speak
                  logDebug("Calling speechSynthesis.speak()");
                  window.speechSynthesis.speak(simpleUtterance);
                  debugInfo.operations.speakCalled = true;
                  debugInfo.currentState = "REQUESTED";
                  updateDebugOverlay();
                  logDebug("Speech requested for iOS - check if it starts");

                  // Add a timeout to check if speech actually started
                  setTimeout(() => {
                    if (debugInfo.currentState === "REQUESTED") {
                      logDebug(
                        "Speech doesn't seem to have started after 3 seconds"
                      );
                      try {
                        logDebug(
                          "Attempting fallback: canceling and restarting speech"
                        );
                        window.speechSynthesis.cancel();
                        window.speechSynthesis.speak(simpleUtterance);
                      } catch (error) {
                        const e = error as Error;
                        logDebug(`Fallback attempt failed: ${e.toString()}`);
                      }
                    }
                  }, 3000);
                } catch (error) {
                  const e = error as Error;
                  logDebug(`Fatal error with iOS speech: ${e.toString()}`);
                  updateSpeakingState(false);
                  setRobotExpression("normal");
                  setStatusMessage(t("robot.ready"));
                }

                // Add a close button to the debug overlay
                const closeButton = document.createElement("button");
                closeButton.textContent = "Close Debug";
                closeButton.style.position = "absolute";
                closeButton.style.top = "5px";
                closeButton.style.right = "5px";
                closeButton.style.padding = "2px 5px";
                closeButton.style.backgroundColor = "red";
                closeButton.style.color = "white";
                closeButton.style.border = "none";
                closeButton.style.borderRadius = "3px";
                closeButton.style.fontSize = "10px";
                closeButton.onclick = () => {
                  if (debugOverlay) {
                    document.body.removeChild(debugOverlay);
                  }
                };
                if (debugOverlay) {
                  debugOverlay.appendChild(closeButton);
                }
              };
            }
          } else {
            // STANDARD APPROACH FOR OTHER BROWSERS
            const utterance = new SpeechSynthesisUtterance(cleanText);
            currentUtteranceRef.current = utterance;

            // Get current language and available voices
            const currentLanguage = i18n.language;
            const voices = window.speechSynthesis?.getVoices() || [];

            debugLog(
              "Available voices:",
              voices.map((v) => `${v.name} (${v.lang})`)
            );

            // Set up voice for the utterance
            setupVoiceForUtterance(utterance, voices, currentLanguage, false);

            // Event handlers with streaming text integration
            utterance.onstart = () => {
              debugLog("Speech started - beginning text streaming");
              updateSpeakingState(true);

              // Calculate estimated duration (rough estimate: ~150 words per minute)
              const wordsCount = cleanText.split(" ").length;
              const estimatedDuration = (wordsCount / 150) * 60 * 1000; // Convert to milliseconds

              // Start streaming text effect
              startStreamingText(cleanText, estimatedDuration);
            };

            utterance.onend = () => {
              if (currentUtteranceRef.current === utterance) {
                debugLog("Speech ended normally - stopping text streaming");
                currentUtteranceRef.current = null;
                updateSpeakingState(false);

                // Ensure streaming is complete and shows full text
                stopStreamingText();
                setStreamingText(cleanText);

                // Only change expression if not sleeping
                if (robotStatus !== "sleeping" && !isSleeping) {
                  setRobotExpression("normal");
                  setStatusMessage(t("robot.ready"));
                }
              }
            };

            utterance.onerror = (event) => {
              debugError("Speech synthesis error:", event);
              if (currentUtteranceRef.current === utterance) {
                currentUtteranceRef.current = null;
                updateSpeakingState(false);

                // Stop streaming and show full text on error
                stopStreamingText();
                setStreamingText(cleanText);

                // Only change expression if not sleeping
                if (robotStatus !== "sleeping" && !isSleeping) {
                  setRobotExpression("normal");
                  setStatusMessage(t("robot.ready"));
                }
              }
            };

            // Resume the synthesis if it's paused
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }

            // Speak the text
            window.speechSynthesis.speak(utterance);
            debugLog("Speech requested to play");

            // Set up a watchdog to ensure speech synthesis doesn't get stuck
            const watchdog = setTimeout(() => {
              if (currentUtteranceRef.current === utterance) {
                debugWarn("Speech synthesis watchdog triggered");
                stopSpeaking();
              }
            }, Math.max(8000, text.length * 100)); // Adjust timeout based on text length
          }
        } catch (error) {
          debugError("Error with speech synthesis:", error);
          stopSpeaking();
        }
      }, 100); // Small delay to ensure previous speech is fully cancelled
    },
    [
      t,
      updateSpeakingState,
      setRobotExpression,
      setStatusMessage,
      stopSpeaking,
      i18n.language,
      preferences.enableTTS,
    ]
  );

  // Auto-stream welcome messages when responseText changes
  useEffect(() => {
    // Only stream if we're not already streaming and not speaking
    if (!isStreaming && !isSpeakingLocal && responseText) {
      // Check if this is a welcome message using the prop from Home.tsx
      // isWelcomeMessage is already available as a prop

      if (isWelcomeMessage) {
        // Check if we've already processed this exact welcome message
        if (processedWelcomeRef.current === responseText) {
          return;
        }

        // Additional check: if we're currently streaming, don't start again
        if (isStreaming) {
          return;
        }

        // Mark this welcome message as processed
        processedWelcomeRef.current = responseText;

        // Flag is managed by parent component via props

        // Calculate estimated duration for streaming
        const wordsCount = responseText.split(" ").length;
        const estimatedDuration = (wordsCount / 150) * 60 * 1000; // Convert to milliseconds

        // Start streaming the welcome message
        startStreamingText(responseText, estimatedDuration);

        // TTS is already handled by the existing system in Home.tsx
      } else {
        // Flag is managed by parent component via props
        // Only reset processed welcome if we have a different message
        if (
          processedWelcomeRef.current &&
          processedWelcomeRef.current !== responseText
        ) {
          processedWelcomeRef.current = null;
        }
      }
    }
  }, [responseText, isSpeakingLocal, startStreamingText, isWelcomeMessage]);

  // Cleanup effect to reset processed welcome on unmount
  useEffect(() => {
    return () => {
      processedWelcomeRef.current = null;
    };
  }, []);

  // Helper function to set up voice for an utterance
  const setupVoiceForUtterance = (
    utterance: SpeechSynthesisUtterance,
    voices: SpeechSynthesisVoice[],
    currentLanguage: string,
    isIOSSafari: boolean
  ) => {
    debugLog(`Setting up voice. Available voices: ${voices.length}`);

    if (voices.length === 0) {
      debugLog("No voices available, using defaults");
      // Set basic parameters when no voices are available
      utterance.lang = currentLanguage === "es" ? "es-ES" : "en-US";
      utterance.rate = isIOSSafari ? 1.0 : 0.9;
      utterance.pitch = isIOSSafari ? 1.0 : 1.5;
      return;
    }

    if (currentLanguage === "es") {
      // First try to find a female Spanish voice specifically
      let spanishVoices = voices.filter(
        (voice) =>
          voice.lang.includes("es") &&
          (voice.name.includes("Female") ||
            voice.name.includes("Girl") ||
            voice.name.includes("Samantha") ||
            voice.name.includes("Monica") ||
            voice.name.includes("Paulina") ||
            voice.name.includes("Lucia"))
      );

      // Special case for iOS - it has different voice naming
      if (isIOSSafari && spanishVoices.length === 0) {
        spanishVoices = voices.filter(
          (voice) =>
            voice.lang.includes("es") &&
            (voice.name.includes("Mónica") ||
              voice.name.includes("Paulina") ||
              voice.name.includes("es-ES") ||
              voice.name.includes("Mexico") ||
              voice.name.includes("Spanish") ||
              voice.name.includes("España"))
        );
      }

      // If no specific female Spanish voice, try any Spanish voice that doesn't say Male
      if (spanishVoices.length === 0) {
        spanishVoices = voices.filter(
          (voice) => voice.lang.includes("es") && !voice.name.includes("Male")
        );
      }

      // Last resort - any Spanish voice
      if (spanishVoices.length === 0) {
        spanishVoices = voices.filter((voice) => voice.lang.includes("es"));
      }

      // Log all Spanish voices for debugging
      if (spanishVoices.length > 0) {
        debugLog(
          `Spanish voices found: ${spanishVoices
            .map((v) => `${v.name} (${v.lang})`)
            .join(", ")}`
        );
      }

      // If we have a Spanish voice, use that
      if (spanishVoices.length > 0) {
        utterance.voice = spanishVoices[0];
        // iOS voice settings with higher pitch for feminine/child-like sound
        if (isIOSSafari) {
          utterance.pitch = 2.0; // Maximum pitch for most kid-like sound on iOS on iOS
          utterance.rate = 0.9; // Slightly slower for better comprehension
        } else {
          utterance.pitch = 2.0; // More extreme pitch for desktop
          utterance.rate = 0.9; // Slower rate for desktop
        }
        debugLog(
          `Selected Spanish voice: ${utterance.voice.name} (${utterance.voice.lang})`
        );
      } else {
        // Fallback to just setting the language
        utterance.voice = null; // Don't force a voice that might not be compatible
        utterance.lang = "es-ES"; // Explicitly set language
        utterance.pitch = isIOSSafari ? 2.0 : 2.0; // Maximum pitch for most kid-like sound
        utterance.rate = isIOSSafari ? 0.9 : 0.9; // Slightly slower for better comprehension
        debugLog(
          "No Spanish voice found, using language tag only with high pitch"
        );
      }
    } else {
      // For English
      // Special case for iOS - find a feminine English voice
      if (isIOSSafari) {
        // For iOS Safari, prioritize feminine voices
        let englishVoices = voices.filter(
          (voice) =>
            voice.lang.includes("en") &&
            (voice.name.toLowerCase().includes("female") ||
              voice.name.toLowerCase().includes("woman") ||
              voice.name.toLowerCase().includes("girl") ||
              voice.name.toLowerCase().includes("samantha") ||
              voice.name.toLowerCase().includes("susan") ||
              voice.name.toLowerCase().includes("karen") ||
              voice.name.toLowerCase().includes("helen"))
        );

        // If no specific feminine voice found, try any English voice
        if (englishVoices.length === 0) {
          englishVoices = voices.filter((voice) => voice.lang.includes("en"));
        }

        if (englishVoices.length > 0) {
          utterance.voice = englishVoices[0];
          utterance.pitch = 2.0; // Maximum pitch for most kid-like sound on iOS
          utterance.rate = 0.9; // Slightly slower for better comprehension
          debugLog(
            `Selected iOS English voice: ${utterance.voice.name}, pitch: ${utterance.pitch}`
          );
        } else {
          // If no English voice found, just use language tag
          utterance.voice = null;
          utterance.lang = "en-US";
          utterance.pitch = 2.0; // Maximum pitch for most kid-like sound on iOS
          utterance.rate = 0.9;
          debugLog(
            "No iOS English voice found, using language tag only with high pitch"
          );
        }
      } else if (preferredVoiceRef.current) {
        // Use preferred voice for desktop browsers
        utterance.voice = preferredVoiceRef.current;

        // Adjust based on specific voices for maximum child-like sound
        if (preferredVoiceRef.current.name.includes("Samantha")) {
          utterance.pitch = 2.0; // Maximum pitch for child-like voice
          utterance.rate = 0.9; // Slower for better comprehension
        } else if (preferredVoiceRef.current.name.includes("Female")) {
          utterance.pitch = 2.0; // Maximum pitch for child-like voice
          utterance.rate = 0.85; // Slightly slower for Female voices
        } else {
          utterance.pitch = 2.0; // Maximum pitch for child-like voice
          utterance.rate = 0.95; // Slightly faster for other voices but still slower than before
        }
      }
    }

    // Always set the language explicitly based on our app language
    utterance.lang = currentLanguage === "es" ? "es-ES" : "en-US";
  };

  // Add cleanup on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  // Initialize idle chat service
  useEffect(() => {
    // Temporarily disabled idle chat
    /*
    const idleChatService = IdleChatService.getInstance();

    const handleIdleChat = async (message: string) => {
      setResponseText(message);
      setRobotExpression("happy");
      speakWithRobotVoice(message);
    };

    idleChatService.start(handleIdleChat);
    
    return () => {
      idleChatService.stop();
    };
    */
    // Added empty return for cleanup
    return () => {};
  }, [setResponseText, setRobotExpression, speakWithRobotVoice]);

  // Update last interaction time when user interacts
  const updateInteraction = useCallback(() => {
    preferences.setState((state) => ({
      ...state,
      lastInteractionTime: Date.now(),
      interactionCount: state.interactionCount + 1,
    }));

    // Track grace period interactions
    if (preferences.isGracePeriodActive()) {
      preferences.incrementGracePeriodInteractions();
    }
  }, []); // Empty dependency array - preferences is stable from Zustand

  const stopRealtimeCall = useCallback(() => {
    if (realtimeAdapterRef.current) {
      realtimeAdapterRef.current.stop();
      realtimeAdapterRef.current = null;
      useVoiceStore.getState().setAdapter(null);
      useVoiceStore.getState().setState("idle");
    }
    // Release screen wake lock so device can sleep again
    if (wakeLockSentinelRef.current) {
      wakeLockSentinelRef.current.release().catch(() => {});
      wakeLockSentinelRef.current = null;
    }
    audioEffects.unmuteEffects();
    setRobotExpression("sleeping");
    setStatusMessage(t("robot.sleeping"));
    setRobotStatus("idle");
    setIsSleeping(true);
    setResponseText(t("robot.tapToWake", "Tap mic to wake Flor"));
  }, [setRobotExpression, setStatusMessage, setRobotStatus, setIsSleeping, setResponseText, t]);

  const startRealtimeCall = useCallback(async (initialPrompt?: string) => {
    // Prevent screen from locking during live call (mobile)
    const sentinel = await requestScreenWakeLock();
    if (sentinel) wakeLockSentinelRef.current = sentinel;

    const adapter = new RealtimeFlorAdapter();
    realtimeAdapterRef.current = adapter;
    realtimeTranscriptRef.current = "";
    useVoiceStore.getState().setAdapter(adapter);

    const langCode = i18n.language === "es" ? "es" : "en";
    const locale = i18n.language === "es" ? "es-ES" : "en-US";

    audioEffects.muteEffects();
    setRobotExpression(initialPrompt ? "thinking" : "listening");
    setStatusMessage(initialPrompt ? t("robot.processing") : t("robot.listening"));
    setRobotStatus("processing");

    try {
      await adapter.start(
        {
          voice: preferences.preferredRealtimeVoice,
          language: langCode,
          locale,
          kidName: preferences.kidName || undefined,
          kidAge: preferences.getCalculatedAge(),
          aiPronouns: preferences.aiPronouns,
          isQuietTime: preferences.isQuietTime(),
          favoriteTopics: preferences.favoriteTopics.length > 0 ? preferences.favoriteTopics : undefined,
        },
        {
          onStateChange: (state) => {
            useVoiceStore.getState().setState(state);
            if (state === "active") {
              setIsSleeping(false);
              if (initialPrompt) {
                adapter.sendTextMessage(initialPrompt);
                setRobotExpression("happy");
                setStatusMessage(t("robot.speaking") || "Speaking...");
              } else {
                setRobotExpression("listening");
                setStatusMessage(t("robot.listening"));
              }
            } else if (state === "error") {
              setIsSpeakingLocal(false);
              setIsSpeaking(false);
              setRobotExpression("confused");
              setRobotStatus("idle");
              setTimeout(() => setRobotExpression("normal"), 2000);
            } else if (state === "idle") {
              setIsSpeakingLocal(false);
              setIsSpeaking(false);
              setRobotExpression("sleeping");
              setStatusMessage(t("robot.sleeping"));
              setRobotStatus("idle");
              setIsSleeping(true);
            }
          },
          onTranscript: (tr) => {
            if (tr.role === "assistant") {
              if (tr.isFinal) {
                realtimeTranscriptRef.current = "";
                setResponseText(tr.text);
                setRobotExpression("happy");
                setTimeout(() => setRobotExpression("listening"), 2000);
              } else {
                realtimeTranscriptRef.current += tr.text;
                setResponseText(realtimeTranscriptRef.current);
                setRobotExpression("happy");
              }
            }
          },
          onError: (msg) => {
            debugError("Realtime error:", msg);
            useVoiceStore.getState().setError(msg);
            toast({
              title: t("toast.error"),
              description: msg,
              variant: "destructive",
              duration: 4000,
            });
          },
          onAudioLevel: (level, source) => {
            if (source === "assistant") {
              // Drive speaking animation from assistant audio level (Realtime uses WebRTC, not speechSynthesis)
              const speaking = level > 0.01;
              setIsSpeakingLocal(speaking);
              setIsSpeaking(speaking);
              if (speaking) setRobotExpression("happy");
              // Mute mic while AI speaks to reduce echo (when preference enabled)
              if (preferences.muteMicWhileAISpeaks) {
                if (speaking) realtimeAdapterRef.current?.mute();
                else realtimeAdapterRef.current?.unmute();
              }
            }
          },
        },
      );
    } catch (err: any) {
      toast({
        title: t("toast.error"),
        description: err.message || t("toast.speechError"),
        variant: "destructive",
        duration: 4000,
      });
      stopRealtimeCall();
    }
  }, [i18n.language, preferences, setRobotExpression, setStatusMessage, setRobotStatus, setIsSleeping, setIsSpeaking, setResponseText, t, toast, planAwareLimits, stopRealtimeCall]);

  // In the turn-based (text + browser voice) flow, a user action wakes Flor from
  // an idle nap. Sleep caused by parent limits or quiet time still blocks.
  // Returns true when Flor is awake and may respond.
  const wakeForUserAction = useCallback((): boolean => {
    if (!isSleeping) return true;
    const status = planAwareLimits.getLimitStatus();
    if (!status.canInteract) {
      setResponseText(t("robot.sleeping"));
      return false;
    }
    setIsSleeping(false);
    setRobotExpression("happy");
    return true;
  }, [isSleeping, setIsSleeping, setRobotExpression, setResponseText, t]);

  // Tell the conversation loop a reply is on screen (typed, preset or voice turn).
  // A typed or preset message also enters the loop once Flor has answered.
  const loopEpochRef = useRef(0);
  const notifyLoopReply = useCallback(
    (reply: string, epoch: number = loopEpochRef.current) => {
      if (!conversation.supported || realtimeAvailable) return;
      // A reply that arrives after the child ended the conversation must not restart it
      if (!conversation.active && epoch !== loopEpochRef.current) return;
      if (!conversation.active) conversation.start({ listen: false });
      conversation.replyShown({
        willSpeak: preferences.enableTTS && "speechSynthesis" in window,
        textLength: reply.length,
      });
    },
    [conversation, realtimeAvailable, preferences.enableTTS]
  );

  // Handle manual text input from the form
  const handleManualInput = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      const loopEpoch = loopEpochRef.current;

      // 1. If Realtime call is active, inject text directly
      if (realtimeAdapterRef.current?.isConnected()) {
        realtimeAdapterRef.current.sendTextMessage(text);
        setRobotExpression("happy");
        return;
      }

      // 2. Realtime available: start a Realtime call with the text as initial prompt
      if (realtimeAvailable && preferences.enableTTS) {
        const currentLimitStatus = planAwareLimits.getLimitStatus();
        if (currentLimitStatus.isAnyLimitReached) {
          return;
        }
        preferences.incrementInteraction();
        updateInteraction();
        setIsSleeping(false);
        setResponseText("");
        startRealtimeCall(text);
        return;
      }

      // 3. Fallback: turn-based flow (browser speech) when Realtime is unavailable or TTS is off
      if (!wakeForUserAction()) {
        return;
      }

      const currentLimitStatus = planAwareLimits.getLimitStatus();
      if (currentLimitStatus.isAnyLimitReached) {
        return;
      }

      preferences.incrementInteraction();
      updateInteraction();
      setRobotExpression("thinking");
      setStatusMessage(t("robot.processing"));
      setRobotStatus("processing");
      setIsProcessing(true);

      try {
        const currentLanguage = i18n.language;
        const langCode = currentLanguage === "es" ? "es" : "en";

        const aiResponse = await processAIWithMemory(text, langCode, {
          isQuietTime: currentLimitStatus.isQuietTime,
          dailyLimit: preferences.maxInteractionsPerDay,
          hourlyLimit: preferences.maxInteractionsPerHour,
          dailyCount: preferences.dailyInteractionCount,
          hourlyCount: preferences.hourlyInteractionCount,
          kidAge: preferences.getCalculatedAge(),
          robotState: preferences.getRobotStateForAI(),
          aiPronouns: preferences.aiPronouns,
          favoriteTopics: preferences.favoriteTopics,
          favoriteColor: preferences.favoriteColor,
          favoriteAnimal: preferences.favoriteAnimal,
          kidName: preferences.kidName || undefined,
        });

        // The child ended the conversation while Flor was thinking: drop the reply
        if (loopEpoch !== loopEpochRef.current) return;
        setResponseText(aiResponse);
        setRobotExpression("happy");

        const achievements = detectAchievements(aiResponse);
        if (achievements.length > 0) {
          const primaryAchievement = getPrimaryAchievement(achievements);
          triggerConfetti(primaryAchievement);
        }

        notifyLoopReply(aiResponse, loopEpoch);
        speakWithRobotVoice(aiResponse);
      } catch (error) {
        toast({
          title: t("toast.error"),
          description: t("toast.speechError"),
          variant: "destructive",
          duration: 4000,
        });
      } finally {
        setIsProcessing(false);
        setRobotStatus("idle");
        // Don't wake Flor back up if the conversation was ended meanwhile
        if (loopEpoch === loopEpochRef.current) {
          setTimeout(() => {
            setRobotExpression("normal");
            setStatusMessage(t("robot.ready"));
          }, 3000);
        }
      }
    },
    [
      notifyLoopReply,
      wakeForUserAction,
      i18n.language,
      realtimeAvailable,
      isSleeping,
      preferences,
      planAwareLimits,
      setIsProcessing,
      setIsSleeping,
      setResponseText,
      setRobotExpression,
      setRobotStatus,
      setStatusMessage,
      speakWithRobotVoice,
      startRealtimeCall,
      t,
      toast,
      updateInteraction,
    ]
  );

  const handleListen = useCallback(() => {
    // If a Realtime call is active: interrupt when eco mode + AI speaking, else end the call
    if (realtimeAdapterRef.current && voiceState !== "idle") {
      if (
        preferences.muteMicWhileAISpeaks &&
        isSpeakingLocal &&
        voiceState === "active"
      ) {
        realtimeAdapterRef.current.interrupt();
        setIsSpeakingLocal(false);
        setIsSpeaking(false);
        setRobotExpression("listening");
        setStatusMessage(t("robot.listening"));
        return;
      }
      stopRealtimeCall();
      return;
    }

    // Realtime voice is used when available voice (wake from sleep if needed)
    if (realtimeAvailable && preferences.enableTTS) {
      const currentLimitStatus = planAwareLimits.getLimitStatus();
      if (!currentLimitStatus.canInteract) {
        return;
      }
      preferences.incrementInteraction();
      updateInteraction();
      setIsSleeping(false);
      setResponseText("");
      startRealtimeCall();
      return;
    }

    // Hands-free conversation (turn-based path): one tap starts it, another ends it
    if (conversation.supported && isSpeechRecognitionSupported) {
      if (conversation.active) {
        conversation.end("user");
        return;
      }
      if (!wakeForUserAction()) {
        return;
      }
      audioEffects.muteEffects();
      setRobotExpression("listening");
      setStatusMessage(t("robot.listening"));
      setRobotStatus("processing");
      conversation.start();
      return;
    }

    // Fallback: turn-based flow (browser speech) when Realtime is unavailable or TTS is off
    if (!wakeForUserAction()) {
      return;
    }

    preferences.incrementInteraction();
    updateInteraction();

    if (!isSpeechRecognitionSupported) {
      toast({
        title: t("robot.speechUnavailable"),
        description: t("robot.useTextInput"),
        variant: "default",
      });
      return;
    }

    if (isListening) {
      toggleListening();
      setRobotExpression("normal");
      setStatusMessage(t("robot.ready"));
      setRobotStatus("idle");
      audioEffects.unmuteEffects();
      return;
    }

    setRobotExpression("listening");
    setStatusMessage(t("robot.listening"));
    setRobotStatus("processing");
    audioEffects.muteEffects();

    toggleListening();
  }, [
    wakeForUserAction,
    updateInteraction,
    isSpeechRecognitionSupported,
    toggleListening,
    setRobotExpression,
    setStatusMessage,
    setRobotStatus,
    setIsSleeping,
    t,
    toast,
    realtimeAvailable,
    preferences,
    voiceState,
    startRealtimeCall,
    stopRealtimeCall,
    planAwareLimits,
    isSleeping,
    setResponseText,
    isListening,
    isSpeakingLocal,
  ]);

  // Auto-disconnect Realtime when quiet time begins
  useEffect(() => {
    if (!realtimeAdapterRef.current || voiceState !== "active") return;

    const checkQuiet = () => {
      if (preferences.isQuietTime()) {
        debugLog("Quiet time started during Realtime call, stopping.");
        stopRealtimeCall();
        toast({
          title: t("toast.quietTimeAlert"),
          description: t("toast.quietTimeAlertMessage"),
          variant: "quietTime",
          duration: 4000,
        });
      }
    };

    const interval = setInterval(checkQuiet, 15000);
    return () => clearInterval(interval);
  }, [voiceState, preferences, stopRealtimeCall, toast, t]);

  // Conversation loop handlers (assigned every render so they see fresh state)
  loopHandlers.current = {
    turn: async (text: string) => {
      const status = planAwareLimits.getLimitStatus();
      if (!status.canInteract) {
        // Parent limit or quiet time reached mid-conversation: say so and end
        setResponseText(
          status.isQuietTime
            ? t("robot.quietTimeAnnouncement")
            : t("robot.limitReachedAnnouncement")
        );
        conversation.end("limit");
        return;
      }
      await handleManualInput(text);
      // No reply reached the loop (error or empty): go back to listening
      if (conversation.loop.state === "thinking") conversation.replyFailed();
    },
    end: (reason: LoopEndReason) => {
      loopEpochRef.current++;
      audioEffects.unmuteEffects();
      stopSpeaking();
      if (reason === "limit") return; // the limit monitor puts Flor to sleep
      if (reason === "denied") {
        toast({
          title: t("robot.micDeniedTitle"),
          description: t("robot.micDenied"),
          variant: "destructive",
          duration: 6000,
        });
      } else if (reason === "error") {
        toast({
          title: t("toast.error"),
          description: t("toast.speechError"),
          variant: "destructive",
          duration: 4000,
        });
      }
      // Back to idle, like ending a live call
      setRobotExpression("sleeping");
      setStatusMessage(t("robot.sleeping"));
      setRobotStatus("idle");
      setIsSleeping(true);
    },
  };

  // Show the listening state while the loop listens
  useEffect(() => {
    if (conversation.state === "listening") {
      setRobotExpression("listening");
      setStatusMessage(t("robot.listening"));
      setRobotStatus("processing");
    }
  }, [conversation.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // If Flor falls asleep (parent limit or quiet time) the conversation ends
  useEffect(() => {
    if (conversation.active && isSleeping) conversation.end("limit");
  }, [isSleeping, conversation]);

  // Vision functionality commented out for MVP
  const handleSeeButton = useCallback(async () => {
    toast({
      title: t("toast.visionFeature"),
      description: t("toast.visionFeatureDescription"),
      variant: "default",
      duration: 5000, // 5 seconds for feature info
    });
  }, [toast]);

  // Repeat last response functionality
  const handleRepeat = useCallback(() => {
    if (!responseText || responseText.trim() === "" || isSpeakingLocal) {
      return;
    }

    // Check if robot is sleeping due to limits
    if (!wakeForUserAction()) {
      return;
    }

    // If Realtime call is active, ask the AI to repeat via the realtime session
    if (voiceState === "active" && realtimeAdapterRef.current?.isConnected()) {
      const repeatPrompt = t("buttons.repeatPrompt", "Repeat that please");
      realtimeAdapterRef.current.sendTextMessage(repeatPrompt);
      setRobotExpression("happy");
      setStatusMessage(t("robot.speaking") || "Speaking...");
      preferences.incrementInteraction();
      updateInteraction();
      return;
    }

    // Fallback: use TTS for non-realtime mode
    preferences.incrementInteraction();
    updateInteraction();

    setRobotExpression("listening");
    setStatusMessage(t("robot.speaking"));
    setRobotStatus("processing");

    speakWithRobotVoice(responseText);
  }, [
    wakeForUserAction,
    responseText,
    isSpeakingLocal,
    isSleeping,
    voiceState,
    setRobotExpression,
    setStatusMessage,
    setRobotStatus,
    t,
    preferences,
    updateInteraction,
    speakWithRobotVoice,
  ]);

  // Show thinking animation only when listening ends and we have a transcript to process
  useEffect(() => {
    if (!isListening && transcript && !isProcessing) {
      // Show thinking when we have a transcript but haven't started processing yet
      setRobotExpression("thinking");
      setStatusMessage(t("robot.processing"));
    }
  }, [isListening, transcript, isProcessing, t]);

  // When transcript changes, send it to the backend
  useEffect(() => {
    const processTranscript = async () => {
      if (!transcript || transcript === "") return;

      debugLog(
        "Processing transcript:",
        transcript.substring(0, 50) + (transcript.length > 50 ? "..." : "")
      );

      try {
        setIsProcessing(true);
        // Keep the thinking expression that was set when listening ended
        setStatusMessage(t("robot.processing"));
        setRobotStatus("processing");

        // Get current language from i18n
        const currentLanguage = i18n.language;
        const langCode = currentLanguage === "es" ? "es" : "en";
        debugLog(`Using language: ${langCode}`);

        // Check if it's quiet hours - if so, provide a specific notice but still process
        if (preferences.isQuietTime()) {
          const quietTimeMessage =
            langCode === "es"
              ? "¡Es hora de descanso! Estoy aquí para ti, pero quizás sea mejor hablar de actividades tranquilas."
              : "It's quiet time! I'm here for you, but maybe we should talk about calm activities.";

          toast({
            title: t("toast.quietTimeAlert"),
            description: quietTimeMessage,
            variant: "quietTime",
            duration: 4000, // 4 seconds for quiet time notices
          });
        }

        debugLog("Calling processAIWithMemory...");
        debugLog("AI Pronouns being sent:", preferences.aiPronouns);
        debugLog("All preferences:", {
          aiPronouns: preferences.aiPronouns,
          kidName: preferences.kidName,
          language: preferences.language,
        });
        // Use memory-aware AI service instead of direct API call
        const currentLimitStatus = planAwareLimits.getLimitStatus();
        const aiResponse = await processAIWithMemory(transcript, langCode, {
          isQuietTime: currentLimitStatus.isQuietTime,
          dailyLimit: preferences.maxInteractionsPerDay,
          hourlyLimit: preferences.maxInteractionsPerHour,
          dailyCount: preferences.dailyInteractionCount,
          hourlyCount: preferences.hourlyInteractionCount,
          kidAge: preferences.getCalculatedAge(),
          robotState: preferences.getRobotStateForAI(),
          aiPronouns: preferences.aiPronouns,
          favoriteTopics: preferences.favoriteTopics,
          favoriteColor: preferences.favoriteColor,
          favoriteAnimal: preferences.favoriteAnimal,
          kidName: preferences.kidName || undefined,
        });
        debugLog(
          "Received AI response:",
          aiResponse.substring(0, 50) + (aiResponse.length > 50 ? "..." : "")
        );

        if (!aiResponse) {
          debugError("Received empty response from AI");
          throw new Error("Empty response from AI");
        }

        setResponseText(aiResponse);
        setRobotExpression("happy");

        // Check for learning achievements and trigger confetti
        const achievements = detectAchievements(aiResponse);
        if (achievements.length > 0) {
          const primaryAchievement = getPrimaryAchievement(achievements);
          triggerConfetti(primaryAchievement);
        }

        // Have the robot speak the response
        notifyLoopReply(aiResponse);
        speakWithRobotVoice(aiResponse);
      } catch (error) {
        debugError("Error processing transcript:", error);

        let errorMessage = "I couldn't understand that. Can you try again?";
        if (error instanceof Error) {
          errorMessage += ` (${error.message})`;
          debugError("Error details:", error.stack);
        }

        toast({
          title: t("toast.error"),
          description: errorMessage,
          variant: "destructive",
          duration: 5000, // 5 seconds for errors
        });

        // Reset robot state on error
        setRobotExpression("confused");
        setTimeout(() => {
          setRobotExpression("normal");
        }, 2000);
      } finally {
        setIsProcessing(false);
        setRobotStatus("idle");

        // Return to normal expression after speech is complete or 3 seconds
        setTimeout(() => {
          setRobotExpression("normal");
          setStatusMessage(t("robot.ready"));
        }, 3000);
      }
    };

    if (transcript && !isListening) {
      processTranscript();
    }
  }, [transcript, isListening, t, i18n]);

  const handleActivityButton = useCallback(
    async (topic: string) => {
      const loopEpoch = loopEpochRef.current;
      // Realtime available: wake from sleep to handle activity via Realtime
      // Unauthenticated users who are sleeping: block interaction
      if (!(realtimeAvailable && preferences.enableTTS) && !wakeForUserAction()) {
        return;
      }

      // Check comprehensive limit status - let AI handle limit responses naturally
      const currentLimitStatus = planAwareLimits.getLimitStatus();
      // Don't block interactions - let AI respond naturally based on child's age and limits

      // Increment interaction count
      preferences.incrementInteraction();
      updateInteraction();

      // Check if it's quiet hours - if so, only allow calm activities
      if (preferences.isQuietTime()) {
        const calmActivities = [
          "reading",
          "books",
          "stars",
          "space",
          "animals",
          "nature",
          "sleep",
          "relax",
          "math",
        ];
        const isCalm = calmActivities.some((calmTopic) =>
          topic.toLowerCase().includes(calmTopic)
        );

        if (!isCalm) {
          const quietTimeMessage =
            i18n.language === "es"
              ? "Es hora de descanso. ¿Qué tal si hablamos de algo más tranquilo como libros, estrellas o animales?"
              : "It's quiet time. How about we talk about something calmer like books, stars, or animals?";

          toast({
            title: t("robot.quietTimeActivity") || "Quiet Time",
            description: quietTimeMessage,
            variant: "default",
          });

          setRobotExpression("thinking");
          setStatusMessage(t("robot.suggestingCalm"));
          setRobotStatus("idle");

          // Change back after a moment
          setTimeout(() => {
            setRobotExpression("normal");
            setStatusMessage(t("robot.ready"));
          }, 3000);

          return;
        }
      }

      // Note: Activity buttons should not automatically add topics to favorites
      // Users can manually add topics to favorites through the settings

      // Continue with regular activity processing
      setRobotExpression("thinking");
      setStatusMessage(t("robot.processing"));
      setRobotStatus("processing");
      setIsProcessing(true);

      try {
        // Get current language from i18n
        const currentLanguage = i18n.language;
        const langCode = currentLanguage === "es" ? "es" : "en";

        // Create a topic-specific message based on the activity type
        let topicMessage = "";

        // Get user context for personalization
        const kidName = preferences.skipNameRequirement
          ? null
          : preferences.kidName;
        const kidAge = preferences.skipAgeRequirement
          ? null
          : preferences.getCalculatedAge();
        const favoriteTopics = preferences.favoriteTopics;

        if (topic === "Stories") {
          // Generate a story request with smart topic selection
          const storyPrompts = [
            "una aventura mágica",
            "un cuento de hadas moderno",
            "una historia de amistad",
            "un cuento sobre la naturaleza",
            "una aventura espacial",
            "una historia de superhéroes",
          ];
          const randomPrompt =
            storyPrompts[Math.floor(Math.random() * storyPrompts.length)];

          // Use smart topic selection for stories
          const topicSelection = getSmartTopicsForButton(
            "Stories",
            favoriteTopics,
            kidAge || undefined
          );

          if (langCode === "es") {
            let storyRequest = `Cuéntame ${randomPrompt} única y creativa. Que sea algo que despierte la curiosidad y la imaginación.`;

            if (topicSelection.selectedTopics.length > 1) {
              // Include selected topics naturally
              const additionalTopics = topicSelection.selectedTopics.slice(1);
              storyRequest += ` Puedes incluir estos temas: ${additionalTopics.join(
                ", "
              )}.`;
            } else {
              // Give AI complete creative freedom
              storyRequest += ` Usa tu creatividad completa para hacer esta experiencia educativa única, atractiva y sorprendente. No te limites a temas predefinidos - explora cualquier conexión educativa que despierte curiosidad y aprendizaje.`;
            }

            if (kidName) {
              storyRequest += ` Y si quieres, puedes hacer que el protagonista se llame ${kidName}.`;
            }
            topicMessage = storyRequest;
          } else {
            let storyRequest = `Tell me a unique and creative ${randomPrompt
              .replace("una ", "a ")
              .replace(
                "un ",
                "a "
              )}. Make it something that sparks curiosity and imagination.`;

            if (topicSelection.selectedTopics.length > 1) {
              // Include selected topics naturally
              const additionalTopics = topicSelection.selectedTopics.slice(1);
              storyRequest += ` You can include these topics: ${additionalTopics.join(
                ", "
              )}.`;
            } else {
              // Give AI complete creative freedom
              storyRequest += ` Use your full creativity to make this educational experience unique, engaging, and surprising. Don't limit yourself to predefined topics - explore any educational connections that will spark curiosity and learning.`;
            }

            if (kidName) {
              storyRequest += ` And if you want, you can make the main character named ${kidName}.`;
            }
            topicMessage = storyRequest;
          }
        } else {
          // Generate a random fact request for other topics with smart topic selection
          const factTypes = [
            "un dato súper curioso y fascinante",
            "algo increíble que no sabía",
            "un hecho asombroso y divertido",
            "algo fascinante que me sorprenda",
            "un dato interesante y educativo",
          ];
          const randomFactType =
            factTypes[Math.floor(Math.random() * factTypes.length)];

          // Use smart topic selection for facts
          const topicSelection = getSmartTopicsForButton(
            topic,
            favoriteTopics,
            kidAge || undefined
          );

          if (langCode === "es") {
            let factRequest = `Cuéntame ${randomFactType} sobre ${topic.toLowerCase()}.`;
            if (kidAge) {
              factRequest += ` Algo apropiado para mi edad (${kidAge} años) y que me haga querer aprender más.`;
            } else {
              factRequest += ` Algo apropiado para niños y que me haga querer aprender más.`;
            }

            if (topicSelection.selectedTopics.length > 1) {
              // Include selected topics naturally
              const additionalTopics = topicSelection.selectedTopics.slice(1);
              factRequest += ` Si puedes, relaciona ${topic.toLowerCase()} con estos temas: ${additionalTopics.join(
                ", "
              )}.`;
            } else {
              // Give AI complete creative freedom
              factRequest += ` Usa tu creatividad completa para hacer esta experiencia educativa única y sorprendente. No te limites a temas predefinidos - explora cualquier conexión educativa que despierte curiosidad y aprendizaje sobre ${topic.toLowerCase()}.`;
            }

            topicMessage = factRequest;
          } else {
            let factRequest = `Tell me ${randomFactType
              .replace("un dato ", "a ")
              .replace("algo ", "something ")
              .replace("un hecho ", "a ")} about ${topic.toLowerCase()}.`;
            if (kidAge) {
              factRequest += ` Something appropriate for my age (${kidAge} years old) and that makes me want to learn more.`;
            } else {
              factRequest += ` Something appropriate for children and that makes me want to learn more.`;
            }

            if (topicSelection.selectedTopics.length > 1) {
              // Include selected topics naturally
              const additionalTopics = topicSelection.selectedTopics.slice(1);
              factRequest += ` If you can, relate ${topic.toLowerCase()} to these topics: ${additionalTopics.join(
                ", "
              )}.`;
            } else {
              // Give AI complete creative freedom
              factRequest += ` Use your full creativity to make this educational experience unique and surprising. Don't limit yourself to predefined topics - explore any educational connections that will spark curiosity and learning about ${topic.toLowerCase()}.`;
            }

            topicMessage = factRequest;
          }
        }

        // Route through Realtime if a live call is active or Realtime is available
        if (voiceState === "active" && realtimeAdapterRef.current?.isConnected()) {
          // Mid-call: inject topic directly into the active Realtime session
          debugLog("Injecting topic into active Realtime session:", topic);
          realtimeAdapterRef.current.sendTextMessage(topicMessage);
          setRobotExpression("happy");
          if (topic === "Stories") {
            setStatusMessage(t("robot.tellingStory") || "Telling a story!");
          } else {
            setStatusMessage(`${topic}!`);
          }
          setIsProcessing(false);
          setRobotStatus("idle");
          return;
        }

        if (realtimeAvailable && preferences.enableTTS) {
          debugLog("Starting Realtime call with topic prompt:", topic);
          setIsProcessing(false);
          setRobotStatus("idle");
          setIsSleeping(false);
          startRealtimeCall(topicMessage);
          return;
        }

        // Fallback: turn-based flow (browser speech)
        debugLog("Calling processAIWithMemory for topic:", topic);
        const aiResponse = await processAIWithMemory(topicMessage, langCode, {
          isQuietTime: currentLimitStatus.isQuietTime,
          dailyLimit: preferences.maxInteractionsPerDay,
          hourlyLimit: preferences.maxInteractionsPerHour,
          dailyCount: preferences.dailyInteractionCount,
          hourlyCount: preferences.hourlyInteractionCount,
          kidAge: preferences.getCalculatedAge(),
          robotState: preferences.getRobotStateForAI(),
          aiPronouns: preferences.aiPronouns,
          favoriteTopics: preferences.favoriteTopics,
          favoriteColor: preferences.favoriteColor,
          favoriteAnimal: preferences.favoriteAnimal,
          kidName: preferences.kidName || undefined,
        });
        debugLog(
          "Received AI response for topic:",
          aiResponse.substring(0, 50) + (aiResponse.length > 50 ? "..." : "")
        );

        if (!aiResponse) {
          debugError("Received empty response from AI for topic");
          throw new Error("Empty response from AI for topic");
        }

        // The child ended the conversation while Flor was thinking: drop the reply
        if (loopEpoch !== loopEpochRef.current) return;
        setResponseText(aiResponse);
        setRobotExpression("happy");

        if (topic === "Stories") {
          setStatusMessage(t("robot.tellingStory") || "Telling a story!");
        } else {
          setStatusMessage(`${topic}!`);
        }

        const achievements = detectAchievements(aiResponse);
        if (achievements.length > 0) {
          const primaryAchievement = getPrimaryAchievement(achievements);
          triggerConfetti(primaryAchievement);
        }

        notifyLoopReply(aiResponse, loopEpoch);
        speakWithRobotVoice(aiResponse);
      } catch (error) {
        toast({
          title: t("toast.error"),
          description: t("toast.activityError", { topic: topic.toLowerCase() }),
          variant: "destructive",
          duration: 4000,
        });
        setRobotExpression("normal");
        setStatusMessage(t("robot.ready"));
      } finally {
        setIsProcessing(false);
        setRobotStatus("idle");

        // Don't wake Flor back up if the conversation was ended meanwhile
        if (loopEpoch === loopEpochRef.current) {
          setTimeout(() => {
            setRobotExpression("normal");
            setStatusMessage(t("robot.ready"));
          }, 5000);
        }
      }
    },
    [
      wakeForUserAction,
      updateInteraction,
      preferences,
      i18n.language,
      setIsProcessing,
      setResponseText,
      setRobotExpression,
      setRobotStatus,
      setStatusMessage,
      speakWithRobotVoice,
      t,
      toast,
      voiceState,
      realtimeAvailable,
      startRealtimeCall,
      notifyLoopReply,
    ]
  );

  // Space key handling is now managed by ControlsArea component

  // Stop speech immediately when TTS is disabled (mute button clicked)
  useEffect(() => {
    if (!preferences.enableTTS && window.speechSynthesis && window.speechSynthesis.speaking) {
      debugLog("🔇 TTS disabled - stopping ongoing speech");
      stopSpeaking();
    }
  }, [preferences.enableTTS, stopSpeaking]);

  useEffect(() => {
    const handleRobotStatusChange = (status: string) => {
      // Never set sleeping while a Realtime call is active
      if (voiceState === "active") {
        return;
      }
      // Don't override sleeping state if robot is already sleeping (for welcome flow)
      // Only wake up the robot if status changes to something active
      if (status === "sleeping") {
        setIsSleeping(true);
      } else if (
        status === "listening" ||
        status === "processing" ||
        status === "ready"
      ) {
        // Only wake up robot for active states, not for idle state
        setIsSleeping(false);
      }
      // For "idle" status, don't change sleeping state - let welcome flow handle it
    };

    handleRobotStatusChange(robotStatus);
  }, [robotStatus, voiceState]);

  // Health reminder system
  useEffect(() => {
    // Set initial health reminder delay to 1 hour ago to prevent immediate reminders
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000; // 1 hour in milliseconds

    // Only set if lastHealthReminder is 0 (never set before)
    if (preferences.lastHealthReminder === 0) {
      preferences.setState((state) => ({
        ...state,
        lastHealthReminder: oneHourAgo,
      }));
    }

    // Start the health reminder service
    healthReminderService.startReminderService();

    // Listen for health reminder events (suppress toast while in realtime mode)
    const handleHealthReminder = (event: CustomEvent) => {
      if (voiceState === "active") return;
      const reminder = event.detail;
      toast({
        title: t("toast.healthReminder", { emoji: reminder.emoji }),
        description: t(reminder.messageKey),
        variant: reminder.priority === "high" ? "destructive" : "default",
        duration: 5000, // 5 seconds for health reminders
      });
    };

    window.addEventListener(
      "health-reminder",
      handleHealthReminder as EventListener
    );

    // Cleanup
    return () => {
      healthReminderService.stopReminderService();
      window.removeEventListener(
        "health-reminder",
        handleHealthReminder as EventListener
      );
    };
  }, [preferences, voiceState, toast]);

  // Initialize robot state based on current limits on app load
  useEffect(() => {
    const initializeRobotState = () => {
      const currentLimitStatus = getLimitStatusRef.current();
      setLimitStatus(currentLimitStatus);

      // If limits are already active, set robot to sleep state immediately
      // But don't interrupt if robot is currently speaking
      if (
        currentLimitStatus.isAnyLimitReached ||
        currentLimitStatus.isQuietTime
      ) {
        if (voiceState === "active") {
          debugLog("Limits reached but Realtime call active - defer sleep until call ends");
          return;
        }
        if (isSpeakingLocal) {
          debugLog(
            "Limits reached but robot is speaking - will sleep after speaking finishes"
          );
          // Set a flag to sleep after speaking ends
          setPendingLimitAction(
            currentLimitStatus.isQuietTime ? "quietTime" : "limitReached"
          );
        } else {
          debugLog("Setting robot to sleep state due to limits");
          setIsSleeping(true);
          setRobotStatus("sleeping");
          setRobotExpression("sleeping");
          setStatusMessage(t("robot.sleeping"));
        }

        // Show appropriate announcement message
        const hasName =
          preferences.kidName && preferences.kidName.trim() !== "";
        const limitType = currentLimitStatus.isQuietTime
          ? "quietTime"
          : "limitReached";
        
        const announcementMessage =
          limitType === "quietTime"
            ? hasName
              ? t("robot.quietTimeAnnouncementWithName", {
                  name: preferences.kidName,
                })
              : t("robot.quietTimeAnnouncement")
            : hasName
            ? t("robot.limitReachedAnnouncementWithName", {
                name: preferences.kidName,
              })
            : t("robot.limitReachedAnnouncement");

        setResponseText(announcementMessage);

        // Show toast alert
        setHasShownLimitAlert(true);
        const toastResult = toast({
          title:
            limitType === "quietTime"
              ? t("robot.quietTimeAlert")
              : t("robot.limitReachedAlert"),
          description:
            limitType === "quietTime"
              ? t("robot.quietTimeAlertMessage")
              : t("robot.limitReachedAlertMessage"),
          variant: limitType === "quietTime" ? "quietTime" : "limitReached",
          duration: Infinity,
        });
        setCurrentToastId(toastResult.id);
      } else {
        debugLog("Robot can interact normally");
        // Robot stays sleeping until a Realtime call starts; don't auto-wake here
      }
    };

    // Initialize on mount only (ref ensures we only initialize once)
    if (!robotStateInitializedRef.current) {
      initializeRobotState();
      robotStateInitializedRef.current = true;
    }
  }, [planAwareLimits, preferences, isSpeakingLocal, voiceState, t, toast]);

  // Handle limit announcement and sleep sequence
  const handleLimitReached = useCallback(
    async (limitType: "quietTime" | "limitReached") => {
      if (isHandlingLimits) return; // Prevent multiple calls

      setIsHandlingLimits(true);
      setPendingLimitAction(limitType);

      // Wait for current interaction to complete
      if (isProcessing || isSpeakingLocal) {
        // Wait for processing/speaking to finish
        const checkInterval = setInterval(() => {
          if (!isProcessing && !isSpeakingLocal) {
            clearInterval(checkInterval);
            proceedWithLimitHandling(limitType);
          }
        }, 100);
        return;
      }

      proceedWithLimitHandling(limitType);
    },
    [isHandlingLimits, isProcessing, isSpeakingLocal]
  );

  const proceedWithLimitHandling = useCallback(
    async (limitType: "quietTime" | "limitReached") => {
      // Start smooth sleep transition
      setRobotStatus("sleeping");
      setRobotExpression("falling_asleep");
      setStatusMessage(t("robot.fallingAsleep") || "Getting sleepy...");

      // Wait for smooth transition
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Complete sleep transition
      setIsSleeping(true);
      setRobotExpression("sleeping");
      setStatusMessage(t("robot.sleeping"));

      // Show toast alert (but not for first-time users in quiet time - they get a special toast)
      if (!hasShownLimitAlert) {
        // Check if this is a first-time user in quiet time - they get a special toast with settings button
        const isFirstTime = !preferences.hasSeenFirstWelcome;
        const shouldSkipQuietTimeToast =
          limitType === "quietTime" && isFirstTime;
        if (!shouldSkipQuietTimeToast) {
          setHasShownLimitAlert(true);

          const alertMessage =
            limitType === "quietTime"
              ? t("toast.quietTimeAlertMessage")
              : t("toast.limitReachedAlertMessage");

          const toastResult = toast({
            title:
              limitType === "quietTime"
                ? t("toast.quietTimeAlert")
                : t("toast.limitReachedAlert"),
            description: alertMessage,
            variant: limitType === "quietTime" ? "quietTime" : "limitReached",
            duration: Infinity,
          });
          setCurrentToastId(toastResult.id);
        }
      }

      // Robot goes to sleep silently - no speech needed
      const hasName = preferences.kidName && preferences.kidName.trim() !== "";
      const announcementMessage =
        limitType === "quietTime"
          ? hasName
            ? t("robot.quietTimeAnnouncementWithName", {
                name: preferences.kidName,
              })
            : t("robot.quietTimeAnnouncement")
          : hasName
          ? t("robot.limitReachedAnnouncementWithName", {
              name: preferences.kidName,
            })
          : t("robot.limitReachedAnnouncement");

      // Set the response text but don't speak it
      setResponseText(announcementMessage);
      setRobotExpression("sleeping");
      setStatusMessage(t("robot.sleeping"));

      // No speech synthesis - robot goes to sleep immediately
      setIsHandlingLimits(false);
      setPendingLimitAction(null);
    },
    [hasShownLimitAlert, t, toast, preferences]
  );

  // Limit monitoring and enforcement - using ref to prevent infinite loops
  const lastLimitCheckRef = useRef<number>(0);
  const robotStateInitializedRef = useRef<boolean>(false);

  useEffect(() => {
    const checkLimits = () => {
      const now = Date.now();
      // Only check limits every 5 seconds to prevent excessive checking
      if (now - lastLimitCheckRef.current < 5000) {
        return;
      }
      lastLimitCheckRef.current = now;

      const currentLimitStatus = getLimitStatusRef.current();
      setLimitStatus(currentLimitStatus);

      // Check grace period status first
      const isGracePeriodActive = preferences.isGracePeriodActive();
      const shouldShowGracePeriodWarning =
        preferences.shouldShowGracePeriodWarning();

      // Handle grace period warning
      if (shouldShowGracePeriodWarning) {
        preferences.markGracePeriodWarningShown();

        // Format quiet time hours for display
        const formatTime = (hour: number) => {
          const period = hour >= 12 ? "PM" : "AM";
          const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
          return `${displayHour}:00 ${period}`;
        };

        toast({
          title: t("firstTimeQuietTime.title"),
          description: t("firstTimeQuietTime.message", {
            startTime: formatTime(preferences.quietHoursStart),
            endTime: formatTime(preferences.quietHoursEnd),
          }),
          variant: "default",
          duration: 8000,
          action: (
            <button
              onClick={() => {
                // Open settings modal
                window.dispatchEvent(new CustomEvent("openSettings"));
              }}
              className="text-sm font-medium text-primary hover:text-primary/80"
            >
              {t("firstTimeQuietTime.openSettings")}
            </button>
          ),
        });
      }

      // End grace period if it has expired
      if (!isGracePeriodActive && preferences.gracePeriodStart) {
        preferences.endGracePeriod();
        preferences.setState({ quietHoursEnabled: true });
      }

      // Handle limit reached - use new flow
      if (
        currentLimitStatus.isAnyLimitReached ||
        (currentLimitStatus.isQuietTime && !isGracePeriodActive)
      ) {
        // Only trigger if not already handling limits
        if (!isHandlingLimits && !hasShownLimitAlert) {
          const limitType = currentLimitStatus.isQuietTime
            ? "quietTime"
            : "limitReached";
          handleLimitReached(limitType);
        }
      } else {
        setHasShownLimitAlert(false);

        if (currentToastId) {
          dismiss(currentToastId);
          setCurrentToastId(null);
        }
        // Robot stays sleeping until a Realtime call starts; don't auto-wake here
      }
    };

    // Check limits immediately
    checkLimits();

    // Set up interval to check limits every 30 seconds
    const interval = setInterval(checkLimits, 30000);

    return () => clearInterval(interval);
  }, [
    robotStatus,
    setRobotStatus,
    setRobotExpression,
    t,
    toast,
    dismiss,
    hasShownLimitAlert,
    currentToastId,
    isHandlingLimits,
    handleLimitReached,
  ]);

  return (
    <>
      <div className="w-full max-w-[736px] mx-auto px-2 sm:px-4">
        {/* Vision functionality commented out for MVP */}
        {/* <WebcamCapture
        webcamRef={webcamRef}
        isCameraReady={isCameraReady}
        requestCameraPermission={requestCameraPermission}
      /> */}

        {/* Response Area with Smooth Transitions */}
        <div className="bg-white rounded-xl shadow-lg relative mb-3 flex-shrink-0">
          <div className="p-2 sm:p-3">
            <div className="text-gray-900 text-base sm:text-lg">
              {/* Single container to avoid transition flickering */}
              <div
                className={`whitespace-pre-wrap transition-all duration-300 ${
                  isSpeakingLocal
                    ? "border-l-4 border-primary pl-3 bg-primary/5 rounded speaking-text"
                    : ""
                }`}
                style={{
                  // Ensure consistent font rendering to prevent width changes
                  fontFeatureSettings: '"kern" 1, "liga" 1',
                  textRendering: "optimizeLegibility",
                  fontKerning: "normal",
                  // Prevent layout shifts during streaming
                  minHeight: "1.5rem",
                  // Use tabular numbers and consistent spacing
                  fontVariantNumeric: "tabular-nums",
                  // Ensure consistent letter spacing
                  letterSpacing: "normal",
                  // Use subpixel rendering for smoother text
                  WebkitFontSmoothing: "subpixel-antialiased",
                  MozOsxFontSmoothing: "auto",
                }}
              >
                {/* Use streaming text when available, otherwise full responseText */}
                {isStreaming ? (
                  <span className="text-primary font-medium">
                    {streamingText}
                  </span>
                ) : (
                  responseText
                )}

                {/* Typing cursor effect during streaming */}
                <AnimatePresence>
                  {isStreaming && (
                    <motion.span
                      key="typing-cursor"
                      className="inline-block w-0.5 h-5 bg-primary ml-1 align-middle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [1, 0, 1] }}
                      exit={{ opacity: 0 }}
                      transition={{
                        opacity: { duration: 0.8, repeat: Infinity },
                        exit: { duration: 0.2 },
                      }}
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Speaking Indicator - Enhanced for better visibility */}
          {isSpeakingLocal && (
            <>
              <div className="absolute -top-3 right-3 z-10">
                <Badge
                  variant="outline"
                  className="bg-white/90 border-primary text-primary font-bold shadow-sm px-3 py-1"
                >
                  {t("robot.speaking")}
                </Badge>
              </div>

              {/* Additional animated border for more obvious speaking indicator */}
              <div className="absolute inset-0 rounded-xl border-2 border-primary/30 animate-pulse pointer-events-none"></div>
            </>
          )}

          {/* Audio Wave Indicator for Listening (turn-based or Realtime) */}
          {conversation.active && conversation.interim && (
            <div className="absolute bottom-10 right-3 max-w-[70%] rounded-md bg-background/90 px-2 py-1 text-xs italic text-muted-foreground shadow-sm">
              {conversation.interim}
            </div>
          )}
          {(isListening || voiceState === "active" || conversation.state === "listening") && (
            <div className="absolute bottom-3 right-3 flex space-x-1 items-end">
              {voiceState === "active" && (
                <Badge
                  variant="outline"
                  className="mr-2 bg-green-50 border-green-400 text-green-700 text-xs px-1.5 py-0.5"
                >
                  Live
                </Badge>
              )}
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <motion.div
                  key={i}
                  className="w-1.5 bg-primary rounded-full"
                  animate={{
                    height: ["4px", `${Math.random() * 16 + 4}px`, "4px"],
                  }}
                  transition={{
                    duration: 0.4,
                    repeat: Infinity,
                    repeatType: "reverse",
                    delay: i * 0.08,
                  }}
                />
              ))}
            </div>
          )}

          {/* Sleeping Z's Animation */}
          {isSleeping && (
            <div className="absolute bottom-3 right-3 flex items-end">
              {["Z", "z", "z"].map((letter, i) => (
                <motion.div
                  key={i}
                  className="text-primary font-bold"
                  initial={{ opacity: 0, y: 0, x: 0 }}
                  animate={{
                    opacity: [0, 1, 0],
                    y: [0, -20, -40],
                    x: [0, 10, 20],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: i * 0.4,
                  }}
                >
                  {letter}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3">
        <ControlsArea
          handleListen={handleListen}
          handleSeeButton={handleSeeButton}
          handleActivityButton={handleActivityButton}
          handleManualInput={handleManualInput}
          handleRepeat={handleRepeat}
          isListening={isListening || voiceState === "active" || conversation.active}
          conversationActive={conversation.active && voiceState !== "active"}
          isProcessing={isProcessing || voiceState === "connecting"}
          speechRecognitionSupported={isSpeechRecognitionSupported}
          setWakeUpTrigger={setWakeUpTrigger}
          limitStatus={limitStatus}
          isSleeping={isSleeping}
          kidName={
            preferences.skipNameRequirement
              ? null
              : preferences.kidName || "little one"
          }
          canRepeat={
            !!responseText &&
            responseText.trim() !== "" &&
            !isSpeakingLocal &&
            // When using Realtime, only show repeat once the call has started
            (!(realtimeAvailable && preferences.enableTTS) || voiceState === "active")
          }
          isRealtimeActive={voiceState === "active"}
          showTextInput={false}
          showPresetButtons={preferences.showPresetButtons}
        />
      </div>

      {/* Limit Modal is handled in Home.tsx to prevent re-renders */}
    </>
  );
}
