"use client";

import { create } from "zustand";
import type { TaleSpireRollResultsGroup } from "./types";

export interface LastTaleSpireDispatch {
  formula: string;
  label?: string;
  deeplink: string;
  via: "ts-api" | "ts-urls" | "deeplink";
  rollId?: string;
  sentAt: string;
}

export interface PendingTaleSpireRoll {
  rollId: string;
  formula: string;
  label?: string;
  onResolved?: (
    total: number,
    resultsGroups: TaleSpireRollResultsGroup[],
  ) => void;
  onRemoved?: () => void;
}

interface TaleSpireRuntimeState {
  isInsideTaleSpire: boolean;
  hasInitialized: boolean;
  hasDiceApi: boolean;
  hasUrlsApi: boolean;
  hasCreaturesApi: boolean;
  hasContentPacksApi: boolean;
  lastStateEvent: string | null;
  lastDispatch: LastTaleSpireDispatch | null;
  pendingRolls: Record<string, PendingTaleSpireRoll>;
  setEnvironmentStatus: (status: {
    isInsideTaleSpire: boolean;
    hasInitialized?: boolean;
    hasDiceApi: boolean;
    hasUrlsApi: boolean;
    hasCreaturesApi: boolean;
    hasContentPacksApi: boolean;
    lastStateEvent?: string | null;
  }) => void;
  setLastDispatch: (dispatch: LastTaleSpireDispatch) => void;
  registerPendingRoll: (pending: PendingTaleSpireRoll) => void;
  consumePendingRoll: (rollId: string) => PendingTaleSpireRoll | undefined;
}

export const useTaleSpireRuntimeStore = create<TaleSpireRuntimeState>(
  (set, get) => ({
    isInsideTaleSpire: false,
    hasInitialized: false,
    hasDiceApi: false,
    hasUrlsApi: false,
    hasCreaturesApi: false,
    hasContentPacksApi: false,
    lastStateEvent: null,
    lastDispatch: null,
    pendingRolls: {},
    setEnvironmentStatus: (status) =>
      set((prev) => ({
        isInsideTaleSpire: status.isInsideTaleSpire,
        hasInitialized: status.hasInitialized ?? prev.hasInitialized,
        hasDiceApi: status.hasDiceApi,
        hasUrlsApi: status.hasUrlsApi,
        hasCreaturesApi: status.hasCreaturesApi,
        hasContentPacksApi: status.hasContentPacksApi,
        lastStateEvent:
          status.lastStateEvent !== undefined
            ? status.lastStateEvent
            : prev.lastStateEvent,
      })),
    setLastDispatch: (dispatch) => set({ lastDispatch: dispatch }),
    registerPendingRoll: (pending) =>
      set((state) => ({
        pendingRolls: {
          ...state.pendingRolls,
          [pending.rollId]: pending,
        },
      })),
    consumePendingRoll: (rollId) => {
      const current = get().pendingRolls[rollId];
      if (!current) return undefined;
      set((state) => {
        const next = { ...state.pendingRolls };
        delete next[rollId];
        return { pendingRolls: next };
      });
      return current;
    },
  }),
);
