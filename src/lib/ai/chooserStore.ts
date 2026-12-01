import { create } from "zustand";

interface ChooserState {
  open: boolean;
  /** The automatic prompt is shown at most once per page load. */
  autoShown: boolean;
  openChooser: () => void;
  autoOpen: () => void;
  closeChooser: () => void;
}

/** Controls the "Choose how Flor thinks" dialog. */
export const useEngineChooser = create<ChooserState>((set, get) => ({
  open: false,
  autoShown: false,
  openChooser: () => set({ open: true }),
  autoOpen: () => {
    if (!get().autoShown) set({ open: true, autoShown: true });
  },
  closeChooser: () => set({ open: false }),
}));
