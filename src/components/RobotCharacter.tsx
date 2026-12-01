import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { RobotExpression, RobotStatus } from "@/lib/types";
import { audioEffects } from "@/lib/audioEffects";
import { usePreferences } from "@/lib/preferences";
import { debugLog } from "@/lib/debugLog";

// Color mapping for robot body colors with simple two-stop gradient (rainbow hierarchy)
const robotColorMap: Record<string, string> = {
  red: "from-red-400 to-red-500",
  orange: "from-orange-400 to-orange-500",
  yellow: "from-yellow-400 to-yellow-500",
  green: "from-green-400 to-green-500",
  blue: "from-blue-400 to-blue-500",
  indigo: "from-indigo-400 to-indigo-500",
  purple: "from-purple-400 to-purple-500",
  pink: "from-pink-400 to-pink-500", // Default robot accent
  teal: "from-teal-400 to-teal-500",
  cyan: "from-cyan-400 to-cyan-500",
};

interface RobotCharacterProps {
  readonly expression?: RobotExpression;
  readonly statusMessage: string;
  readonly status: RobotStatus;
  readonly isSpeaking?: boolean;
  readonly isSleeping?: boolean;
  readonly setRobotExpression: (expression: RobotExpression) => void;
  readonly wakeUpTrigger?: number; // Trigger to wake up the robot
  readonly sleepTrigger?: number; // Trigger to sleep the robot
  readonly disableAudio?: boolean; // Disable audio effects (for landing page)
  readonly alwaysSmile?: boolean; // Always show smile (for landing page)
  readonly robotColor?: string; // Robot body color (defaults to pink)
}

// Personality traits that influence behavior
interface PersonalityState {
  energy: number; // 0-1: How energetic the robot is
  curiosity: number; // 0-1: How likely to look around
  happiness: number; // 0-1: How likely to show happy expressions
  attentiveness: number; // 0-1: How focused on user/events
  name: string; // Robot's display name
  creator: string; // Robot's creator (shown in a11y label)
}

export default function RobotCharacter({
  expression,
  statusMessage,
  status,
  isSpeaking: externalIsSpeaking,
  isSleeping: externalIsSleeping,
  setRobotExpression,
  wakeUpTrigger,
  sleepTrigger,
  disableAudio = false,
  alwaysSmile = false,
  robotColor = "pink", // Default to pink
}: RobotCharacterProps) {
  const preferences = usePreferences();
  const [eyeVariant, setEyeVariant] = useState({});
  const [mouthVariant, setMouthVariant] = useState({});
  const robotRef = useRef<HTMLDivElement>(null);
  const [eyePosition, setEyePosition] = useState({ x: 0, y: 0 });
  const [localIsSpeaking, setLocalIsSpeaking] = useState(false);
  const lastMouseMoveTimeRef = useRef<number>(Date.now());

  // Add personality state including robot's identity
  const [personality, setPersonality] = useState<PersonalityState>({
    energy: 0.7,
    curiosity: 0.8,
    happiness: 0.6,
    attentiveness: 0.9,
    name: "Flor",
    creator: "Kevin",
  });

  // Track user interaction patterns
  const lastInteractionTimeRef = useRef(Date.now());
  const interactionCountRef = useRef(0);

  // Use external sleeping state
  const isSleeping = externalIsSleeping ?? false;
  const lastActivityRef = useRef<number>(Date.now());

  // Debug logging for sleeping state - commented out to reduce re-renders
  // console.log(
  //   "RobotCharacter - isSleeping:",
  //   isSleeping,
  //   "externalIsSleeping:",
  //   externalIsSleeping
  // );

  // Determine if speaking from external prop or local state (fallback)
  const isSpeaking = externalIsSpeaking ?? localIsSpeaking;

  // Get current expression based on sleeping state
  const currentExpression =
    status === "sleeping" || isSleeping ? "sleeping" : expression || "normal";

  // Fallback: check if speech synthesis is speaking
  useEffect(() => {
    // Only use this check if no external isSpeaking prop is provided
    if (externalIsSpeaking !== undefined) return;

    const speakingCheckInterval = setInterval(() => {
      if ("speechSynthesis" in window) {
        try {
          const speaking = window.speechSynthesis.speaking;
          setLocalIsSpeaking(speaking);
        } catch (err) {
          console.error("Error checking speech status:", err);
        }
      }
    }, 100);

    return () => clearInterval(speakingCheckInterval);
  }, [externalIsSpeaking]);

  // If speaking, force eyes to center for "attention" effect
  useEffect(() => {
    if (isSpeaking && expression === "normal") {
      setEyePosition({ x: 0, y: 0 });
    }
  }, [isSpeaking, expression]);

  // Handle mouse movement for eye tracking
  useEffect(() => {
    let animationFrameId: number;

    const handleMouseMove = (e: MouseEvent) => {
      // Update last mouse move time
      lastMouseMoveTimeRef.current = Date.now();
      // Update last interaction time using ref to avoid re-renders
      lastInteractionTimeRef.current = Date.now();
      interactionCountRef.current++;

      // Use requestAnimationFrame for smoother updates
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }

      animationFrameId = requestAnimationFrame(() => {
        if (robotRef.current) {
          const robotRect = robotRef.current.getBoundingClientRect();
          const robotCenterX = robotRect.left + robotRect.width / 2;
          const robotCenterY = robotRect.top + robotRect.height / 2;

          // Check if mouse is within app boundaries (simplified check)
          const isOutside =
            e.clientX < 100 ||
            e.clientX > window.innerWidth - 100 ||
            e.clientY < 100 ||
            e.clientY > window.innerHeight - 100;

          // If mouse is outside app or robot is speaking, center eyes
          if (isOutside || isSpeaking) {
            setEyePosition({ x: 0, y: 0 });
            return;
          }

          // Calculate normalized position relative to robot center (-1 to 1 range)
          const maxDistance =
            Math.min(window.innerWidth, window.innerHeight) / 2;
          const dx = (e.clientX - robotCenterX) / maxDistance;
          const dy = (e.clientY - robotCenterY) / maxDistance;

          // Limit the eye movement range - allow more natural movement
          const limitedX = Math.max(-0.8, Math.min(0.8, dx));
          const limitedY = Math.max(-0.8, Math.min(0.8, dy));

          // Only update eye position if not in a special expression, not speaking, and not sleeping
          if (expression === "normal" && !isSpeaking && !isSleeping) {
            setEyePosition({ x: limitedX, y: limitedY });
          }
        }
      });
    };

    // Removed idle check interval to prevent infinite re-renders

    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [expression, isSpeaking, isSleeping]);

  useEffect(() => {
    // Set eye and mouth variants based on expression and speaking state
    // Don't override sleeping state
    if (isSleeping) {
      return; // Let the sleeping state effects handle this
    }

    if (isSpeaking) {
      // When speaking, use special animation mouth and centered eyes (no movement at all)
      setEyeVariant({
        x: 0,
        y: 0,
      });
      setMouthVariant({
        width: "30px", // Keep consistent width
        height: "2px",
        borderRadius: "999px",
        y: 0, // Keep mouth centered
      });
      return;
    }

    // Otherwise, use regular expressions - keep consistent positioning
    switch (currentExpression) {
      case "happy":
        setEyeVariant({
          x: 0, // Keep eyes centered for consistency
          y: 0,
        });
        setMouthVariant({
          // Make the mouth a rounded smile
          width: "30px", // Keep consistent width
          height: "8px", // Match the h-2 class (8px)
          backgroundColor: "rgb(255, 255, 255)",
          borderRadius: "0 0 40px 40px", // Curves the bottom to create a smile
          y: 0, // Keep mouth centered
        });
        break;
      case "listening":
        setEyeVariant({
          x: 0, // Keep eyes centered
          y: 0,
        });
        setMouthVariant({
          width: "30px", // Keep consistent width
          height: "30px",
          borderRadius: "50%",
          y: 0, // Keep mouth centered
        });
        break;
      case "thinking":
        setEyeVariant({
          x: 0, // Keep eyes centered for consistency
          y: 0,
        });
        setMouthVariant({
          width: "30px", // Keep consistent width
          height: "4px",
          borderRadius: "999px",
          y: 0, // Keep mouth centered
        });
        break;
      case "surprised":
        setEyeVariant({
          x: 0, // Keep eyes centered
          y: 0,
        });
        setMouthVariant({
          width: "30px", // Keep consistent width
          height: "35px",
          borderRadius: "50%",
          y: 0, // Keep mouth centered
        });
        break;
      case "sleeping":
        setEyeVariant({
          x: 0, // Keep eyes centered
          y: 0,
        });
        setMouthVariant({
          width: "30px", // Keep consistent width
          height: "2px", // Very small mouth when sleeping
          borderRadius: "999px",
          y: 0, // Keep mouth centered
        });
        break;
      default:
        // In normal state, use the eye position from mouse tracking
        setEyeVariant({
          x: eyePosition.x * 12, // Responsive multiplier for smaller eyes on mobile
          y: eyePosition.y * 12, // Responsive multiplier for smaller eyes on mobile
        });
        setMouthVariant({
          width: "30px", // Keep consistent width
          height: "6px",
          borderRadius: "999px",
          y: 0, // Keep mouth centered
        });
    }
  }, [currentExpression, eyePosition, isSpeaking]);

  // Update personality based on interactions
  useEffect(() => {
    const updatePersonality = () => {
      const timeSinceLastInteraction =
        Date.now() - lastInteractionTimeRef.current;
      const hourInMs = 3600000;

      setPersonality((prev) => {
        const newPersonality = { ...prev };

        // Adjust energy based on time of day and interaction frequency
        const hour = new Date().getHours();
        const isDaytime = hour >= 6 && hour <= 20;
        newPersonality.energy = isDaytime
          ? Math.min(1, prev.energy + 0.1)
          : Math.max(0.3, prev.energy - 0.1);

        // Increase curiosity when there's more interaction
        if (interactionCountRef.current > 5) {
          newPersonality.curiosity = Math.min(1, prev.curiosity + 0.05);
        }

        // Adjust happiness based on interaction frequency
        if (timeSinceLastInteraction < hourInMs) {
          newPersonality.happiness = Math.min(1, prev.happiness + 0.1);
        } else {
          newPersonality.happiness = Math.max(0.4, prev.happiness - 0.1);
        }

        // Maintain high attentiveness during interactions
        newPersonality.attentiveness = isSpeaking
          ? 1
          : Math.max(0.7, prev.attentiveness);

        return newPersonality;
      });
    };

    const personalityInterval = setInterval(updatePersonality, 60000); // Update every minute
    return () => clearInterval(personalityInterval);
  }, [isSpeaking]);

  // Enhanced idle animations with personality influence
  useEffect(() => {
    if (expression === "normal" && !isSpeaking && !isSleeping) {
      const moveInterval = setInterval(() => {
        const {
          personality: currentPersonality,
          isSleeping: intervalSleeping,
          disableAudio: intervalDisableAudio,
        } = currentStateRef.current;
        const currentPreferences = usePreferences.getState();
        const randomMove = Math.random();

        // Personality-influenced behaviors - prioritize mouse following over expressions
        if (randomMove < currentPersonality.curiosity * 0.3) {
          // Only do random eye movements if mouse hasn't moved recently
          const timeSinceLastMouseMove =
            Date.now() - lastMouseMoveTimeRef.current;
          if (timeSinceLastMouseMove > 2000) {
            // Only if mouse hasn't moved for 2 seconds
            setEyePosition({
              x: (Math.random() - 0.5) * currentPersonality.energy,
              y: (Math.random() - 0.5) * currentPersonality.energy,
            });
          }
        } else if (randomMove < currentPersonality.happiness * 0.4) {
          // Show happy expressions less frequently to prioritize mouse following
          setRobotExpression("happy");
          // Animation sounds disabled to avoid annoyance
          // Auto-reset to normal after a short time to allow mouse following
          setTimeout(() => {
            setRobotExpression("normal");
          }, 2000);
        } else if (randomMove < currentPersonality.curiosity * 0.45) {
          // Show thinking expression much less frequently and for shorter duration
          setRobotExpression("thinking");
          // Auto-reset to normal quickly to allow mouse following
          setTimeout(() => {
            setRobotExpression("normal");
          }, 1500);
        }
      }, 12000 + (1 - personality.energy) * 8000); // Much less frequent movements to prioritize mouse following

      return () => clearInterval(moveInterval);
    }
  }, [expression, isSpeaking, isSleeping]); // Only reactive deps, not frequently changing ones

  // Reset expression to normal when speaking starts
  useEffect(() => {
    let resetTimeout: NodeJS.Timeout;

    if (isSpeaking && expression !== "normal") {
      // Reset to normal immediately when speaking starts
      setRobotExpression("normal");
    } else if (!isSpeaking && expression === "normal") {
      // After speaking ends, wait a bit then maybe show a reaction
      resetTimeout = setTimeout(() => {
        const showReaction = Math.random() < 0.7; // 70% chance to show a reaction
        if (showReaction) {
          // Choose a random expression
          const reactions: RobotExpression[] = ["happy", "thinking"];
          const randomReaction =
            reactions[Math.floor(Math.random() * reactions.length)];
          setRobotExpression(randomReaction);

          // Reset back to normal after 2-3 seconds
          setTimeout(() => {
            setRobotExpression("normal");
          }, 2000 + Math.random() * 1000);
        }
      }, 500); // Wait 500ms after speaking ends
    }

    return () => {
      clearTimeout(resetTimeout);
    };
  }, [isSpeaking, expression, setRobotExpression]);

  // Update audio sleeping state
  useEffect(() => {
    if (!disableAudio) audioEffects.setSleeping(isSleeping);
  }, [isSleeping]);

  // Use refs to access current values without causing useEffect recreation
  const currentStateRef = useRef({
    expression,
    isSleeping,
    disableAudio,
    personality,
  });
  currentStateRef.current = {
    expression,
    isSleeping,
    disableAudio,
    personality,
  };

  // Play blink sound occasionally
  const handleBlinkWithSound = useCallback(() => {
    const { expression: currentExpression, isSleeping: currentSleeping } =
      currentStateRef.current;

    // Don't blink when sleeping
    if (currentSleeping) return;

    // Allow blinking in normal, happy, and thinking states
    if (
      currentExpression !== "normal" &&
      currentExpression !== "happy" &&
      currentExpression !== "thinking"
    )
      return;

    // Create a temporary state for eye blinking using height for more natural effect
    const eyeElements = document.querySelectorAll(".robot-eye");
    eyeElements.forEach((eye) => {
      const eyeElement = eye as HTMLElement;
      eyeElement.style.height = "2px";
      eyeElement.style.transition = "height 0.1s ease-in-out";
    });

    // TODO: Blink sound effects - currently commented out as they're not properly synced with face
    // Future enhancement: improve timing synchronization between sound and visual blink
    // const currentPreferences = usePreferences.getState();
    // if (
    //   Math.random() < 0.005 &&
    //   !currentSleeping &&
    //   !currentDisableAudio &&
    //   currentPreferences.enableSoundEffects
    // )
    //   audioEffects.playBlinkSound();

    setTimeout(() => {
      eyeElements.forEach((eye) => {
        const eyeElement = eye as HTMLElement;
        eyeElement.style.height = "";
        eyeElement.style.transition = "height 0.1s ease-in-out";
      });
    }, 150);
  }, []); // Empty dependency array since we use refs

  useEffect(() => {
    const blinkTimer = setInterval(
      handleBlinkWithSound,
      8000 + Math.random() * 12000 // Much less frequent blinking: 8-20 seconds
    );
    return () => clearInterval(blinkTimer);
  }, []); // Empty dependency array to prevent recreation

  // Sleep state is now managed externally

  // Sleep state is now handled entirely through CSS classes and currentExpression

  // Enhanced idle animations with increased smiling frequency
  useEffect(() => {
    if (expression === "normal" && !isSpeaking && !isSleeping) {
      const moveInterval = setInterval(() => {
        const randomMove = Math.random();

        // Increased frequency of happy expressions (40% chance instead of previous lower rate)
        // Animation sounds disabled to avoid annoyance
        if (randomMove < 0.4) {
          setRobotExpression("happy");
          setTimeout(() => {
            setRobotExpression("normal");
          }, 2000);
        } else if (randomMove < 0.6) {
          // Curiosity-based eye movements (20% chance)
          const timeSinceLastMouseMove =
            Date.now() - lastMouseMoveTimeRef.current;
          if (timeSinceLastMouseMove > 2000) {
            setEyePosition({
              x: (Math.random() - 0.5) * 0.8,
              y: (Math.random() - 0.5) * 0.8,
            });
          }
        } else if (randomMove < 0.75) {
          // Thinking expressions (15% chance)
          setRobotExpression("thinking");
          setTimeout(() => {
            setRobotExpression("normal");
          }, 1500);
        }
        // Remaining 25% chance for no action (normal state continues)
      }, 15000 + Math.random() * 10000); // Check every 15-25 seconds for much less frequent changes

      return () => clearInterval(moveInterval);
    }
  }, [expression, isSpeaking, isSleeping]); // Only reactive deps, using refs for others

  // Wake-up trigger is now handled externally

  // Sleep trigger effect
  useEffect(() => {
    if (sleepTrigger && sleepTrigger > 0) {
      debugLog("💤 Sleep trigger activated:", sleepTrigger);
      // The sleep transition is handled by the parent component
      // This effect just logs the trigger for debugging
    }
  }, [sleepTrigger]);

  // Define expression styles - all eyes at consistent height and size
  const eyeStyles: Record<RobotExpression, string> = {
    normal:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center overflow-hidden", // Responsive eyes
    happy:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center overflow-hidden",
    thinking:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center overflow-hidden", // Removed translate-y-1
    surprised:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center overflow-hidden", // Fixed height to match others
    listening:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center animate-pulse overflow-hidden",
    sleeping:
      "rounded-full w-16 h-1 sm:w-20 sm:h-1 bg-white flex items-center justify-center overflow-hidden", // Closed eyes - very small height, no transition for instant effect
    waking:
      "rounded-full w-16 h-8 sm:w-20 sm:h-10 bg-white flex items-center justify-center overflow-hidden transition-all duration-500 ease-out", // Half-open eyes with smooth transition
    falling_asleep:
      "rounded-full w-16 h-8 sm:w-20 sm:h-10 bg-white flex items-center justify-center overflow-hidden transition-all duration-800 ease-in", // Half-closed eyes with smooth transition to sleep
    confused:
      "rounded-full w-16 h-16 sm:w-20 sm:h-20 bg-white flex items-center justify-center overflow-hidden", // Fixed height for consistency
  };

  const pupilStyles: Record<RobotExpression, string> = {
    normal:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0", // Responsive pupils
    happy:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0", // Removed translate-y-1
    thinking:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0", // Removed translate-x-2
    surprised:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0",
    listening:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground animate-pulse shrink-0",
    sleeping:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0 opacity-0", // Hidden pupils when sleeping, no transition for instant effect
    waking:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0 opacity-60 transition-opacity duration-500", // Semi-transparent pupils during waking
    falling_asleep:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0 opacity-80 transition-opacity duration-800", // Pupils still visible during falling asleep, fade as eyes close
    confused:
      "min-w-[2.25rem] min-h-[2.25rem] sm:min-w-[3rem] sm:min-h-[3rem] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-foreground shrink-0", // Removed translate-x-1
  };

  const mouthStyles: Record<RobotExpression, string> = {
    normal: alwaysSmile
      ? "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full"
      : "w-8 h-2 sm:w-10 sm:h-2 bg-white rounded-full", // Responsive smile on landing page
    happy: "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full", // Responsive wider smile base
    thinking: alwaysSmile
      ? "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full"
      : "w-8 h-2 sm:w-10 sm:h-2 bg-white rounded-full", // Responsive smile on landing page
    surprised: alwaysSmile
      ? "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full"
      : "w-8 h-8 sm:w-10 sm:h-10 border-3 border-white rounded-full", // Responsive surprise on landing page
    listening: alwaysSmile
      ? "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full animate-pulse"
      : "w-10 h-2 sm:w-12 sm:h-2 bg-white rounded-full animate-pulse", // Responsive listening on landing page
    sleeping: alwaysSmile
      ? "w-8 h-1 sm:w-10 sm:h-1 bg-white rounded-full" // Responsive smaller, peaceful mouth
      : "w-5 h-1 sm:w-6 sm:h-1 bg-white rounded-full", // Responsive even smaller on landing page
    waking: alwaysSmile
      ? "w-10 h-1.5 sm:w-12 sm:h-1.5 bg-white rounded-full transition-all duration-500" // Responsive slightly larger mouth than sleeping
      : "w-6 h-1.5 sm:w-8 sm:h-1.5 bg-white rounded-full transition-all duration-500", // Responsive smooth transition to waking
    falling_asleep: alwaysSmile
      ? "w-9 h-1.2 sm:w-11 sm:h-1.2 bg-white rounded-full transition-all duration-800" // Responsive slightly smaller mouth, fading to sleep
      : "w-5.5 h-1.2 sm:w-7 sm:h-1.2 bg-white rounded-full transition-all duration-800", // Responsive smooth transition to falling asleep
    confused: alwaysSmile
      ? "w-14 h-2 sm:w-18 sm:h-2 bg-white rounded-full"
      : "w-6 h-2 sm:w-8 sm:h-2 bg-white rounded-full", // Responsive confused on landing page
  };

  // Animation variants for the speaking mouth
  const speakingMouthAnimation = {
    animate: {
      height: ["3px", "12px", "8px", "10px", "3px"],
      width: ["18px", "16px", "20px", "14px", "18px"],
    },
    transition: {
      duration: 0.7,
      repeat: Infinity,
      ease: "easeInOut",
    },
  };

  // Animation variants for speaking pupils - completely static
  const speakingPupilAnimation = {
    animate: {
      // Completely static - no movement at all during speaking
    },
    transition: {
      duration: 0.1,
      repeat: 0,
    },
  };

  // Consistent breathing animation for all expressions - slower when sleeping
  const breathingAnimation = {
    scale: [1, isSleeping ? 1.005 : 1.01, 1], // Much gentler breathing when sleeping
    transition: {
      duration: isSleeping ? 6 : 3, // Slower breathing when sleeping
      repeat: Infinity,
      ease: "easeInOut",
    },
  };

  // Get current variants based on expression

  const currentEyeStyle = eyeStyles[currentExpression] || eyeStyles.normal;
  const currentMouthStyle =
    mouthStyles[currentExpression] || mouthStyles.normal;
  const currentPupilStyle =
    pupilStyles[currentExpression] || pupilStyles.normal;

  // Debug logging for robot state - temporarily enabled to debug sleeping issue
  if (status === "sleeping" || isSleeping) {
    debugLog("🤖 Robot sleeping state:", {
      status,
      isSleeping,
      externalIsSleeping,
      currentExpression,
      eyeStyle: currentEyeStyle,
    });
  }
  const currentAnimation = isSpeaking
    ? {
        scale: [1, 1.01, 1],
        transition: { duration: 0.7, repeat: Infinity, ease: "easeInOut" },
      } // Slightly faster breathing during speaking
    : breathingAnimation; // Consistent breathing animation for all expressions

  // Update last activity when speaking (for audio effects)
  useEffect(() => {
    if (isSpeaking) {
      lastActivityRef.current = Date.now(); // Reset sleep timer when speaking
      lastInteractionTimeRef.current = Date.now(); // Track interaction time
    }
  }, [isSpeaking]);

  // Status message function - currently unused but kept for potential future use
  // const getStatusMessage = () => {
  //   if (status === "sleeping" || isSleeping) return t("robot.sleeping");
  //   if (isSpeaking) {
  //     return (
  //       <div className="flex items-center justify-center">
  //         <span>{t("robot.speaking")}</span>
  //         <div className="ml-3 flex space-x-1.5 items-end">
  //           {[1, 2, 3].map((i) => (
  //             <motion.div
  //               key={i}
  //               className="w-1.5 h-1.5 bg-primary rounded-full"
  //               animate={{
  //                 height: ["4px", "12px", "4px"],
  //               }}
  //               transition={{
  //                 duration: 0.5,
  //                 repeat: Infinity,
  //                 repeatType: "reverse",
  //                 delay: i * 0.1,
  //               }}
  //             />
  //           ))}
  //         </div>
  //       </div>
  //     );
  //   }
  //   return statusMessage;
  // };

  return (
    <motion.div
      ref={robotRef}
      className="relative w-full max-w-[736px] mx-auto py-2"
      animate={currentAnimation}
      transition={{
        duration: 0.6,
        ease: "easeInOut",
      }}
    >
      {/* Robot Face */}
      <div
        className={`relative z-10 aspect-square w-[320px] sm:w-[360px] mx-auto rounded-full flex flex-col items-center justify-center p-4 sm:p-6 bg-gradient-to-b ${
          isSleeping
            ? "opacity-80 scale-95"
            : currentExpression === "waking"
            ? "opacity-90 scale-98"
            : "opacity-100 scale-100"
        } ${
          robotColorMap[robotColor] || robotColorMap.pink
        } shadow-[0_0_50px_rgba(0,0,0,0.2)] transition-all duration-700 ease-out`}
        aria-label={`${personality.name}, a robot created by ${personality.creator}`}
      >
        {/* Ambient glow */}
        <motion.div
          className="absolute inset-0 bg-white/20 rounded-full"
          animate={{
            opacity: isSleeping
              ? [0.05, 0.1, 0.05]
              : currentExpression === "waking"
              ? [0.1, 0.25, 0.1]
              : [0.1, 0.2, 0.1],
          }}
          transition={{
            duration: isSleeping ? 4 : currentExpression === "waking" ? 2 : 3,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        {/* Sleep indicator (Z's) */}
        {isSleeping && (
          <motion.div
            className="absolute -top-14 -right-6 text-3xl font-bold text-primary-foreground/30"
            animate={{
              y: [-10, -20, -10],
              x: [0, 10, 0],
              opacity: [0.3, 0.7, 0.3],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            Z
            <motion.span
              className="absolute -top-6 -right-4 text-2xl"
              animate={{
                y: [-8, -16, -8],
                x: [0, 8, 0],
                opacity: [0.2, 0.5, 0.2],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.5,
              }}
            >
              z
            </motion.span>
            <motion.span
              className="absolute -top-10 -right-8 text-xl"
              animate={{
                y: [-6, -12, -6],
                x: [0, 6, 0],
                opacity: [0.1, 0.3, 0.1],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1,
              }}
            >
              z
            </motion.span>
          </motion.div>
        )}

        {/* Robot Antenna */}
        <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 flex flex-col items-center">
          <motion.div
            className="w-5 h-5 bg-secondary rounded-full shadow-lg"
            animate={
              status === "processing"
                ? {
                    scale: [1, 1.3, 1],
                    boxShadow: [
                      "0 0 0px rgba(255,255,255,0.5)",
                      "0 0 20px rgba(255,255,255,0.8)",
                      "0 0 0px rgba(255,255,255,0.5)",
                    ],
                  }
                : currentExpression === "waking"
                ? {
                    scale: [1, 1.2, 1],
                    boxShadow: [
                      "0 0 5px rgba(255,255,255,0.4)",
                      "0 0 15px rgba(255,255,255,0.7)",
                      "0 0 5px rgba(255,255,255,0.4)",
                    ],
                  }
                : {
                    scale: [1, 1.1, 1],
                    boxShadow: [
                      "0 0 5px rgba(255,255,255,0.3)",
                      "0 0 10px rgba(255,255,255,0.5)",
                      "0 0 5px rgba(255,255,255,0.3)",
                    ],
                  }
            }
            transition={{
              repeat: Infinity,
              duration:
                status === "processing"
                  ? 1.5
                  : currentExpression === "waking"
                  ? 2
                  : 3,
            }}
          />
          <motion.div
            className="w-2 h-8 bg-foreground/80 rounded-full"
            animate={
              status === "processing"
                ? { height: ["10px", "14px", "10px"] }
                : { height: ["10px", "11px", "10px"] }
            }
            transition={{
              repeat: Infinity,
              duration: status === "processing" ? 2 : 4,
            }}
          />
        </div>

        {/* Robot Eyes - Fixed height container to prevent mouth movement during blinking */}
        <div className="flex justify-center space-x-16 sm:space-x-20 mb-[-10px] mt-12 h-16 items-center">
          {/* Left Eye */}
          <div className={`${currentEyeStyle} robot-eye`}>
            <motion.div
              className={currentPupilStyle}
              style={{ borderRadius: "9999px" }}
              animate={isSpeaking ? speakingPupilAnimation.animate : eyeVariant}
              transition={
                isSpeaking
                  ? speakingPupilAnimation.transition
                  : {
                      duration: 0.2,
                      ease: "easeOut",
                    }
              }
            />
          </div>

          {/* Right Eye */}
          <div className={`${currentEyeStyle} robot-eye`}>
            <motion.div
              className={currentPupilStyle}
              style={{ borderRadius: "9999px" }}
              animate={isSpeaking ? speakingPupilAnimation.animate : eyeVariant}
              transition={
                isSpeaking
                  ? speakingPupilAnimation.transition
                  : {
                      duration: 0.2,
                      ease: "easeOut",
                    }
              }
            />
          </div>
        </div>

        {/* Robot Mouth - Fixed height container to prevent eye repositioning */}
        <div className="flex justify-center items-center h-12 mb-4">
          <motion.div
            className={currentMouthStyle}
            animate={isSpeaking ? speakingMouthAnimation.animate : mouthVariant}
            transition={
              isSpeaking
                ? speakingMouthAnimation.transition
                : {
                    duration: 0.4,
                    ease: "easeInOut",
                  }
            }
          />
        </div>

        {/* Status Indicator Lights */}
        <div className="absolute bottom-5 flex items-center justify-center space-x-2">
          {[1, 2, 3].map((i) => (
            <motion.div
              key={i}
              className="h-3 w-3 bg-secondary rounded-full shadow-lg"
              animate={
                isSleeping
                  ? {
                      scale: [1, 1.02, 1], // Very subtle animation when sleeping
                      opacity: [0.1, 0.2, 0.1], // Very dim when sleeping
                    }
                  : status !== "idle"
                  ? {
                      scale: [1, 1.5, 1],
                      opacity: [0.7, 1, 0.7],
                      boxShadow: [
                        "0 0 0px rgba(255,255,255,0)",
                        "0 0 10px rgba(255,255,255,0.8)",
                        "0 0 0px rgba(255,255,255,0)",
                      ],
                    }
                  : {
                      scale: [1, 1.2, 1],
                      opacity: [0.5, 0.8, 0.5],
                    }
              }
              transition={{
                repeat: Infinity,
                duration: isSleeping ? 8 : status !== "idle" ? 1.5 : 3, // Much slower when sleeping
                delay: (i - 1) * 0.2,
              }}
            />
          ))}
        </div>
      </div>

      {/* Robot Status Message - commented out for simplicity */}
      {/* <motion.div
        className={`text-center mt-8 text-2xl font-semibold ${
          isSpeaking ? "text-primary" : "text-gray-900"
        }`}
        animate={{
          scale: status === "processing" || isSpeaking ? [1, 1.03, 1] : 1,
          opacity: [0.9, 1, 0.9],
        }}
        transition={{
          repeat: Infinity,
          duration: 2,
        }}
      >
        {getStatusMessage()}
      </motion.div> */}
    </motion.div>
  );
}
