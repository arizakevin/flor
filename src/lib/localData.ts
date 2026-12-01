/**
 * Local data tools: export, import and wipe everything Flor stores in this
 * browser. Flor has no backend, so this is the only way to move data between
 * devices or to delete it.
 */
import { usePreferences, type PreferencesState } from "@/lib/preferences";
import { useMemoryStore } from "@/lib/memoryService";
import { useAISettings, clearEngineSecrets } from "@/lib/ai/config";
import { useSafetyLog, type SafetyEntry } from "@/lib/ai/safety";

export const EXPORT_FORMAT = "flor-export";
export const EXPORT_VERSION = 1;

/** Preference fields that describe the child (also included under `profile`). */
const PROFILE_KEYS = [
  "kidName",
  "dateOfBirth",
  "pronouns",
  "favoriteTopics",
  "favoriteColor",
  "favoriteAnimal",
  "aiPronouns",
  "skipNameRequirement",
  "skipAgeRequirement",
] as const;

/** Fields that are never exported or imported (secrets / device state). */
const EXCLUDED_PREF_KEYS = ["settingsPinHash", "settingsPinEnabled", "robotState"];

export interface FlorExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  profile: Record<string, unknown>;
  preferences: Record<string, unknown>;
  memory: {
    entries: unknown[];
    summary: string | null;
    context: unknown;
  };
  history: unknown[];
  themeColor: string | null;
  /** Parent safety notes (what the on-device safety filter caught). */
  safetyLog: SafetyEntry[];
  /** Small per-feature settings kept in their own localStorage keys. */
  localSettings: Record<string, string>;
}

/** localStorage keys (outside the zustand stores) that are exported and imported. */
const EXPORTED_LOCAL_KEYS = [
  "manners-settings",
  "confetti-enabled",
  "intelligence-level",
  "webcamPosition",
];

function stripFunctions<T extends object>(obj: T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => typeof v !== "function")
  );
}

function readTheme(): string | null {
  try {
    return localStorage.getItem("florThemeColor");
  } catch {
    return null;
  }
}

function readLocalSettings(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of EXPORTED_LOCAL_KEYS) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null) out[k] = v;
    } catch {
      // ignore
    }
  }
  return out;
}

/** Build the export object. The OpenAI API key and parent PIN are not included. */
export function buildExport(): FlorExport {
  const prefs = stripFunctions(usePreferences.getState());
  const mem = useMemoryStore.getState();

  const profile: Record<string, unknown> = {};
  for (const k of PROFILE_KEYS) profile[k] = prefs[k];

  const preferences = { ...prefs };
  for (const k of EXCLUDED_PREF_KEYS) delete preferences[k];

  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    profile,
    preferences,
    memory: {
      entries: mem.memoryEntries,
      summary: mem.conversationSummary,
      context: { memories: mem.context.memories, childProfile: mem.context.childProfile },
    },
    history: mem.context.recentMessages,
    themeColor: readTheme(),
    safetyLog: useSafetyLog.getState().entries,
    localSettings: readLocalSettings(),
  };
}

/** Trigger a browser download of the export JSON. */
export function downloadExport(): void {
  const data = buildExport();
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flor-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Validate and apply an export. Throws an Error with a readable message if invalid. */
export function importData(raw: unknown): void {
  if (
    !raw ||
    typeof raw !== "object" ||
    (raw as FlorExport).format !== EXPORT_FORMAT
  ) {
    throw new Error("Not a Flor export file");
  }
  const data = raw as FlorExport;
  if (typeof data.version !== "number" || data.version > EXPORT_VERSION) {
    throw new Error("Unsupported export version");
  }

  const incoming: Record<string, unknown> = {
    ...(data.preferences ?? {}),
    ...(data.profile ?? {}),
  };
  for (const k of EXCLUDED_PREF_KEYS) delete incoming[k];
  // Only accept keys that exist in the current preferences shape
  const current = usePreferences.getState() as unknown as Record<string, unknown>;
  const accepted: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(incoming)) {
    if (k in current && typeof current[k] !== "function") accepted[k] = v;
  }
  usePreferences.setState(accepted as Partial<PreferencesState>);

  const mem = data.memory;
  useMemoryStore.setState((state) => ({
    memoryEntries: Array.isArray(mem?.entries)
      ? (mem.entries as typeof state.memoryEntries)
      : state.memoryEntries,
    conversationSummary:
      typeof mem?.summary === "string" || mem?.summary === null
        ? mem.summary
        : state.conversationSummary,
    context: {
      ...state.context,
      ...(mem?.context && typeof mem.context === "object"
        ? (mem.context as object)
        : {}),
      recentMessages: Array.isArray(data.history)
        ? (data.history as typeof state.context.recentMessages)
        : state.context.recentMessages,
    },
  }));

  if (Array.isArray(data.safetyLog)) {
    useSafetyLog.getState().replaceAll(data.safetyLog);
  }

  if (data.localSettings && typeof data.localSettings === "object") {
    for (const k of EXPORTED_LOCAL_KEYS) {
      const v = data.localSettings[k];
      if (typeof v === "string") {
        try {
          localStorage.setItem(k, v);
        } catch {
          // ignore
        }
      }
    }
  }

  if (typeof data.themeColor === "string") {
    try {
      localStorage.setItem("florThemeColor", data.themeColor);
    } catch {
      // ignore
    }
  }
}

/** Read a File chosen by the user and import it. */
export async function importFromFile(file: File): Promise<void> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON");
  }
  importData(parsed);
}

/**
 * Delete downloaded on-device models (WebLLM keeps them in Cache Storage and
 * IndexedDB, names starting with "webllm") and stop any running worker.
 */
async function clearWebLLMData(): Promise<void> {
  try {
    const w = await import("@/lib/ai/engines/webllm");
    w.shutdownWebLLM();
  } catch {
    // module not available: nothing is running
  }
  try {
    for (const name of await caches.keys()) {
      if (name.toLowerCase().startsWith("webllm")) await caches.delete(name);
    }
  } catch {
    // Cache Storage unavailable
  }
  try {
    const dbs = (await indexedDB.databases?.()) ?? [];
    await Promise.all(
      dbs
        .filter((d) => d.name && d.name.toLowerCase().startsWith("webllm"))
        .map(
          (d) =>
            new Promise<void>((resolve) => {
              const req = indexedDB.deleteDatabase(d.name as string);
              req.onsuccess = req.onerror = req.onblocked = () => resolve();
            })
        )
    );
  } catch {
    // IndexedDB unavailable
  }
}

/**
 * Erase everything Flor keeps in this browser, including API keys, the parent
 * PIN and downloaded on-device models. Flor is the only writer on its origin,
 * so the whole of localStorage and sessionStorage is cleared; that also covers
 * every per-feature key (manners, confetti, webcam, intelligence, theme, scroll
 * positions, drafts, legacy keys) without a list that can go stale. Await it
 * before reloading the page.
 */
export async function clearAllLocalData(): Promise<void> {
  usePreferences.getState().resetToDefault();
  useMemoryStore.getState().resetToDefault();
  useAISettings.getState().forgetApiKey();
  clearEngineSecrets();
  useSafetyLog.getState().clear();

  await clearWebLLMData();

  try {
    localStorage.clear();
  } catch {
    // ignore
  }
  try {
    sessionStorage.clear();
  } catch {
    // ignore
  }
}
