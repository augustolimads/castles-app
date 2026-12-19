"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { syncedStorage } from "@/lib/sync/zustand-synced-storage";
import {
  extractReferencedNoteIds,
  generateWikiId,
  isWikiNoteCategory,
  normalizeWikiTags,
  type WikiBook,
  type WikiNote,
  type WikiNoteCategory,
} from "../domain/types";

export const WIKI_STORAGE_KEY = "wiki-data";

export interface WikiBookInput {
  title: string;
  description?: string;
  coverImage?: string;
}

export interface WikiNoteInput {
  title: string;
  category?: WikiNoteCategory;
  image?: string;
  tags?: string[];
  content?: string;
}

interface WikiStoreState {
  wikis: Record<string, WikiBook>;
  notes: Record<string, WikiNote>;

  createWiki: (input: WikiBookInput) => WikiBook;
  updateWiki: (id: string, updates: Partial<WikiBookInput>) => WikiBook | null;
  deleteWiki: (id: string) => void;

  createNote: (wikiId: string, input: WikiNoteInput) => WikiNote | null;
  updateNote: (
    noteId: string,
    updates: Partial<WikiNoteInput>,
  ) => WikiNote | null;
  deleteNote: (noteId: string) => void;
}

export const useWikiStore = create<WikiStoreState>()(
  persist(
    (set, get) => ({
      wikis: {},
      notes: {},

      createWiki: (input) => {
        const now = new Date().toISOString();
        const title = input.title.trim() || "Nova Campanha";
        const id = generateWikiId("wiki", title);

        const wiki: WikiBook = {
          id,
          title,
          description: (input.description ?? "").trim(),
          coverImage: (input.coverImage ?? "").trim(),
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          wikis: { ...state.wikis, [id]: wiki },
        }));

        return wiki;
      },

      updateWiki: (id, updates) => {
        const existing = get().wikis[id];
        if (!existing) return null;

        const updated: WikiBook = {
          ...existing,
          title:
            updates.title !== undefined
              ? updates.title.trim() || existing.title
              : existing.title,
          description:
            updates.description !== undefined
              ? updates.description.trim()
              : existing.description,
          coverImage:
            updates.coverImage !== undefined
              ? updates.coverImage.trim()
              : existing.coverImage,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          wikis: { ...state.wikis, [id]: updated },
        }));

        return updated;
      },

      deleteWiki: (id) => {
        set((state) => {
          const nextWikis = { ...state.wikis };
          delete nextWikis[id];

          const nextNotes: Record<string, WikiNote> = {};
          for (const [noteId, note] of Object.entries(state.notes)) {
            if (note.wikiId !== id) {
              nextNotes[noteId] = note;
            }
          }

          return { wikis: nextWikis, notes: nextNotes };
        });
      },

      createNote: (wikiId, input) => {
        const wiki = get().wikis[wikiId];
        if (!wiki) return null;

        const now = new Date().toISOString();
        const title = input.title.trim() || "Nova Nota";
        const id = generateWikiId("nota", title);
        const category: WikiNoteCategory = isWikiNoteCategory(input.category)
          ? input.category
          : "lore";

        const note: WikiNote = {
          id,
          wikiId,
          title,
          category,
          image: (input.image ?? "").trim(),
          tags: normalizeWikiTags(input.tags ?? []),
          content: input.content ?? "",
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          notes: { ...state.notes, [id]: note },
          wikis: {
            ...state.wikis,
            [wikiId]: { ...wiki, updatedAt: now },
          },
        }));

        return note;
      },

      updateNote: (noteId, updates) => {
        const existing = get().notes[noteId];
        if (!existing) return null;

        const now = new Date().toISOString();
        const updated: WikiNote = {
          ...existing,
          title:
            updates.title !== undefined
              ? updates.title.trim() || existing.title
              : existing.title,
          category:
            updates.category !== undefined &&
            isWikiNoteCategory(updates.category)
              ? updates.category
              : existing.category,
          image:
            updates.image !== undefined ? updates.image.trim() : existing.image,
          tags:
            updates.tags !== undefined
              ? normalizeWikiTags(updates.tags)
              : existing.tags,
          content:
            updates.content !== undefined ? updates.content : existing.content,
          updatedAt: now,
        };

        set((state) => {
          const parentWiki = state.wikis[existing.wikiId];
          return {
            notes: { ...state.notes, [noteId]: updated },
            wikis: parentWiki
              ? {
                  ...state.wikis,
                  [existing.wikiId]: { ...parentWiki, updatedAt: now },
                }
              : state.wikis,
          };
        });

        return updated;
      },

      deleteNote: (noteId) => {
        set((state) => {
          const existing = state.notes[noteId];
          if (!existing) return state;

          const nextNotes = { ...state.notes };
          delete nextNotes[noteId];

          const parentWiki = state.wikis[existing.wikiId];
          return {
            notes: nextNotes,
            wikis: parentWiki
              ? {
                  ...state.wikis,
                  [existing.wikiId]: {
                    ...parentWiki,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : state.wikis,
          };
        });
      },
    }),
    {
      name: WIKI_STORAGE_KEY,
      storage: syncedStorage(),
      partialize: (state) => ({
        wikis: state.wikis,
        notes: state.notes,
      }),
    },
  ),
);

if (typeof window !== "undefined") {
  const globalWindow = window as typeof window & {
    __wikiStorageListener?: boolean;
  };
  if (!globalWindow.__wikiStorageListener) {
    globalWindow.__wikiStorageListener = true;
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === WIKI_STORAGE_KEY) {
        void useWikiStore.persist.rehydrate();
      }
    });
  }
}

export function getBacklinksForWikiNote(
  notesMap: Record<string, WikiNote>,
  wikiId: string,
  targetNoteId: string,
): WikiNote[] {
  return Object.values(notesMap)
    .filter((note) => {
      if (note.wikiId !== wikiId || note.id === targetNoteId) return false;
      const refs = extractReferencedNoteIds(note.content, wikiId);
      return refs.includes(targetNoteId);
    })
    .sort((a, b) =>
      a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
    );
}
