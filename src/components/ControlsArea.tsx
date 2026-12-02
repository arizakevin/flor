import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Mic,
  Calculator,
  PawPrint,
  BookOpen,
  Beaker,
  Send,
  Type,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { debugLog, debugError } from "@/lib/debugLog";
import { Input } from "@/components/ui/input";

interface ControlsAreaProps {
  readonly handleListen: () => void;
  readonly handleSeeButton: () => void;
  readonly handleActivityButton: (topic: string) => void;
  readonly handleManualInput?: (text: string) => void;
  readonly handleRepeat?: () => void;
  readonly isListening: boolean;
  readonly isProcessing: boolean;
  readonly speechRecognitionSupported?: boolean;
  readonly setWakeUpTrigger?: (trigger: number) => void;
  readonly limitStatus?: any;
  readonly isSleeping?: boolean;
  readonly kidName?: string | null;
  readonly canRepeat?: boolean;
  readonly isRealtimeActive?: boolean;
  /** Hands-free conversation (turn-based voice) is running: the mic button ends it. */
  readonly conversationActive?: boolean;
  readonly showTextInput?: boolean;
  readonly showPresetButtons?: boolean;
}

export default function ControlsArea({
  handleListen,
  handleSeeButton,
  handleActivityButton,
  handleManualInput,
  handleRepeat,
  isListening,
  isProcessing,
  conversationActive = false,
  speechRecognitionSupported = true,
  setWakeUpTrigger,
  limitStatus,
  isSleeping,
  kidName = null,
  canRepeat = false,
  isRealtimeActive = false,
  showTextInput = false,
  showPresetButtons = true,
}: ControlsAreaProps) {
  const { t } = useTranslation();
  // Default to open text input if speech recognition isn't supported
  const [manualInputOpen, setManualInputOpen] = useState(
    !speechRecognitionSupported
  );

  // Cooldown state to prevent immediate re-pressing after stopping
  const [isCooldown, setIsCooldown] = useState(false);

  // iOS audio unlock mechanism - unlock audio on first user interaction
  const unlockIOSAudio = useCallback(() => {
    try {
      // Check if we're on iOS Safari
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari =
        /Safari/.test(navigator.userAgent) &&
        !/Chrome/.test(navigator.userAgent);
      const isIOSSafari = isIOS && isSafari;

      if (isIOSSafari) {
        // Create a silent audio context to unlock audio
        const audioContext = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        if (audioContext.state === "suspended") {
          audioContext
            .resume()
            .then(() => {
              debugLog("iOS audio context unlocked on button click");
            })
            .catch((error) => {
              debugError("iOS audio context unlock failed:", error);
            });
        }

        // Also try to create a silent utterance to unlock speech synthesis
        try {
          const silentUtterance = new SpeechSynthesisUtterance("");
          silentUtterance.volume = 0;
          silentUtterance.rate = 0.1;
          window.speechSynthesis.speak(silentUtterance);
          debugLog("iOS speech synthesis unlocked with silent utterance");
        } catch (error) {
          debugError("iOS speech synthesis unlock failed:", error);
        }
      }
    } catch (error) {
      debugError("iOS audio unlock failed:", error);
    }
  }, []);

  // Disable when limit reached (quiet time or interaction limit)
  const limitReached = limitStatus?.canInteract === false;
  const isDisabled = limitReached;
  const disabledReason = limitReached
    ? (limitStatus?.isQuietTime
        ? t("robot.quietTimeAlert", "Quiet time")
        : t("robot.limitReachedAlert", "Interaction limit reached"))
    : "";
  const [inputText, setInputText] = useState("");

  // Get button title based on state
  const getButtonTitle = () => {
    if (isDisabled) return disabledReason;
    if (isCooldown) return t("buttons.cooldownMessage", "Please wait...");
    return undefined;
  };

  const toggleManualInput = () => {
    setManualInputOpen(!manualInputOpen);
  };

  const submitManualInput = () => {
    if (inputText.trim() && handleManualInput) {
      // Unlock iOS audio on first interaction
      unlockIOSAudio();

      handleManualInput(inputText);
      setInputText("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      submitManualInput();
    }
  };

  const handleListenClick = useCallback(() => {
    // Prevent clicking during cooldown (ending a conversation always works)
    if (isCooldown && !conversationActive) {
      return;
    }

    // Unlock iOS audio on first interaction
    unlockIOSAudio();

    // Trigger wake-up if robot is sleeping
    if (setWakeUpTrigger) {
      setWakeUpTrigger(Date.now());
    }

    // If we're currently listening, we're about to stop - set cooldown
    if (isListening) {
      setIsCooldown(true);
      // Clear cooldown after a short delay
      setTimeout(() => {
        setIsCooldown(false);
      }, 1000); // 1 second cooldown
    }

    handleListen();
  }, [unlockIOSAudio, setWakeUpTrigger, handleListen, isCooldown, isListening, conversationActive]);

  const handleActivityClick = useCallback(
    (topic: string) => {
      // Unlock iOS audio on first interaction
      unlockIOSAudio();

      // Trigger wake-up if robot is sleeping
      if (setWakeUpTrigger) {
        setWakeUpTrigger(Date.now());
      }
      handleActivityButton(topic);
    },
    [unlockIOSAudio, setWakeUpTrigger, handleActivityButton]
  );

  // Add keyboard event listener for space key
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInputFocused =
        activeElement &&
        (activeElement.tagName === "INPUT" ||
          activeElement.tagName === "TEXTAREA" ||
          activeElement.getAttribute("contenteditable") === "true");

      // During a hands-free conversation, Space or Escape always ends it,
      // even while Flor is thinking or speaking
      if (
        conversationActive &&
        !isInputFocused &&
        (event.code === "Space" || event.key === "Escape")
      ) {
        event.preventDefault();
        handleListen();
        return;
      }

      // Only trigger if space key is pressed, no input is focused, and not disabled
      // Allow both starting and stopping listening with space bar
      if (
        event.code === "Space" &&
        !isDisabled &&
        (!isProcessing || isListening) &&
        !isInputFocused &&
        !isCooldown
      ) {
        // Prevent default space behavior (page scroll)
        event.preventDefault();
        handleListenClick();
      }
    };

    // Add event listener
    document.addEventListener("keydown", handleKeyPress);

    // Cleanup
    return () => {
      document.removeEventListener("keydown", handleKeyPress);
    };
  }, [isDisabled, isProcessing, isListening, isCooldown, handleListenClick, conversationActive, handleListen]);

  return (
    <div className="mx-auto rounded-xl max-w-[736px] w-full px-2 sm:px-4">
      {/* Main Control Buttons - Larger and more prominent */}
      <div className="flex justify-center space-x-2 sm:space-x-3 mb-3">
        {/* Listen Button */}
        <Button
          className={`flex-1 ${
            isListening ? "bg-accent text-white" : "bg-primary text-white"
          } 
            px-3 sm:px-4 py-2 sm:py-3 rounded-xl shadow-lg flex items-center justify-center text-base sm:text-lg font-semibold transition-all`}
          onClick={handleListenClick}
          disabled={
            !conversationActive &&
            ((isProcessing && !isListening) ||
              !speechRecognitionSupported ||
              isDisabled ||
              isCooldown)
          }
          size="lg"
          title={getButtonTitle()}
        >
          <motion.div
            animate={
              isListening
                ? {
                    scale: [1, 1.3, 1],
                    color: ["#ffffff", "#ffee00", "#ffffff"],
                  }
                : {}
            }
            transition={{ repeat: Infinity, duration: 1 }}
            className="mr-3"
          >
            <Mic size={20} />
          </motion.div>
          {conversationActive ? (
            <>
              <span className="hidden sm:inline">
                {t("buttons.endConversation")} - {t("buttons.stopWithSpace")}
              </span>
              <span className="sm:hidden">{t("buttons.endConversation")}</span>
            </>
          ) : isListening ? (
            <>
              <span className="hidden sm:inline">
                {t("robot.listening")} - {t("buttons.stopWithSpace")}
              </span>
              <span className="sm:hidden">{t("robot.listening")}</span>
            </>
          ) : (
            <>
              <span className="hidden sm:inline">
                {t("buttons.listenWithSpace")}
              </span>
              <span className="sm:hidden">{t("buttons.listen")}</span>
            </>
          )}
        </Button>

        {/* Repeat Button - Only show when there's something to repeat */}
        {canRepeat && handleRepeat && (
          <Button
            variant="outline"
            className="bg-card/80 text-foreground hover:bg-card border-border/50 hover:border-border px-3 py-2 rounded-xl shadow-sm flex items-center justify-center transition-all"
            onClick={handleRepeat}
            disabled={isProcessing || isDisabled || (!isRealtimeActive && isListening)}
            size="lg"
            title={t("buttons.repeatLastResponse")}
          >
            <RotateCcw size={18} className="mr-1" />
            <span className="hidden sm:inline text-sm">
              {t("buttons.repeat")}
            </span>
          </Button>
        )}

        {/* See Button - Vision feature commented out for MVP */}
        {/* <Button
          className="flex-1 bg-secondary text-foreground px-8 py-6 rounded-2xl shadow-lg flex items-center justify-center text-lg font-semibold transition-all"
          onClick={handleSeeButton}
          disabled={isProcessing}
          size="lg"
        >
          <Eye className="mr-3" size={24} />
          {t("buttons.see")}
        </Button> */}
      </div>

      {/* Manual Text Input Toggle + Input - hidden for now (realtime-first; text chat TBD) */}
      {showTextInput && speechRecognitionSupported && (
        <div className="flex justify-center mb-3">
          <Button
            variant="ghost"
            className="text-muted-foreground flex items-center space-x-2 border border-muted rounded-lg text-sm"
            onClick={toggleManualInput}
            disabled={isProcessing || isDisabled}
            title={isDisabled ? disabledReason : undefined}
          >
            {manualInputOpen ? (
              <MessageCircle size={16} className="mr-2" />
            ) : (
              <Type size={16} className="mr-2" />
            )}
            {manualInputOpen
              ? t("buttons.hideTextInput")
              : t("buttons.useTextInput")}
          </Button>
        </div>
      )}

      {/* Manual Text Input Area */}
      {showTextInput && manualInputOpen && (
        <div className="flex items-center space-x-2 mb-3 bg-card rounded-lg p-2 border border-border shadow-sm">
          <Input
            placeholder={
              isDisabled ? disabledReason : t("placeholders.typeMessage")
            }
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyPress}
            className="flex-grow shadow-inner focus-visible:ring-primary"
            disabled={isProcessing || isDisabled}
          />
          <Button
            onClick={submitManualInput}
            disabled={isProcessing || !inputText.trim() || isDisabled}
            className="bg-primary hover:bg-primary/90"
            size="icon"
            title={isDisabled ? disabledReason : undefined}
          >
            <Send size={16} />
          </Button>
        </div>
      )}

      {/* Activity Buttons (presets: Animals, Science, Math, Stories) */}
      {showPresetButtons && (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
        <Button
          variant="outline"
          className="w-full h-8 sm:h-10 bg-card/80 text-foreground rounded-lg shadow hover:shadow-md transition-all 
            flex items-center justify-center space-x-1 sm:space-x-2 border border-accent/30 hover:border-accent"
          onClick={() => handleActivityClick("Animals")}
          disabled={isProcessing || isDisabled}
          title={isDisabled ? disabledReason : undefined}
        >
          <PawPrint className="text-amber-600" size={14} />
          <span className="text-xs sm:text-sm">{t("buttons.animals")}</span>
        </Button>

        <Button
          variant="outline"
          className="w-full h-8 sm:h-10 bg-card/80 text-foreground rounded-lg shadow hover:shadow-md transition-all 
            flex items-center justify-center space-x-1 sm:space-x-2 border border-primary/30 hover:border-primary"
          onClick={() => handleActivityClick("Science")}
          disabled={isProcessing || isDisabled}
          title={isDisabled ? disabledReason : undefined}
        >
          <Beaker className="text-primary" size={14} />
          <span className="text-xs sm:text-sm">{t("buttons.science")}</span>
        </Button>

        <Button
          variant="outline"
          className="w-full h-8 sm:h-10 bg-card/80 text-foreground rounded-lg shadow hover:shadow-md transition-all 
            flex items-center justify-center space-x-1 sm:space-x-2 border border-green-400/30 hover:border-green-400"
          onClick={() => handleActivityClick("Math")}
          disabled={isProcessing || isDisabled}
          title={isDisabled ? disabledReason : undefined}
        >
          <Calculator className="text-green-500" size={14} />
          <span className="text-xs sm:text-sm">{t("buttons.math")}</span>
        </Button>

        <Button
          variant="outline"
          className="w-full h-8 sm:h-10 bg-card/80 text-foreground rounded-lg shadow hover:shadow-md transition-all 
            flex items-center justify-center space-x-1 sm:space-x-2 border border-amber-400/30 hover:border-amber-400"
          onClick={() => handleActivityClick("Stories")}
          disabled={isProcessing || isDisabled}
          title={isDisabled ? disabledReason : undefined}
        >
          <BookOpen className="text-amber-500" size={14} />
          <span className="text-xs sm:text-sm">{t("buttons.stories")}</span>
        </Button>
      </div>
      )}
    </div>
  );
}
