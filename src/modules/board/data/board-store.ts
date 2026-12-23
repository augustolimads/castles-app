"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { syncedStorage } from "@/lib/sync/zustand-synced-storage";
import {
  type BoardConnector,
  type BoardDocument,
  type BoardItem,
  type BoardStroke,
  type BoardViewport,
  generateBoardId,
} from "../domain/types";

export const BOARDS_STORAGE_KEY = "boards-data";

export interface CreateBoardInput {
  title: string;
  description?: string;
}

interface BoardStoreState {
  boards: Record<string, BoardDocument>;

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
    },
  ) => void;
  importBoard: (doc: Partial<BoardDocument>) => BoardDocument;
}

export const useBoardStore = create<BoardStoreState>()(
  persist(
    (set, get) => ({
      boards: {},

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
          strokes: existing.strokes.map((s) => ({
            ...s,
            points: s.points.map(([x, y]) => [x, y]),
          })),
          viewport: { ...existing.viewport },
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          boards: { ...state.boards, [newId]: copy },
        }));

        return copy;
      },

      deleteBoard: (id) => {
        set((state) => {
          const next = { ...state.boards };
          delete next[id];
          return { boards: next };
        });
      },

      saveBoardContent: (id, content) => {
        const existing = get().boards[id];
        if (!existing) return;

        const updated: BoardDocument = {
          ...existing,
          items: content.items,
          connectors: content.connectors,
          strokes: content.strokes,
          viewport: content.viewport ?? existing.viewport,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          boards: { ...state.boards, [id]: updated },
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
          strokes: Array.isArray(doc.strokes) ? doc.strokes : [],
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          boards: { ...state.boards, [id]: imported },
        }));

        return imported;
      },
    }),
    {
      name: BOARDS_STORAGE_KEY,
      storage: syncedStorage(),
    },
  ),
);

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
