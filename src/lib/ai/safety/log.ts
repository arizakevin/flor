/**
 * Local-only parent safety log: category, time and the child's message. It is
 * never sent anywhere; it is shown to parents in Settings, included in data
 * exports and erased by "Clear all data".
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  SERIOUS_CATEGORIES,
  type OutputIssue,
  type SafetyCategory,
} from "./types";

export const SAFETY_LOG_STORAGE_KEY = "flor-safety-log";
const MAX_ENTRIES = 200;

export interface SafetyEntry {
  id: string;
  ts: number;
  /** "input": the child's message matched; "output": a model reply was replaced. */
  kind: "input" | "output";
  category: SafetyCategory | OutputIssue;
  /** Who found it: the pattern rules (default), the AI check, or OpenAI moderation. */
  source?: "rules" | "ai-check" | "moderation";
  /** The child's message (empty for idle/welcome output checks). */
  text: string;
}

interface SafetyLogState {
  entries: SafetyEntry[];
  /** True after an abuse or self-harm match until a parent opens the notes. */
  badge: boolean;
  add: (e: Omit<SafetyEntry, "id" | "ts">) => void;
  markSeen: () => void;
  clear: () => void;
  replaceAll: (entries: SafetyEntry[]) => void;
}

export const useSafetyLog = create<SafetyLogState>()(
  persist(
    (set) => ({
      entries: [],
      badge: false,
      add: (e) =>
        set((s) => ({
          entries: [
            { ...e, id: crypto.randomUUID(), ts: Date.now() },
            ...s.entries,
          ].slice(0, MAX_ENTRIES),
          badge:
            s.badge ||
            (e.kind === "input" &&
              SERIOUS_CATEGORIES.includes(e.category as SafetyCategory)),
        })),
      markSeen: () => set({ badge: false }),
      clear: () => set({ entries: [], badge: false }),
      replaceAll: (entries) => set({ entries: entries.slice(0, MAX_ENTRIES) }),
    }),
    { name: SAFETY_LOG_STORAGE_KEY }
  )
);
