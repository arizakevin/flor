import React, { useState, useEffect } from "react";
import { ChevronUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { scrollToTop } from "@/lib/scrollUtils";

/**
 * Floating scroll-to-top button that appears when user scrolls down
 * Positioned at bottom-right with subtle transparency and smooth animations
 */
export function ScrollToTopButton() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      // Show button when user scrolls down more than 300px
      if (window.scrollY > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    // Add scroll event listener
    window.addEventListener("scroll", toggleVisibility);

    // Cleanup
    return () => {
      window.removeEventListener("scroll", toggleVisibility);
    };
  }, []);

  const handleScrollToTop = () => {
    scrollToTop({ behavior: "smooth" });
  };

  if (!isVisible) {
    return null;
  }

  return (
    <button
      onClick={handleScrollToTop}
      className="fixed bottom-6 right-6 z-50 bg-primary/80 hover:bg-primary text-primary-foreground rounded-full p-3 shadow-lg hover:shadow-xl transition-all duration-300 ease-in-out backdrop-blur-sm border border-primary/20 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2"
      aria-label={t("scrollToTop.ariaLabel")}
      title={t("scrollToTop.title")}
    >
      <ChevronUp className="h-5 w-5" />
    </button>
  );
}

export default ScrollToTopButton;
