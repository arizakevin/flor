import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

// Lazy load heavy components
export const LazyInteractionArea = lazy(() => import("./InteractionArea"));
export const LazyRobotCharacter = lazy(() => import("./RobotCharacter"));
export const LazySettingsDialog = lazy(() =>
  import("./SettingsDialog").then((module) => ({
    default: module.SettingsDialog,
  }))
);
export const LazySpeechInterface = lazy(() =>
  import("./SpeechInterface").then((module) => ({
    default: module.SpeechInterface,
  }))
);
export const LazyWebcamCapture = lazy(() => import("./WebcamCapture"));

// Loading fallbacks
export const InteractionAreaSkeleton = () => (
  <div className="w-full space-y-4">
    <Skeleton className="h-20 w-full" />
    <div className="flex space-x-2">
      <Skeleton className="h-10 w-20" />
      <Skeleton className="h-10 w-20" />
      <Skeleton className="h-10 w-20" />
    </div>
  </div>
);

export const RobotCharacterSkeleton = () => (
  <div className="flex flex-col items-center space-y-4">
    <Skeleton className="h-64 w-64 rounded-full" />
    <Skeleton className="h-4 w-32" />
  </div>
);

// Wrapper components with suspense
export const InteractionAreaWrapper = (props: any) => (
  <Suspense fallback={<InteractionAreaSkeleton />}>
    <LazyInteractionArea {...props} />
  </Suspense>
);

export const RobotCharacterWrapper = (props: any) => (
  <Suspense fallback={<RobotCharacterSkeleton />}>
    <LazyRobotCharacter {...props} />
  </Suspense>
);

export const SettingsDialogWrapper = (props: any) => (
  <Suspense fallback={<div>Loading settings...</div>}>
    <LazySettingsDialog {...props} />
  </Suspense>
);

export const SpeechInterfaceWrapper = (props: any) => (
  <Suspense fallback={<div>Loading speech interface...</div>}>
    <LazySpeechInterface {...props} />
  </Suspense>
);

export const WebcamCaptureWrapper = (props: any) => (
  <Suspense fallback={<div>Loading camera...</div>}>
    <LazyWebcamCapture {...props} />
  </Suspense>
);
