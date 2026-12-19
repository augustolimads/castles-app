"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { syncedStorage } from "@/lib/sync/zustand-synced-storage";
import {
  normalizeTableLookupKey,
  type RollTableImportItem,
} from "../domain/table-import";
import {
  generateRollTableId,
  generateRollTableRowId,
  type RollTable,
  type RollTableInput,
  type RollTableRow,
} from "../domain/types";

const STORAGE_KEY = "roll-tables-data";

function buildDefaultTables(): RollTable[] {
  const now = new Date().toISOString();
  return [
    {
      id: "tbl-teste-de-reacao",
      name: "Teste de Reação",
      description:
        "Tabela clássica de reação inicial de monstros e NPCs ao encontrar o grupo (role 2d6 e aplique o modificador de Carisma).",
      thumbnail: "",
      tags: ["reação", "encontro", "mestre"],
      formula: "2d6",
      drawWithReplacement: true,
      displayRollToLog: true,
      rows: [
        {
          id: "row-reacao-1",
          type: "text",
          text: "Ataca imediatamente",
          weight: 2,
          rangeMin: 2,
          rangeMax: 3,
          drawn: false,
        },
        {
          id: "row-reacao-2",
          type: "text",
          text: "Ameaça (role novamente -4)",
          weight: 3,
          rangeMin: 4,
          rangeMax: 6,
          drawn: false,
        },
        {
          id: "row-reacao-3",
          type: "text",
          text: "Desconfiado (role novamente em 1 rodada)",
          weight: 3,
          rangeMin: 7,
          rangeMax: 9,
          drawn: false,
        },
        {
          id: "row-reacao-4",
          type: "text",
          text: "Neutro (role novamente em 1 rodada +4)",
          weight: 2,
          rangeMin: 10,
          rangeMax: 11,
          drawn: false,
        },
        {
          id: "row-reacao-5",
          type: "text",
          text: "Amigável",
          weight: 1,
          rangeMin: 12,
          rangeMax: 12,
          drawn: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export interface ImportTablesBatchResult {
  createdCount: number;
  updatedCount: number;
  totalProcessed: number;
  unresolvedLinks: number;
}

interface RollTablesState {
  tables: Record<string, RollTable>;
  initialized: boolean;

  createTable: (input: RollTableInput) => RollTable;
  updateTable: (id: string, input: RollTableInput) => RollTable | null;
  importTablesBatch: (items: RollTableImportItem[]) => ImportTablesBatchResult;
  duplicateTable: (id: string) => RollTable | null;
  deleteTable: (id: string) => void;
  markRowsDrawn: (id: string, rowIds: string[], drawn?: boolean) => void;
  resetDrawnRows: (id: string) => void;
}

const initialSeed = Object.fromEntries(
  buildDefaultTables().map((table) => [table.id, table]),
);

export const useRollTablesStore = create<RollTablesState>()(
  persist(
    (set, get) => ({
      tables: initialSeed,
      initialized: true,

      createTable: (input) => {
        const now = new Date().toISOString();
        const id = generateRollTableId();
        const table: RollTable = {
          id,
          name: input.name.trim() || "Nova Tabela",
          description: input.description.trim(),
          thumbnail: input.thumbnail.trim(),
          tags: Array.from(
            new Set(
              input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
            ),
          ),
          formula: input.formula.trim() || "1d6",
          drawWithReplacement: input.drawWithReplacement,
          displayRollToLog: input.displayRollToLog,
          rows: input.rows.map((row) => ({
            ...row,
            id: row.id || generateRollTableRowId(),
          })),
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          tables: { ...state.tables, [id]: table },
        }));

        return table;
      },

      updateTable: (id, input) => {
        const existing = get().tables[id];
        if (!existing) return null;

        const updated: RollTable = {
          ...existing,
          name: input.name.trim() || existing.name,
          description: input.description.trim(),
          thumbnail: input.thumbnail.trim(),
          tags: Array.from(
            new Set(
              input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
            ),
          ),
          formula: input.formula.trim() || "1d6",
          drawWithReplacement: input.drawWithReplacement,
          displayRollToLog: input.displayRollToLog,
          rows: input.rows.map((row) => ({
            ...row,
            id: row.id || generateRollTableRowId(),
          })),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          tables: { ...state.tables, [id]: updated },
        }));

        return updated;
      },

      importTablesBatch: (items) => {
        const currentTables = get().tables;
        const nextTables: Record<string, RollTable> = { ...currentTables };
        const nameKeyToId = new Map<string, string>();

        for (const existing of Object.values(currentTables)) {
          const key = normalizeTableLookupKey(existing.name);
          if (key) nameKeyToId.set(key, existing.id);
        }

        const now = new Date().toISOString();
        const createdIds = new Set<string>();
        const updatedIds = new Set<string>();

        // Passo 1: determina IDs finais (upsert por id ou nome normalizado) para permitir vínculos entre tabelas do mesmo lote
        const resolvedItems = items.map((item) => {
          const nameKey = normalizeTableLookupKey(item.name);
          const matchedById = item.id ? nextTables[item.id] : undefined;
          const matchedIdByName = nameKey
            ? nameKeyToId.get(nameKey)
            : undefined;
          const existing =
            matchedById ??
            (matchedIdByName ? nextTables[matchedIdByName] : undefined);

          const finalId =
            existing?.id ??
            (item.id && !nextTables[item.id] ? item.id : generateRollTableId());

          if (existing && !createdIds.has(finalId)) {
            updatedIds.add(finalId);
          } else {
            createdIds.add(finalId);
          }

          if (nameKey) {
            nameKeyToId.set(nameKey, finalId);
          }

          return { item, finalId, existing };
        });

        // Passo 2: monta as linhas resolvendo targetTableName / targetTableId
        let unresolvedLinks = 0;

        for (const { item, finalId, existing } of resolvedItems) {
          const rows: RollTableRow[] = item.rows.map((row) => {
            const { targetTableName, ...baseRow } = row;
            let resolvedTargetId = baseRow.targetTableId;

            if (baseRow.type === "table") {
              if (resolvedTargetId && !nextTables[resolvedTargetId]) {
                // Verifica se o ID informado pertence a algum item deste lote
                const inBatch = resolvedItems.find(
                  (entry) => entry.finalId === resolvedTargetId,
                );
                if (!inBatch) {
                  resolvedTargetId = undefined;
                }
              }

              if (!resolvedTargetId && targetTableName) {
                const targetKey = normalizeTableLookupKey(targetTableName);
                resolvedTargetId = targetKey
                  ? nameKeyToId.get(targetKey)
                  : undefined;
              }

              if (!resolvedTargetId) {
                unresolvedLinks += 1;
              }
            }

            return {
              ...baseRow,
              id: baseRow.id || generateRollTableRowId(),
              ...(resolvedTargetId ? { targetTableId: resolvedTargetId } : {}),
            };
          });

          nextTables[finalId] = {
            id: finalId,
            name: item.name.trim() || existing?.name || "Nova Tabela",
            description: item.description.trim(),
            thumbnail: item.thumbnail.trim(),
            tags: Array.from(
              new Set(
                item.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
              ),
            ),
            formula: item.formula.trim() || "1d6",
            drawWithReplacement: item.drawWithReplacement,
            displayRollToLog: item.displayRollToLog,
            rows,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          };
        }

        set({ tables: nextTables });

        return {
          createdCount: createdIds.size,
          updatedCount: updatedIds.size,
          totalProcessed: items.length,
          unresolvedLinks,
        };
      },

      duplicateTable: (id) => {
        const source = get().tables[id];
        if (!source) return null;

        const now = new Date().toISOString();
        const newId = generateRollTableId();
        const copy: RollTable = {
          ...source,
          id: newId,
          name: `${source.name} (cópia)`,
          rows: source.rows.map((row) => ({
            ...row,
            id: generateRollTableRowId(),
            drawn: false,
          })),
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          tables: { ...state.tables, [newId]: copy },
        }));

        return copy;
      },

      deleteTable: (id) => {
        set((state) => {
          const next = { ...state.tables };
          delete next[id];
          return { tables: next };
        });
      },

      markRowsDrawn: (id, rowIds, drawn = true) => {
        const existing = get().tables[id];
        if (!existing || rowIds.length === 0) return;

        const targetSet = new Set(rowIds);
        const updated: RollTable = {
          ...existing,
          rows: existing.rows.map((row) =>
            targetSet.has(row.id) ? { ...row, drawn } : row,
          ),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          tables: { ...state.tables, [id]: updated },
        }));
      },

      resetDrawnRows: (id) => {
        const existing = get().tables[id];
        if (!existing) return;

        const updated: RollTable = {
          ...existing,
          rows: existing.rows.map((row) => ({ ...row, drawn: false })),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          tables: { ...state.tables, [id]: updated },
        }));
      },
    }),
    {
      name: STORAGE_KEY,
      storage: syncedStorage(),
      partialize: (state) => ({
        tables: state.tables,
        initialized: state.initialized,
      }),
    },
  ),
);

if (typeof window !== "undefined") {
  const globalWindow = window as typeof window & {
    __rollTablesStorageListener?: boolean;
  };
  if (!globalWindow.__rollTablesStorageListener) {
    globalWindow.__rollTablesStorageListener = true;
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === STORAGE_KEY) {
        void useRollTablesStore.persist.rehydrate();
      }
    });
  }
}
