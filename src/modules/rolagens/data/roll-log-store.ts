"use client";

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import type { RollLogEntry } from "../domain/types";

const SESSION_STORAGE_KEY = "castles-rolagens-session-log-v1";
const MAX_LOG_ENTRIES = 50;

const safeSessionStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(name, value);
    } catch {
      // ignore storage quota errors
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

interface RollLogState {
  entries: RollLogEntry[];
  addEntry: (entry: RollLogEntry) => void;
  removeEntry: (id: string) => void;
  clearLog: () => void;
}

export const useRollLogStore = create<RollLogState>()(
  persist(
    (set) => ({
      entries: [],
      addEntry: (entry) =>
        set((state) => ({
          entries: [entry, ...state.entries].slice(0, MAX_LOG_ENTRIES),
        })),
      removeEntry: (id) =>
        set((state) => ({
          entries: state.entries.filter((item) => item.id !== id),
        })),
      clearLog: () => set({ entries: [] }),
    }),
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(() => safeSessionStorage),
      partialize: (state) => ({ entries: state.entries }),
    },
  ),
);
