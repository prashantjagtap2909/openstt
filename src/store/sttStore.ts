import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_MODEL } from "@/data/models";
import type { SttSettings } from "@/types";

export const DEFAULT_SETTINGS: SttSettings = {
  theme: "dark",
  modelId: DEFAULT_MODEL,
  language: "auto",
  task: "transcribe",
  vad: true,
  followScroll: true,
  playbackRate: 1,
};

interface SttState {
  settings: SttSettings;
  hydrated: boolean;
}

interface SttActions {
  setHydrated: () => void;
  updateSettings: (patch: Partial<SttSettings>) => void;
  resetAll: () => void;
}

export type SttStore = SttState & SttActions;

export const useSttStore = create<SttStore>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      resetAll: () => set({ settings: DEFAULT_SETTINGS }),
    }),
    {
      name: "openstt-store-v1",
      version: 1,
      partialize: (s) => ({ settings: s.settings }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.settings = { ...DEFAULT_SETTINGS, ...(state.settings ?? {}) };
        state.hydrated = true;
      },
    }
  )
);
