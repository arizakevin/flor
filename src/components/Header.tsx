import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";
import { Button } from "./ui/button";
import { Info } from "lucide-react";
import SettingsMenu from "./SettingsMenu";
import { InfoDialog } from "./InfoDialog";
import MuteButton from "./MuteButton";
import { getStartedPath } from "@/lib/onboarding";

interface AppHeaderProps {
  readonly variant?: "landing" | "auth" | "app";
  readonly showLanguageSwitcher?: boolean;
  readonly showGetStarted?: boolean;
  readonly onGetStarted?: () => void;
  readonly className?: string;
}

export default function AppHeader({
  variant = "landing",
  showLanguageSwitcher = true,
  showGetStarted = true,
  onGetStarted,
  className = "",
}: AppHeaderProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [infoOpen, setInfoOpen] = useState(false);

  const handleGetStarted = () => {
    if (onGetStarted) {
      onGetStarted();
    } else {
      navigate(getStartedPath());
    }
  };

  // App variant header
  if (variant === "app") {
    return (
      <>
        <header className={`w-full ${className}`}>
          {/* Main header row */}
          <div className="flex justify-between items-center container mx-auto px-4 py-6">
            <div className="flex items-center">
              <Logo variant="app" />
            </div>

            <div className="flex items-center space-x-3">
              <MuteButton />
              <button
                className="bg-card rounded-full p-2 shadow-sm hover:shadow-md transition-all border border-border"
                onClick={() => setInfoOpen(true)}
                title={t("info.aboutFlor")}
              >
                <Info className="text-foreground" size={24} />
              </button>
              <SettingsMenu />
            </div>
          </div>


        </header>
        <InfoDialog isOpen={infoOpen} onClose={() => setInfoOpen(false)} />
      </>
    );
  }

  // Landing and auth variants
  return (
    <header
      className={`w-full flex justify-between items-center container mx-auto px-6 py-6 ${className}`}
    >
      <div className="flex items-center">
        <Logo variant={variant} />
      </div>

      <div className="flex items-center space-x-3">
        {/* Language switcher */}
        {showLanguageSwitcher && (
          <LanguageSwitcher
            variant="outline"
            size="sm"
            className="bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all duration-200"
          />
        )}

        {/* Show "Comenzar" button only on landing page, not on pricing/success/cancel pages */}
        {showGetStarted && (
          <Button
            variant="outline"
            size="sm"
            className="hidden sm:flex bg-white/10 backdrop-blur-sm border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all duration-200 font-medium"
            onClick={handleGetStarted}
          >
            {t("landing.getStarted")}
          </Button>
        )}

      </div>
    </header>
  );
}
