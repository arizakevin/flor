/**
 * Utility functions for scroll management
 * Use these when you need manual scroll control beyond the automatic restoration
 */

export interface ScrollOptions {
  /** Scroll behavior */
  behavior?: ScrollBehavior;
  /** Delay before scrolling (useful for animations) */
  delay?: number;
  /** X position to scroll to */
  x?: number;
  /** Y position to scroll to */
  y?: number;
}

/**
 * Scroll to a specific position with optional delay
 */
export function scrollToPosition(options: ScrollOptions = {}) {
  const { behavior = "smooth", delay = 0, x = 0, y = 0 } = options;

  const scrollAction = () => {
    window.scrollTo({
      left: x,
      top: y,
      behavior,
    });
  };

  if (delay > 0) {
    setTimeout(scrollAction, delay);
  } else {
    scrollAction();
  }
}

/**
 * Scroll to top of the page
 */
export function scrollToTop(options: Omit<ScrollOptions, "x" | "y"> = {}) {
  scrollToPosition({
    ...options,
    x: 0,
    y: 0,
  });
}

/**
 * Scroll to bottom of the page
 */
export function scrollToBottom(options: Omit<ScrollOptions, "x" | "y"> = {}) {
  scrollToPosition({
    ...options,
    x: 0,
    y: document.documentElement.scrollHeight,
  });
}

/**
 * Scroll to a specific element
 */
export function scrollToElement(
  element: HTMLElement | string,
  options: Omit<ScrollOptions, "x" | "y"> = {}
) {
  const targetElement =
    typeof element === "string"
      ? (document.querySelector(element) as HTMLElement)
      : element;

  if (!targetElement) {
    console.warn("Element not found for scrolling:", element);
    return;
  }

  const { behavior = "smooth", delay = 0 } = options;

  const scrollAction = () => {
    targetElement.scrollIntoView({
      behavior,
      block: "start",
      inline: "nearest",
    });
  };

  if (delay > 0) {
    setTimeout(scrollAction, delay);
  } else {
    scrollAction();
  }
}

/**
 * Get current scroll position
 */
export function getScrollPosition(): { x: number; y: number } {
  return {
    x: window.scrollX,
    y: window.scrollY,
  };
}

/**
 * Check if user is at the top of the page
 */
export function isAtTop(threshold = 10): boolean {
  return window.scrollY <= threshold;
}

/**
 * Check if user is at the bottom of the page
 */
export function isAtBottom(threshold = 10): boolean {
  return (
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - threshold
  );
}
