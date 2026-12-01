import { Button } from "@/components/ui/button";
import { User, Calendar, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/lib/preferences";
import { useTheme, themeColors } from "@/lib/ThemeContext";
import { useState } from "react";

interface ProfileCompletionAlertProps {
  onOpenSettings: () => void;
}

export default function ProfileCompletionAlert({
  onOpenSettings,
}: ProfileCompletionAlertProps) {
  const { t, ready } = useTranslation();
  const preferences = usePreferences();
  const { themeColor } = useTheme();
  const [isDismissed, setIsDismissed] = useState(false);

  // Check if profile completion is required based on user preferences
  const isProfileCompletionRequired = preferences.isProfileCompletionRequired();
  const missingFields = preferences.getMissingProfileFields();

  // Don't show if translations are not ready
  if (!ready) {
    return null;
  }

  // Don't show if profile completion is not required or if dismissed
  if (!isProfileCompletionRequired || isDismissed) {
    return null;
  }

  const getMissingItems = () => {
    const items = [];
    if (missingFields.includes("name")) {
      items.push({
        icon: User,
        text: t("profile.missingName"),
        field: "name",
      });
    }
    if (missingFields.includes("dateOfBirth")) {
      items.push({
        icon: Calendar,
        text: t("profile.missingDateOfBirth"),
        field: "dateOfBirth",
      });
    }
    return items;
  };

  const missingItems = getMissingItems();

  return (
    <div className="mb-4 sm:mb-6 bg-gradient-to-r from-blue-50 to-pink-50 border border-blue-200 rounded-2xl p-4 sm:p-6 shadow-lg relative w-full max-w-[736px] mx-auto">
      <button
        onClick={() => setIsDismissed(true)}
        className="absolute top-3 right-3 sm:top-4 sm:right-4 text-gray-400 hover:text-gray-600 transition-colors"
        aria-label={t("profile.dismissAlert")}
      >
        <X className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>

      <div className="space-y-3 sm:space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-gray-800 mb-2">
            {t("profile.completionRecommended")}
          </h3>

          <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
            {t("profile.completionDescription")}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
          <div className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
            {missingItems.map((item, index) => {
              const IconComponent = item.icon;
              return (
                <div key={index} className="flex items-center space-x-2">
                  <div className="bg-white rounded-full p-2 shadow-sm">
                    <IconComponent
                      className="h-4 w-4"
                      style={{ color: themeColors[themeColor] }}
                    />
                  </div>
                  <span className="text-gray-700 font-medium text-sm">
                    {item.text}
                  </span>
                </div>
              );
            })}
          </div>

          <Button
            onClick={onOpenSettings}
            className="w-full sm:w-auto text-white font-semibold px-4 sm:px-6 py-2 sm:py-3 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 transform hover:scale-105"
            style={{
              background: `linear-gradient(to right, ${themeColors[themeColor]}, ${themeColors[themeColor]}CC)`,
            }}
            size="sm"
          >
            {t("profile.completeProfile")}
          </Button>
        </div>
      </div>
    </div>
  );
}
