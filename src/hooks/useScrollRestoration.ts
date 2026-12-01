import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

interface ScrollPosition {
  x: number;
  y: number;
}

interface ScrollRestorationOptions {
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

const SCROLL_POSITIONS_KEY = "flor_scroll_positions";
const SCROLL_HISTORY_KEY = "flor_scroll_history";
const EXPLICIT_NAVIGATION_KEY = "flor_explicit_navigation";

export function useScrollRestoration(options: ScrollRestorationOptions = {}) {
  const {
    restoreOnBackForward = true,
    scrollToTopOnNewPage = true,
    scrollDelay = 0,
    behavior = "smooth",
  } = options;

  const location = useLocation();
  const isInitialMount = useRef(true);
  const previousLocation = useRef<string | null>(null);

  // Get scroll positions from sessionStorage
  const getScrollPositions = (): Record<string, ScrollPosition> => {
    try {
      const stored = sessionStorage.getItem(SCROLL_POSITIONS_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  };

  // Save scroll positions to sessionStorage
  const saveScrollPositions = (positions: Record<string, ScrollPosition>) => {
    try {
      sessionStorage.setItem(SCROLL_POSITIONS_KEY, JSON.stringify(positions));
    } catch (error) {
      console.warn("Failed to save scroll positions:", error);
    }
  };

  // Get scroll history from sessionStorage
  const getScrollHistory = (): string[] => {
    try {
      const stored = sessionStorage.getItem(SCROLL_HISTORY_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  };

  // Save scroll history to sessionStorage
  const saveScrollHistory = (history: string[]) => {
    try {
      sessionStorage.setItem(SCROLL_HISTORY_KEY, JSON.stringify(history));
    } catch (error) {
      console.warn("Failed to save scroll history:", error);
    }
  };

  // Mark explicit navigation (should go to top)
  const markExplicitNavigation = (path: string) => {
    try {
      sessionStorage.setItem(EXPLICIT_NAVIGATION_KEY, path);
    } catch (error) {
      console.warn("Failed to mark explicit navigation:", error);
    }
  };

  // Check if this is explicit navigation
  const isExplicitNavigation = (path: string) => {
    try {
      const stored = sessionStorage.getItem(EXPLICIT_NAVIGATION_KEY);
      if (stored === path) {
        sessionStorage.removeItem(EXPLICIT_NAVIGATION_KEY);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Save current scroll position
  const saveCurrentScrollPosition = () => {
    const currentPath = location.pathname + location.search;
    const positions = getScrollPositions();

    positions[currentPath] = {
      x: window.scrollX,
      y: window.scrollY,
    };

    saveScrollPositions(positions);
  };

  // Restore scroll position for a given path
  const restoreScrollPosition = (path: string) => {
    const positions = getScrollPositions();
    const position = positions[path];

    if (position) {
      const scrollToPosition = () => {
        window.scrollTo({
          left: position.x,
          top: position.y,
          behavior: behavior,
        });
      };

      if (scrollDelay > 0) {
        setTimeout(scrollToPosition, scrollDelay);
      } else {
        scrollToPosition();
      }
    }
  };

  // Scroll to top
  const scrollToTop = () => {
    const scrollToTopAction = () => {
      window.scrollTo({
        left: 0,
        top: 0,
        behavior: behavior,
      });
    };

    if (scrollDelay > 0) {
      setTimeout(scrollToTopAction, scrollDelay);
    } else {
      scrollToTopAction();
    }
  };

  // Check if this is a back/forward navigation
  const isBackForwardNavigation = () => {
    if (!restoreOnBackForward) return false;

    const history = getScrollHistory();
    const currentPath = location.pathname + location.search;

    // If current path is in history and not the last one, it's likely back/forward
    const currentIndex = history.indexOf(currentPath);
    return currentIndex !== -1 && currentIndex < history.length - 1;
  };

  // Handle hash navigation
  const handleHashNavigation = (hash: string) => {
    if (!hash) return;

    const element = document.getElementById(hash.substring(1)); // Remove # from hash
    if (element) {
      const scrollToElement = () => {
        element.scrollIntoView({ behavior: "smooth" });
      };

      if (scrollDelay > 0) {
        setTimeout(scrollToElement, scrollDelay);
      } else {
        scrollToElement();
      }
    }
  };

  // Main effect for scroll restoration
  useEffect(() => {
    const currentPath = location.pathname + location.search;
    const currentHash = location.hash;

    // Skip initial mount
    if (isInitialMount.current) {
      isInitialMount.current = false;
      previousLocation.current = currentPath;

      // Handle hash navigation on initial mount
      if (currentHash) {
        handleHashNavigation(currentHash);
      } else if (scrollToTopOnNewPage) {
        // Always scroll to top on initial mount if no hash
        scrollToTop();
      }
      return;
    }

    // Save previous page scroll position before navigation
    if (previousLocation.current && previousLocation.current !== currentPath) {
      saveCurrentScrollPosition();
    }

    // Handle hash navigation
    if (currentHash) {
      handleHashNavigation(currentHash);
    } else {
      // Determine scroll behavior for non-hash navigation
      if (isExplicitNavigation(currentPath)) {
        // Explicit navigation should always go to top
        scrollToTop();
      } else if (isBackForwardNavigation()) {
        // Restore scroll position for back/forward navigation
        restoreScrollPosition(currentPath);
      } else if (scrollToTopOnNewPage) {
        // Scroll to top for new page navigation
        scrollToTop();
      }
    }

    // Update history
    const history = getScrollHistory();
    if (!history.includes(currentPath)) {
      history.push(currentPath);
      // Keep only last 50 entries to prevent storage bloat
      if (history.length > 50) {
        history.splice(0, history.length - 50);
      }
      saveScrollHistory(history);
    }

    previousLocation.current = currentPath;
  }, [location.pathname, location.search]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Save current scroll position before component unmounts
      saveCurrentScrollPosition();
    };
  }, []);

  return {
    saveCurrentScrollPosition,
    restoreScrollPosition,
    scrollToTop,
    markExplicitNavigation,
  };
}

// Hook for manual scroll control
export function useScrollToTop() {
  const scrollToTop = (delay = 0, behavior: ScrollBehavior = "smooth") => {
    const scrollAction = () => {
      window.scrollTo({
        left: 0,
        top: 0,
        behavior,
      });
    };

    if (delay > 0) {
      setTimeout(scrollAction, delay);
    } else {
      scrollAction();
    }
  };

  return { scrollToTop };
}
