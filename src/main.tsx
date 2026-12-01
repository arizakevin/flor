import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./i18n"; // Import i18n initialization
import { ThemeColor } from "./lib/ThemeContext";
import { detectBrowserLanguage } from "./lib/browserLanguage";
import { debugLog } from "./lib/debugLog";

// Initialize theme from localStorage if available
const initializeTheme = () => {
  const savedTheme =
    localStorage.getItem("florThemeColor") ||
    localStorage.getItem("aiBuddyThemeColor");
  if (savedTheme && localStorage.getItem("aiBuddyThemeColor")) {
    // Migrate old key
    localStorage.setItem("florThemeColor", savedTheme);
    localStorage.removeItem("aiBuddyThemeColor");
  }

  // Valid theme colors
  const themeColors: Record<ThemeColor, string> = {
    red: "hsl(0 84% 60%)",
    orange: "hsl(30 96% 55%)",
    yellow: "hsl(60 100% 50%)",
    green: "hsl(150 76% 45%)",
    blue: "hsl(230 76% 59%)",
    indigo: "hsl(240 76% 59%)",
    purple: "hsl(280 76% 59%)",
    pink: "hsl(330 96% 65%)",
    teal: "hsl(180 76% 45%)",
    cyan: "hsl(180 100% 50%)",
  };

  // Check if saved theme is valid
  if (
    savedTheme &&
    (savedTheme === "red" ||
      savedTheme === "orange" ||
      savedTheme === "yellow" ||
      savedTheme === "green" ||
      savedTheme === "blue" ||
      savedTheme === "indigo" ||
      savedTheme === "purple" ||
      savedTheme === "pink" ||
      savedTheme === "teal" ||
      savedTheme === "cyan")
  ) {
    document.documentElement.style.setProperty(
      "--theme-primary",
      themeColors[savedTheme as ThemeColor]
    );
  } else {
    // Default to pink theme
    document.documentElement.style.setProperty(
      "--theme-primary",
      themeColors.pink
    );
  }
};

// Initialize language detection
const initializeLanguage = () => {
  const detected = detectBrowserLanguage();
  debugLog("Browser language detected:", detected);

  // Check if language is already set in preferences
  const savedPreferences = localStorage.getItem("preferences");
  if (savedPreferences) {
    try {
      const parsed = JSON.parse(savedPreferences);
      if (parsed.state?.language && parsed.state.language !== "en") {
        debugLog("Language already set by user:", parsed.state.language);
        return; // Don't override user's choice
      }
    } catch (e) {
      debugLog("Error parsing saved preferences:", e);
    }
  }

  // Set the detected language if it's Spanish and no language is set
  if (detected === "es") {
    debugLog("Setting language to Spanish");
    // We'll let the preferences store handle this when it initializes
  }
};

// Run initializations
initializeTheme();
initializeLanguage();

createRoot(document.getElementById("root")!).render(<App />);
