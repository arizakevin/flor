import { useState, useRef, useCallback, useEffect } from "react";
import Webcam from "react-webcam";
import { useToast } from "@/hooks/use-toast";
import { debugLog } from "@/lib/debugLog";
import { useTranslation } from "react-i18next";

interface UseWebcamReturn {
  webcamRef: React.RefObject<Webcam>;
  captureImage: () => string | null;
  isCameraReady: boolean;
  requestCameraPermission: () => Promise<void>;
}

export default function useWebcam(): UseWebcamReturn {
  const webcamRef = useRef<Webcam>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  // Check if the browser supports mediaDevices API
  const isMediaDevicesSupported = () => {
    return !!(navigator && navigator.mediaDevices);
  };

  // Initialize toast outside of callbacks
  useEffect(() => {
    // Check if camera permissions were previously granted
    if (isMediaDevicesSupported() && navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          const hasVideoDevice = devices.some(
            (device) => device.kind === "videoinput"
          );
          if (hasVideoDevice) {
            setIsCameraReady(true);
          }
        })
        .catch((err) => {
          console.error("Error checking camera devices:", err);
        });
    } else {
      debugLog("MediaDevices API not fully supported in this browser");
      // Set to false initially and let users request manually
      setIsCameraReady(false);
    }
  }, []);

  const requestCameraPermission = useCallback(async () => {
    try {
      if (!isMediaDevicesSupported()) {
        throw new Error("Camera access is not supported in this browser");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ video: true });

      // Clean up the stream after we've verified permission
      stream.getTracks().forEach((track) => track.stop());

      setIsCameraReady(true);

      toast({
        title: t("toast.cameraAccessGranted"),
        description: t("toast.cameraAccessGrantedDescription"),
        variant: "default",
        duration: 3000, // 3 seconds for success messages
      });
    } catch (error) {
      toast({
        title: t("toast.cameraAccessDenied"),
        description: t("toast.cameraAccessDeniedDescription"),
        variant: "destructive",
        duration: 5000, // 5 seconds for permission errors
      });
      console.error("Camera permission error:", error);
    }
  }, [toast]);

  const captureImage = useCallback((): string | null => {
    if (!webcamRef.current) {
      toast({
        title: t("toast.cameraError"),
        description: t("toast.cameraErrorDescription"),
        variant: "destructive",
        duration: 4000, // 4 seconds for camera errors
      });
      return null;
    }

    const imageSrc = webcamRef.current.getScreenshot();
    return imageSrc;
  }, [toast]);

  return {
    webcamRef,
    captureImage,
    isCameraReady,
    requestCameraPermission,
  };
}
