"use client";

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import {
  flushScheduledSync,
  processSyncQueue,
  syncedLocalStorage,
} from "@/lib/sync";
import { setLocalKeyTimestamp } from "@/lib/sync/sync-timestamps";
import {
  type BoardConnector,
  type BoardDocument,
  type BoardItem,
  type BoardStroke,
  type BoardViewport,
  generateBoardId,
  normalizeBoardStrokes,
} from "../domain/types";

export const BOARDS_STORAGE_KEY = "boards-data";

export interface CreateBoardInput {
  title: string;
  description?: string;
}

/**
 * Storage estritamente local para o Board:
 * - Durante edições no canvas (arrastar, desenhar, pan/zoom), grava apenas no
 *   localStorage sem disparar escritas contínuas no Firebase.
 * - Atualiza o timestamp local para que `fullSync()` ou `syncBoardsToFirebase()`
 *   enviem tudo em uma única gravação quando o usuário sair do quadro ou clicar
 *   em "Sincronizar".
 */
const localOnlyBoardStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
      setLocalKeyTimestamp(name, Date.now());
    } catch (error) {
      console.warn("[board-store] Falha ao salvar localmente:", error);
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

function sanitizeBoardsRecord(
  boards: Record<string, BoardDocument> | undefined,
): Record<string, BoardDocument> {
  if (!boards || typeof boards !== "object") return {};
  const out: Record<string, BoardDocument> = {};
  for (const [id, doc] of Object.entries(boards)) {
    if (!doc || typeof doc !== "object") continue;
    out[id] = {
      ...doc,
      items: Array.isArray(doc.items) ? doc.items : [],
      connectors: Array.isArray(doc.connectors) ? doc.connectors : [],
      strokes: normalizeBoardStrokes(doc.strokes),
      viewport: doc.viewport ?? { x: 0, y: 0, zoom: 1 },
    };
  }
  return out;
}

interface BoardStoreState {
  boards: Record<string, BoardDocument>;
  hasUnsyncedChanges: boolean;

  createBoard: (input: CreateBoardInput) => BoardDocument;
  updateBoardMeta: (
    id: string,
    updates: { title?: string; description?: string },
  ) => BoardDocument | null;
  duplicateBoard: (id: string) => BoardDocument | null;
  deleteBoard: (id: string) => void;
  saveBoardContent: (
    id: string,
    content: {
      items: BoardItem[];
      connectors: BoardConnector[];
      strokes: BoardStroke[];
      viewport?: BoardViewport;
      markDirty?: boolean;
    },
  ) => void;
  importBoard: (doc: Partial<BoardDocument>) => BoardDocument;
  markSynced: () => void;
}

export const useBoardStore = create<BoardStoreState>()(
  persist(
    (set, get) => ({
      boards: {},
      hasUnsyncedChanges: false,

      createBoard: (input) => {
        const now = new Date().toISOString();
        const title = input.title.trim() || "Novo Quadro";
        const id = generateBoardId("board");

        const doc: BoardDocument = {
          id,
          title,
          description: (input.description ?? "").trim(),
          viewport: { x: 0, y: 0, zoom: 1 },
          items: [
            {
              id: generateBoardId("item"),
              kind: "sticky",
              x: 120,
              y: 120,
              w: 220,
              h: 170,
              text: "Bem-vindo ao Board!\n\nDê duplo clique para editar, arraste para organizar ou conecte com fichas e itens do Compendium.",
              color: "amber",
            },
          ],
          connectors: [],
          strokes: [],
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          boards: { ...state.boards, [id]: doc },
          hasUnsyncedChanges: true,
        }));

        return doc;
      },

      updateBoardMeta: (id, updates) => {
        const existing = get().boards[id];
        if (!existing) return null;

        const updated: BoardDocument = {
          ...existing,
          title:
            updates.title !== undefined
              ? updates.title.trim() || existing.title
              : existing.title,
          description:
            updates.description !== undefined
              ? updates.description.trim()
              : existing.description,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          boards: { ...state.boards, [id]: updated },
          hasUnsyncedChanges: true,
        }));

        return updated;
      },

      duplicateBoard: (id) => {
        const existing = get().boards[id];
        if (!existing) return null;
        const now = new Date().toISOString();
        const newId = generateBoardId("board");

        const copy: BoardDocument = {
          ...existing,
          id: newId,
          title: `${existing.title} (Cópia)`,
          items: existing.items.map((item) => ({ ...item })),
          connectors: existing.connectors.map((c) => ({ ...c })),
          strokes: normalizeBoardStrokes(existing.strokes).map((s) => ({
            ...s,
            points: s.points.map((pt) => ({ x: pt.x, y: pt.y })),
          })),
          viewport: { ...existing.viewport },
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          boards: { ...state.boards, [newId]: copy },
          hasUnsyncedChanges: true,
        }));

        return copy;
      },

      deleteBoard: (id) => {
        set((state) => {
          const next = { ...state.boards };
          delete next[id];
          return { boards: next, hasUnsyncedChanges: true };
        });
      },

      saveBoardContent: (id, content) => {
        const existing = get().boards[id];
        if (!existing) return;

        const shouldMarkDirty = content.markDirty !== false;
        const updated: BoardDocument = {
          ...existing,
          items: content.items,
          connectors: content.connectors,
          strokes: normalizeBoardStrokes(content.strokes),
          viewport: content.viewport ?? existing.viewport,
          updatedAt: shouldMarkDirty
            ? new Date().toISOString()
            : existing.updatedAt,
        };

        set((state) => ({
          boards: { ...state.boards, [id]: updated },
          hasUnsyncedChanges: shouldMarkDirty ? true : state.hasUnsyncedChanges,
        }));
      },

      importBoard: (doc) => {
        const now = new Date().toISOString();
        const id = generateBoardId("board");
        const imported: BoardDocument = {
          id,
          title: (doc.title ?? "Quadro Importado").trim() || "Quadro Importado",
          description: (doc.description ?? "").trim(),
          viewport: doc.viewport ?? { x: 0, y: 0, zoom: 1 },
          items: Array.isArray(doc.items) ? doc.items : [],
          connectors: Array.isArray(doc.connectors) ? doc.connectors : [],
          strokes: normalizeBoardStrokes(doc.strokes),
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          boards: { ...state.boards, [id]: imported },
          hasUnsyncedChanges: true,
        }));

        return imported;
      },

      markSynced: () => {
        set({ hasUnsyncedChanges: false });
      },
    }),
    {
      name: BOARDS_STORAGE_KEY,
      storage: createJSONStorage(() => localOnlyBoardStorage),
      partialize: (state) => ({
        boards: sanitizeBoardsRecord(state.boards),
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as {
          boards?: Record<string, BoardDocument>;
        } | null;
        return {
          ...currentState,
          boards: sanitizeBoardsRecord(persisted?.boards),
        };
      },
    },
  ),
);

/**
 * Envia o estado atual de `boards-data` para o Firebase em uma única escrita,
 * garantindo que todos os traços estejam no formato `{ x, y }` (sem arrays aninhados).
 */
export async function syncBoardsToFirebase(): Promise<void> {
  if (typeof window === "undefined") return;

  const sanitizedBoards = sanitizeBoardsRecord(useBoardStore.getState().boards);
  const payload = JSON.stringify({
    state: { boards: sanitizedBoards },
    version: 0,
  });

  // Garante gravação limpa + enfileira no SyncManager (substituindo qualquer op antiga com array aninhado)
  syncedLocalStorage.setItem(BOARDS_STORAGE_KEY, payload);
  flushScheduledSync();
  await processSyncQueue();
  useBoardStore.getState().markSynced();
}

if (typeof window !== "undefined") {
  const globalWindow = window as typeof window & {
    __boardStorageListener?: boolean;
  };
  if (!globalWindow.__boardStorageListener) {
    globalWindow.__boardStorageListener = true;
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === BOARDS_STORAGE_KEY) {
        void useBoardStore.persist.rehydrate();
      }
    });
  }
}
