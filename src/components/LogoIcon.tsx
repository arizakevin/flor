import React from "react";
import { Flower } from "lucide-react";

interface LogoIconProps {
  readonly size?: "sm" | "md" | "lg";
  readonly className?: string;
}

export default function LogoIcon({ size = "md", className = "" }: LogoIconProps) {
  const getSizeClasses = () => {
    switch (size) {
      case "sm":
        return "w-6 h-6";
      case "md":
        return "w-8 h-8";
      case "lg":
        return "w-10 h-10";
      default:
        return "w-8 h-8";
    }
  };

  const getIconSize = () => {
    switch (size) {
      case "sm":
        return 16;
      case "md":
        return 20;
      case "lg":
        return 24;
      default:
        return 20;
    }
  };

  return (
    <div
      className={`${getSizeClasses()} bg-primary rounded-full flex items-center justify-center ${className}`}
    >
      <Flower className="text-white" size={getIconSize()} />
    </div>
  );
}
