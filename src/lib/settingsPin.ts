/**
 * Settings PIN - hash and verify 4-digit parent PIN for settings protection.
 * Uses SHA-256 via Web Crypto API. Never stores raw PIN.
 */

const STORAGE_KEY_UNLOCK = "flor-settings-unlocked";

/** Hash a 4-digit PIN to hex string */
export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Verify PIN against stored hash */
export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const hash = await hashPin(pin);
  return hash === storedHash;
}

/** Mark settings as unlocked for this session (survives tab refresh, cleared on tab close) */
export function setUnlocked(): void {
  try {
    sessionStorage.setItem(STORAGE_KEY_UNLOCK, "1");
  } catch {
    // Ignore if sessionStorage unavailable
  }
}

/** Check if settings are unlocked this session */
export function isUnlocked(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY_UNLOCK) === "1";
  } catch {
    return false;
  }
}

/** Clear unlocked state (e.g. when closing settings) */
export function clearUnlocked(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY_UNLOCK);
  } catch {
    // Ignore
  }
}
