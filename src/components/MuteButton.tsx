import React from "react";
import { Button } from "./ui/button";
import { Volume2, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/lib/preferences";
import { debugLog } from "@/lib/debugLog";

interface MuteButtonProps {
  className?: string;
}

export default function MuteButton({ className = "" }: MuteButtonProps) {
  const { t } = useTranslation();
  const preferences = usePreferences();

  const isMuted = !preferences.enableTTS;

  const toggleMute = () => {
    const newMuteState = !preferences.enableTTS;
    
    // If muting (disabling TTS), stop any ongoing speech immediately
    if (newMuteState && window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      debugLog("🔇 Mute button clicked - stopping ongoing speech");
    }
    
    preferences.setState((state) => ({
      ...state,
      enableTTS: !state.enableTTS,
    }));
  };

  return (
    <button
      className={`bg-card rounded-full p-2 shadow-sm hover:shadow-md transition-all border border-border ${className}`}
      onClick={toggleMute}
      title={
        isMuted
          ? t("audio.unmute", "Unmute Flor")
          : t("audio.mute", "Mute Flor")
      }
    >
      {isMuted ? (
        <VolumeX className="text-muted-foreground" size={24} />
      ) : (
        <Volume2 className="text-foreground" size={24} />
      )}
    </button>
  );
}
