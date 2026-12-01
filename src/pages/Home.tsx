import Header from "@/components/Header";
import RobotCharacter from "@/components/RobotCharacter";
import InteractionArea from "@/components/InteractionArea";
import ProfileCompletionAlert from "@/components/ProfileCompletionAlert";
import { useSettingsMenu } from "@/components/SettingsMenu";
import IOSCompatibilityWarning from "@/components/IOSCompatibilityWarning";
import { useState, useEffect } from "react";
import { RobotExpression, RobotStatus } from "@/lib/types";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/lib/preferences";
import { debugLog } from "@/lib/debugLog";
import { useVoiceStore } from "@/stores/voiceStore";
import { engineReady, useAISettings } from "@/lib/ai/config";
import { useEngineChooser } from "@/lib/ai/chooserStore";
import { Button } from "@/components/ui/button";
import { Brain } from "lucide-react";

export default function Home() {
  const voiceState = useVoiceStore((s) => s.state);
  const isLiveMode = voiceState === "active";
  const { t, i18n, ready } = useTranslation();
  const preferences = usePreferences();
  const engineIsReady = useAISettings((s) => engineReady(s));
  const openChooser = useEngineChooser((s) => s.openChooser);
  const { openSettings } = useSettingsMenu();

  const [robotExpression, setRobotExpression] =
    useState<RobotExpression>("normal");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [robotStatus, setRobotStatus] = useState<RobotStatus>("idle");
  const [responseText, setResponseText] = useState<string>(
    t("robot.tapToWake", "Tap mic to wake Flor")
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSleeping, setIsSleeping] = useState(true);
  const [isWelcomeMessage, setIsWelcomeMessage] = useState(false);
  // Streaming state for welcome messages - moved to InteractionArea

  // Use direct state setters - debug logging handled by debugLog utility
  const setIsSleeingWithLogging = (value: boolean) => {
    debugLog(`🏠 setIsSleeping called with: ${value}`);
    setIsSleeping(value);
  };

  const setResponseTextWithLogging = (text: string) => {
    debugLog(`🏠 setResponseText called with: ${text.substring(0, 50)}...`);
    setResponseText(text);
  };

  const [wakeUpTrigger, setWakeUpTrigger] = useState(0);
  const [sleepTrigger, setSleepTrigger] = useState(0);

  // On mount: default to sleeping state with static prompt (Realtime-first mode)
  useEffect(() => {
    setIsSleeingWithLogging(true);
    setRobotExpression("sleeping");
    setResponseTextWithLogging(t("robot.tapToWake", "Tap mic to wake Flor"));
    setStatusMessage(t("robot.sleeping"));
    setRobotStatus("sleeping");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop speech immediately when TTS is disabled (mute button clicked)
  useEffect(() => {
    if (
      !preferences.enableTTS &&
      window.speechSynthesis &&
      window.speechSynthesis.speaking
    ) {
      debugLog("🔇 TTS disabled in Home - stopping ongoing speech");
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [preferences.enableTTS]);

  // URL parameters for settings are now handled by SettingsMenu component

  // Test function to toggle sleeping state - commented out for production
  // const testSleeping = () => {
  //   if (isSleeping) {
  //     debugLog("Testing wake up - setting to false");
  //     setIsSleeping(false);
  //     setRobotStatus("idle");
  //     setStatusMessage(t("robot.ready"));
  //   } else {
  //     debugLog("Testing sleeping state - setting to true");
  //     setIsSleeping(true);
  //     setRobotStatus("sleeping");
  //     setStatusMessage(t("robot.sleeping"));
  //   }
  // };

  // Update text when language changes (but don't override welcome message)
  useEffect(() => {
    setStatusMessage(t("robot.ready"));
    // Only set default welcome text if no custom response text is already set
    // This prevents overriding the personalized welcome message or loading text
    setResponseText((currentText) => {
      // If there's already a substantial message (welcome message), keep it
      if (currentText && currentText.length > 50) {
        return currentText;
      }
      // If it's the loading welcome message, keep it (don't override with default welcome)
      if (
        currentText?.includes(t("loading.welcomeMessage", "Flor is waking up"))
      ) {
        return currentText;
      }
      // Otherwise, set the default welcome
      return t("welcome");
    });
  }, [t, i18n.language]);

  // Track robot state changes for AI context
  useEffect(() => {
    preferences.updateRobotState(robotStatus);
  }, [robotStatus]); // Remove preferences from dependencies to prevent infinite loop

  // Cancel any ongoing TTS when component unmounts or user navigates away
  useEffect(() => {
    return () => {
      // Cancel any ongoing speech synthesis when component unmounts
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Show loading while translations are loading
  if (!ready) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header variant="app" />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            <span className="text-muted-foreground">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen flex flex-col">
      {!isLiveMode && <Header variant="app" />}

      <div className={`flex-1 flex flex-col ${isLiveMode ? "justify-center min-h-0" : ""}`}>
        <div className={`max-w-[736px] w-full mx-auto px-2 sm:px-4 py-2 sm:py-4 flex flex-col items-center ${isLiveMode ? "" : "flex-1"}`}>
          <main className={`w-full flex flex-col items-center relative ${isLiveMode ? "" : "flex-1"}`}>
            {!isLiveMode && (
              <div className="w-full max-w-[736px] mx-auto mb-4 sm:mb-6">
                <ProfileCompletionAlert
                  onOpenSettings={() => openSettings("general")}
                />
              </div>
            )}

            {/* Robot */}
            <div className="mb-2 sm:mb-4">
              <RobotCharacter
                expression={robotExpression}
                statusMessage={statusMessage}
                status={robotStatus}
                isSpeaking={isSpeaking}
                isSleeping={isSleeping}
                setRobotExpression={setRobotExpression}
                wakeUpTrigger={wakeUpTrigger}
                sleepTrigger={sleepTrigger}
                robotColor={preferences.favoriteColor}
              />
            </div>

            {/* Until a parent picks an engine, Flor only greets statically */}
            {!engineIsReady && !isLiveMode && (
              <div className="flex justify-center mt-2">
                <Button variant="outline" size="sm" onClick={openChooser}>
                  <Brain className="w-4 h-4 mr-2" />
                  {t("engine.parentButton")}
                </Button>
              </div>
            )}

            {/* Interaction area */}
            <div className="w-full mt-6">
              <InteractionArea
                responseText={responseText}
                setResponseText={setResponseTextWithLogging}
                setRobotExpression={setRobotExpression}
                setStatusMessage={setStatusMessage}
                setRobotStatus={setRobotStatus}
                setIsSpeaking={setIsSpeaking}
                setIsSleeping={setIsSleeping}
                isSleeping={isSleeping}
                robotStatus={robotStatus}
                wakeUpTrigger={wakeUpTrigger}
                setWakeUpTrigger={setWakeUpTrigger}
                isWelcomeMessage={isWelcomeMessage}
              />
            </div>
          </main>
        </div>

        {!isLiveMode && (
          <div className="container mx-auto px-4 py-4 text-center">
            <p className="text-muted-foreground text-sm">
              {t("footer.madeWith")}
            </p>
          </div>
        )}
      </div>

      {/* Settings are now handled by SettingsMenu component */}

      {/* iOS Compatibility Warning */}
      <IOSCompatibilityWarning />

    </div>
  );
}
