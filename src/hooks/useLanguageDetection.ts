import { useEffect } from "react";
import { usePreferences } from "@/lib/preferences";
import { detectBrowserLanguage } from "@/lib/browserLanguage";
import { debugLog } from "@/lib/debugLog";

/**
 * Hook to detect and set browser language on first use
 * Only sets language if it's still the default English
 */
export function useLanguageDetection() {
  const preferences = usePreferences();

  useEffect(() => {
    // Always detect browser language on first load
    const detected = detectBrowserLanguage();
    debugLog("Browser language detected:", detected);
    debugLog("Current app language:", preferences.language);

    // Only set if language is still the default English
    if (preferences.language === "en" && detected === "es") {
      debugLog("Setting language to Spanish");
      preferences.setState({ language: detected });
    }
  }, []); // Run only once on mount

  // Also run when preferences change (in case language was reset)
  useEffect(() => {
    if (preferences.language === "en") {
      const detected = detectBrowserLanguage();
      if (detected === "es") {
        debugLog("Language was reset to English, detecting Spanish again");
        preferences.setState({ language: detected });
      }
    }
  }, [preferences.language]);
}
