/**
 * Screen Wake Lock API - prevents mobile devices from dimming/locking the screen
 * during active sessions (e.g. live voice calls).
 * https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API
 */

export type WakeLockSentinel = { release: () => Promise<void> };

/** Check if Screen Wake Lock API is available */
export function isScreenWakeLockSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> } }).wakeLock?.request === "function"
  );
}

/**
 * Request a screen wake lock. Call from a user gesture (e.g. tap to start call).
 * Returns a sentinel - call release() when done to allow screen sleep again.
 */
export async function requestScreenWakeLock(): Promise<WakeLockSentinel | null> {
  if (!isScreenWakeLockSupported()) return null;
  try {
    const sentinel = await (
      navigator as Navigator & {
        wakeLock: { request: (type: "screen") => Promise<WakeLockSentinel> };
      }
    ).wakeLock.request("screen");
    return sentinel;
  } catch {
    return null;
  }
}
