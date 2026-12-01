/**
 * Debug logging utility that conditionally logs to console based on VITE_DEBUG_MODE
 * Replaces direct console.log usage throughout the frontend
 */

const isDebugMode = import.meta.env.VITE_DEBUG_MODE === 'true';

/**
 * Conditionally logs messages to console only when debug mode is enabled
 * @param message - The message to log
 * @param data - Optional additional data to log
 */
export function debugLog(message: string, data?: unknown): void {
  if (isDebugMode) {
    if (data !== undefined) {
      console.log(`[DEBUG] ${message}`, data);
    } else {
      console.log(`[DEBUG] ${message}`);
    }
  }
}

/**
 * Conditionally logs warnings to console only when debug mode is enabled
 * @param message - The warning message to log
 * @param data - Optional additional data to log
 */
export function debugWarn(message: string, data?: unknown): void {
  if (isDebugMode) {
    if (data !== undefined) {
      console.warn(`[DEBUG] ${message}`, data);
    } else {
      console.warn(`[DEBUG] ${message}`);
    }
  }
}

/**
 * Conditionally logs errors to console only when debug mode is enabled
 * @param message - The error message to log
 * @param data - Optional additional data to log
 */
export function debugError(message: string, data?: unknown): void {
  if (isDebugMode) {
    if (data !== undefined) {
      console.error(`[DEBUG] ${message}`, data);
    } else {
      console.error(`[DEBUG] ${message}`);
    }
  }
}

/**
 * Conditionally logs info to console only when debug mode is enabled
 * @param message - The info message to log
 * @param data - Optional additional data to log
 */
export function debugInfo(message: string, data?: unknown): void {
  if (isDebugMode) {
    if (data !== undefined) {
      console.info(`[DEBUG] ${message}`, data);
    } else {
      console.info(`[DEBUG] ${message}`);
    }
  }
}
