import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useMemo,
} from "react";

// Define available themes in rainbow hierarchy (ROYGBIV + additional colors)
export type ThemeColor =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "indigo"
  | "purple"
  | "pink"
  | "teal"
  | "cyan";

interface ThemeContextType {
  themeColor: ThemeColor;
  setThemeColor: (color: ThemeColor) => void;
}

// Create the context
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// Theme color values in HSL format (rainbow hierarchy)
export const themeColors: Record<ThemeColor, string> = {
  red: "hsl(0 84% 60%)",
  orange: "hsl(30 96% 55%)",
  yellow: "hsl(60 100% 50%)",
  green: "hsl(150 76% 45%)",
  blue: "hsl(230 76% 59%)",
  indigo: "hsl(240 76% 59%)",
  purple: "hsl(280 76% 59%)",
  pink: "hsl(330 96% 65%)", // Default robot / theme accent
  teal: "hsl(180 76% 45%)",
  cyan: "hsl(180 100% 50%)",
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Get saved theme from localStorage or use default
  const [themeColor, setThemeColor] = useState<ThemeColor>(() => {
    try {
      const savedTheme = localStorage.getItem("florThemeColor") || localStorage.getItem("aiBuddyThemeColor");
      if (savedTheme && localStorage.getItem("aiBuddyThemeColor")) {
        // Migrate old key
        localStorage.setItem("florThemeColor", savedTheme);
        localStorage.removeItem("aiBuddyThemeColor");
      }
      return (savedTheme as ThemeColor) || "pink";
    } catch (error) {
      console.warn("Error accessing localStorage:", error);
      return "pink";
    }
  });

  // Apply theme color whenever it changes
  useEffect(() => {
    try {
      // Save to localStorage
      localStorage.setItem("florThemeColor", themeColor);

      // Update theme.json values by updating CSS variables
      document.documentElement.style.setProperty(
        "--theme-primary",
        themeColors[themeColor]
      );

      // Optional: you could send theme data to server to update theme.json
      // but for now we'll just use CSS variables
    } catch (error) {
      console.warn("Error applying theme:", error);
    }
  }, [themeColor]);

  const contextValue = useMemo(
    () => ({ themeColor, setThemeColor }),
    [themeColor]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

// Custom hook to use the theme context
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
