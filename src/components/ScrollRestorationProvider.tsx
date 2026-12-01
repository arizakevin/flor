import React, { createContext, useContext } from "react";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

interface ScrollRestorationContextType {
  markExplicitNavigation: (path: string) => void;
}

const ScrollRestorationContext =
  createContext<ScrollRestorationContextType | null>(null);

export const useScrollRestorationContext = () => {
  const context = useContext(ScrollRestorationContext);
  if (!context) {
    throw new Error(
      "useScrollRestorationContext must be used within ScrollRestorationProvider"
    );
  }
  return context;
};

interface ScrollRestorationProviderProps {
  children: React.ReactNode;
  /**
   * Whether to restore scroll position on back/forward navigation
   * @default true
   */
  restoreOnBackForward?: boolean;

  /**
   * Whether to scroll to top on new page navigation
   * @default true
   */
  scrollToTopOnNewPage?: boolean;

  /**
   * Delay before scrolling (useful for animations)
   * @default 0
   */
  scrollDelay?: number;

  /**
   * Scroll behavior
   * @default 'smooth'
   */
  behavior?: ScrollBehavior;
}

export function ScrollRestorationProvider({
  children,
  restoreOnBackForward = true,
  scrollToTopOnNewPage = true,
  scrollDelay = 0,
  behavior = "smooth",
}: ScrollRestorationProviderProps) {
  // This hook handles all scroll restoration logic
  const { markExplicitNavigation } = useScrollRestoration({
    restoreOnBackForward,
    scrollToTopOnNewPage,
    scrollDelay,
    behavior,
  });

  return (
    <ScrollRestorationContext.Provider value={{ markExplicitNavigation }}>
      {children}
    </ScrollRestorationContext.Provider>
  );
}

export default ScrollRestorationProvider;
