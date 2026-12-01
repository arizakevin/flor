import { useCallback } from "react";
import { confettiService, ConfettiType } from "@/lib/confettiService";
import { usePreferences } from "@/lib/preferences";

export function useConfetti() {
  const preferences = usePreferences();

  const triggerConfetti = useCallback(
    (type: ConfettiType = "celebration") => {
      confettiService.triggerConfetti(type);
    },
    []
  );

  const triggerConfettiFromElement = useCallback(
    (element: HTMLElement, type: ConfettiType = "celebration") => {
      confettiService.triggerConfettiFromElement(element, type);
    },
    []
  );

  const triggerMultiPointConfetti = useCallback(
    (type: ConfettiType = "celebration") => {
      confettiService.triggerMultiPointConfetti(type);
    },
    []
  );

  const triggerConfettiCannon = useCallback(
    (type: ConfettiType = "celebration") => {
      confettiService.triggerConfettiCannon(type);
    },
    []
  );

  return {
    triggerConfetti,
    triggerConfettiFromElement,
    triggerMultiPointConfetti,
    triggerConfettiCannon,
    isEnabled: true, // Always enabled
  };
}

export default useConfetti;
