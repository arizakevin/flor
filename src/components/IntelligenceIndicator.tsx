import React from "react";
import { Badge } from "@/components/ui/badge";
import {
  intelligenceService,
  IntelligenceLevel,
} from "@/lib/intelligenceService";
import { useTranslation } from "react-i18next";

interface IntelligenceIndicatorProps {
  intelligenceLevel?: IntelligenceLevel;
  showDetails?: boolean;
  className?: string;
}

export const IntelligenceIndicator: React.FC<IntelligenceIndicatorProps> = ({
  intelligenceLevel,
  showDetails = false,
  className = "",
}) => {
  const { t } = useTranslation();
  const level = intelligenceLevel || intelligenceService.getIntelligenceLevel();

  const getLevelColor = (level: IntelligenceLevel["level"]) => {
    switch (level) {
      case "beginner":
        return "bg-green-100 text-green-800 border-green-200";
      case "intermediate":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "advanced":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "expert":
        return "bg-orange-100 text-orange-800 border-orange-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getLevelIcon = (level: IntelligenceLevel["level"]) => {
    switch (level) {
      case "beginner":
        return "🌱";
      case "intermediate":
        return "🌿";
      case "advanced":
        return "🌳";
      case "expert":
        return "🏆";
      default:
        return "❓";
    }
  };

  const getLevelDescription = (level: IntelligenceLevel["level"]) => {
    switch (level) {
      case "beginner":
        return t("intelligence.beginner");
      case "intermediate":
        return t("intelligence.intermediate");
      case "advanced":
        return t("intelligence.advanced");
      case "expert":
        return t("intelligence.expert");
      default:
        return t("intelligence.unknown");
    }
  };

  if (!showDetails) {
    return (
      <div className={`flex items-center space-x-1 ${className}`}>
        <span className="text-xs">{getLevelIcon(level.level)}</span>
        <Badge
          variant="outline"
          className={`text-xs ${getLevelColor(level.level)}`}
        >
          {getLevelDescription(level.level)}
        </Badge>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center space-x-2">
        <span className="text-sm">{getLevelIcon(level.level)}</span>
        <Badge variant="outline" className={`${getLevelColor(level.level)}`}>
          {getLevelDescription(level.level)}
        </Badge>
        <span className="text-sm text-muted-foreground">
          {Math.round(level.score)}/100
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{t("intelligence.confidence")}</span>
          <span>{Math.round(level.confidence * 100)}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-1.5">
          <div
            className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${level.confidence * 100}%` }}
          />
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        {t("intelligence.interactions", { count: level.totalInteractions })}
      </div>
    </div>
  );
};

export default IntelligenceIndicator;
