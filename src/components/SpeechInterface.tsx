import React, { useEffect, useRef, useState } from "react";
import { debugLog } from "@/lib/debugLog";
import { Button } from "./ui/button";
import { Mic, MicOff } from "lucide-react";
import { RobotExpression } from "@/lib/types";

interface SpeechInterfaceProps {
  onResponse?: (text: string) => void;
  setRobotExpression?: (expression: RobotExpression) => void;
}

export const SpeechInterface: React.FC<SpeechInterfaceProps> = ({
  onResponse,
  setRobotExpression,
}) => {
  const [status, setStatus] = useState<"idle" | "listening" | "processing">(
    "idle"
  );
  const [soundLevel, setSoundLevel] = useState(0);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [isEnabled, setIsEnabled] = useState(true);
  const lastSoundTimeRef = useRef<number>(Date.now());
  const VAD_THRESHOLD = 0.05; // Lowered threshold for better sensitivity
  const VAD_TIMEOUT = 4000; // 4 seconds of silence before stopping
  const [permissionError, setPermissionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEnabled) return;

    const setupAudioAnalysis = async (
      stream: MediaStream,
      isSafari: boolean
    ) => {
      try {
        // Create audio context
        audioContextRef.current = new (window.AudioContext ||
          (window as any).webkitAudioContext)();

        // Create analyser node
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 256;
        analyserRef.current.smoothingTimeConstant = 0.8;

        // Connect microphone to analyser
        const source = audioContextRef.current.createMediaStreamSource(stream);
        source.connect(analyserRef.current);

        // Start audio level monitoring
        const monitorAudioLevel = () => {
          if (!analyserRef.current) return;

          const dataArray = new Uint8Array(
            analyserRef.current.frequencyBinCount
          );
          analyserRef.current.getByteFrequencyData(dataArray);

          // Calculate average volume
          const average =
            dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
          const normalizedLevel = average / 255;

          setSoundLevel(normalizedLevel);

          // Check for voice activity
          const now = Date.now();
          if (normalizedLevel > VAD_THRESHOLD) {
            lastSoundTimeRef.current = now;
            if (status === "idle") {
              setStatus("listening");
            }
          } else if (
            status === "listening" &&
            now - lastSoundTimeRef.current > VAD_TIMEOUT
          ) {
            setStatus("processing");
            // Stop speech recognition after timeout
            if (recognitionRef.current) {
              recognitionRef.current.stop();
            }
          }

          // Continue monitoring
          animationFrameRef.current = requestAnimationFrame(monitorAudioLevel);
        };

        monitorAudioLevel();
      } catch (error) {
        console.error("Error setting up audio analysis:", error);
      }
    };

    const initializeAudioAndSpeech = async () => {
      try {
        // Request microphone access
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        // Initialize speech recognition
        const SpeechRecognition =
          window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
          throw new Error("Speech recognition not supported");
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.addEventListener("start", () => {
          debugLog("Speech recognition started");
          setStatus("listening");
        });

        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0].transcript)
            .join("");

          // Only process final results
          if (event.results[event.results.length - 1].isFinal) {
            debugLog("Final transcript:", transcript);
            if (onResponse && transcript.trim()) {
              onResponse(transcript.trim());
            }
            setStatus("idle");
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          switch (event.error) {
            case "not-allowed":
              setPermissionError(
                "Please allow microphone access to use speech recognition"
              );
              setStatus("idle");
              setIsEnabled(false);
              break;
            case "no-speech":
              // Don't treat no-speech as an error
              setStatus("idle");
              break;
            default:
              setPermissionError(`Speech recognition error: ${event.error}`);
              setStatus("idle");
          }
        };

        recognition.addEventListener("end", () => {
          debugLog("Speech recognition ended");
          setStatus("idle");
        });

        recognitionRef.current = recognition;

        // Set up audio analysis
        const isSafari =
          /^((?!chrome|android).)*safari/i.test(navigator.userAgent) ||
          /iPad|iPhone|iPod/.test(navigator.userAgent);

        await setupAudioAnalysis(stream, isSafari);

        // Start speech recognition
        debugLog("Starting initial speech recognition");
        recognition.start();
      } catch (error) {
        console.error("Error in initialization:", error);
        setPermissionError(
          error instanceof Error ? error.message : "Failed to initialize audio"
        );
        setIsEnabled(false);
      }
    };

    initializeAudioAndSpeech();

    return () => {
      // Cleanup
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [isEnabled, onResponse, status]);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (status === "idle") {
      try {
        recognitionRef.current.start();
        setStatus("listening");
      } catch (error) {
        console.error("Error starting speech recognition:", error);
      }
    } else {
      recognitionRef.current.stop();
      setStatus("idle");
    }
  };

  const handleMicClick = () => {
    if (permissionError) {
      setPermissionError(null);
      setIsEnabled(true);
      return;
    }
    toggleListening();
  };

  if (permissionError) {
    return (
      <div className="flex flex-col items-center space-y-4">
        <Button
          onClick={handleMicClick}
          variant="outline"
          size="lg"
          className="w-16 h-16 rounded-full"
        >
          <Mic className="w-8 h-8" />
        </Button>
        <p className="text-sm text-red-500 text-center max-w-xs">
          {permissionError}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center space-y-4">
      <Button
        onClick={handleMicClick}
        variant={status === "listening" ? "default" : "outline"}
        size="lg"
        className={`w-16 h-16 rounded-full transition-all duration-200 ${
          status === "listening"
            ? "bg-red-500 hover:bg-red-600 text-white"
            : "hover:bg-gray-100"
        }`}
        disabled={!isEnabled}
      >
        {status === "listening" ? (
          <MicOff className="w-8 h-8" />
        ) : (
          <Mic className="w-8 h-8" />
        )}
      </Button>

      {/* Sound level indicator */}
      {status === "listening" && (
        <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all duration-100"
            style={{ width: `${Math.min(soundLevel * 100, 100)}%` }}
          />
        </div>
      )}

      {/* Status text */}
      <p className="text-sm text-gray-600 text-center">
        {status === "listening" && "Listening... Speak now"}
        {status === "processing" && "Processing..."}
        {status === "idle" && "Click to speak"}
      </p>
    </div>
  );
};
