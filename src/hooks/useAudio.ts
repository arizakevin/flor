import { useState, useEffect, useRef } from "react";
import { usePreferences } from "../lib/preferences";
import { debugLog } from "../lib/debugLog";

interface UseAudioReturn {
  isListening: boolean;
  transcript: string;
  isSpeechRecognitionSupported: boolean;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  partialTranscript: string;
}

export default function useAudio(): UseAudioReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [partialTranscript, setPartialTranscript] = useState("");
  const [isSpeechRecognitionSupported, setIsSpeechRecognitionSupported] =
    useState(true);
  const recognitionRef = useRef<any>(null);
  const shouldRestartRef = useRef(false);
  const partialTranscriptRef = useRef("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const preferences = usePreferences();

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true; // Changed to true for better reliability
      recognition.interimResults = true;
      recognition.lang = preferences.language === "es" ? "es-ES" : "en-US";
      // Note: maxAlternatives is not supported in all browsers
      // recognition.maxAlternatives = 1; // Only get the best result

      recognition.addEventListener("result", (event: any) => {
        let finalTranscript = "";
        let interimTranscript = "";

        for (const result of event.results) {
          const transcript = result[0].transcript;
          const confidence = result[0].confidence || 0;

          // Only process results with reasonable confidence (0.3 or higher)
          if (confidence >= 0.3) {
            if (result.isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }
        }

        if (finalTranscript) {
          setTranscript(finalTranscript);
          // Stop listening after getting final transcript
          shouldRestartRef.current = false;
          recognition.stop();
        }

        partialTranscriptRef.current = interimTranscript;
        setPartialTranscript(interimTranscript);
      });

      recognition.addEventListener("end", () => {
        if (shouldRestartRef.current) {
          try {
            recognition.start();
          } catch (err) {
            console.error("Error restarting recognition:", err);
            setIsListening(false);
          }
        } else {
          // Add a small delay to prevent immediate state change
          setTimeout(() => {
            setIsListening(false);
          }, 100);
        }
      });

      recognition.addEventListener("error", (event: any) => {
        console.error("Speech recognition error:", event.error);

        // Handle different error types
        switch (event.error) {
          case "no-speech":
            // This is common and usually not a real error
            debugLog("No speech detected, continuing to listen...");
            break;
          case "audio-capture":
            console.error(
              "Audio capture failed - check microphone permissions"
            );
            shouldRestartRef.current = false;
            setIsListening(false);
            break;
          case "not-allowed":
            console.error("Microphone access denied");
            shouldRestartRef.current = false;
            setIsListening(false);
            break;
          case "network":
            console.error("Network error during speech recognition");
            shouldRestartRef.current = false;
            setIsListening(false);
            break;
          default:
            console.error("Unknown speech recognition error:", event.error);
            shouldRestartRef.current = false;
            setIsListening(false);
        }
      });

      recognitionRef.current = recognition;
    } else {
      setIsSpeechRecognitionSupported(false);
    }

    return () => {
      shouldRestartRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [preferences.language]);

  const startListening = () => {
    if (!recognitionRef.current || isListening) return;

    try {
      setTranscript("");
      setPartialTranscript("");
      partialTranscriptRef.current = "";
      shouldRestartRef.current = true;
      recognitionRef.current.start();
      setIsListening(true);

      // Set a timeout to stop listening after 10 seconds
      timeoutRef.current = setTimeout(() => {
        debugLog("Speech recognition timeout - stopping");
        stopListening();
      }, 10000);
    } catch (error) {
      console.error("Error starting speech recognition:", error);
      // If recognition is already started, just set listening to true
      if (
        error instanceof Error &&
        error.name === "InvalidStateError" &&
        error.message.includes("already started")
      ) {
        setIsListening(true);
      } else {
        setIsListening(false);
      }
    }
  };

  const stopListening = () => {
    if (!recognitionRef.current || !isListening) return;

    try {
      shouldRestartRef.current = false;

      // Clear timeout if it exists
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      // Set transcript BEFORE stopping recognition (same as automatic flow)
      if (partialTranscriptRef.current?.trim()) {
        setTranscript(partialTranscriptRef.current.trim());
      } else if (partialTranscript?.trim()) {
        // Fallback: use the partialTranscript state if ref is empty
        setTranscript(partialTranscript.trim());
      }

      // Now stop recognition (this will trigger the "end" event which sets isListening to false)
      recognitionRef.current.stop();
    } catch (error) {
      console.error("Error stopping speech recognition:", error);
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return {
    isListening,
    transcript,
    partialTranscript,
    isSpeechRecognitionSupported,
    startListening,
    stopListening,
    toggleListening,
  };
}
