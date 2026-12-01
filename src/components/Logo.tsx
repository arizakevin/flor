import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import LogoIcon from "./LogoIcon";
import { scrollToTop } from "@/lib/scrollUtils";

interface LogoProps {
  readonly variant?: "landing" | "auth" | "app";
  readonly className?: string;
  readonly onClick?: () => void;
}

export default function Logo({
  variant = "landing",
  className = "",
  onClick,
}: LogoProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogoClick = () => {
    if (onClick) {
      onClick();
      return;
    }

    if (variant === "app") {
      // Already in the app: the logo opens the landing page
      navigate("/home");
    } else {
      navigate("/");
    }
    scrollToTop({ delay: 100 });
  };

  const getLogoSize = () => {
    return "w-10 h-10";
  };

  const getTextSize = () => {
    return "text-3xl md:text-4xl";
  };

  const getTextColor = () => {
    return "text-primary-foreground";
  };

  const getSpacing = () => {
    return "space-x-2";
  };

  return (
    <button
      onClick={handleLogoClick}
      className={`flex items-center ${getSpacing()} hover:opacity-80 transition-opacity ${className}`}
    >
      <div
        className={`${getLogoSize()} bg-primary rounded-full flex items-center justify-center`}
      >
        <LogoIcon size="lg" />
      </div>
      <span className={`${getTextSize()} font-bold ${getTextColor()}`}>
        {t("appName")}
      </span>
    </button>
  );
}
