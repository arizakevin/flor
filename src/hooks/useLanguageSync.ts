import { useEffect } from "react";
import { usePreferences } from "@/lib/preferences";
import i18n from "@/i18n";
import { debugLog, debugError } from "@/lib/debugLog";

/**
 * Hook to sync language changes from preferences store to i18n system
 * This ensures that when language is restored from cloud sync, the UI actually changes language
 */
export function useLanguageSync() {
  const preferences = usePreferences();

  useEffect(() => {
    if (preferences.language && i18n.language !== preferences.language) {
      debugLog("🔄 Syncing language change:", {
        current: i18n.language,
        new: preferences.language,
      });

      i18n.changeLanguage(preferences.language).catch((error) => {
        debugError("Failed to change language:", error);
      });
    }
  }, [preferences.language]);
}
