import { create } from "zustand";
import type { RealtimeState, RealtimeFlorAdapter } from "@/services/voice/realtimeFlorAdapter";

interface VoiceStore {
  state: RealtimeState;
  errorMessage: string | null;
  adapter: RealtimeFlorAdapter | null;

  setState: (state: RealtimeState) => void;
  setError: (msg: string | null) => void;
  setAdapter: (adapter: RealtimeFlorAdapter | null) => void;
  reset: () => void;
}

export const useVoiceStore = create<VoiceStore>()((set) => ({
  state: "idle",
  errorMessage: null,
  adapter: null,

  setState: (state) => set({ state }),
  setError: (msg) => set({ errorMessage: msg }),
  setAdapter: (adapter) => set({ adapter }),
  reset: () => set({ state: "idle", errorMessage: null, adapter: null }),
}));
