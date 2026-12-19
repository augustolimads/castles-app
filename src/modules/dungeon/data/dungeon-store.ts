"use client";

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "@/modules/compendium-v2/data/client-fetch";
import {
  applyPatchToCells,
  clampDungeonDimensions,
  computeAutoWallPatch,
  computeDividerPatch,
  expandMapGrid,
  resizeMapCells,
} from "../domain/grid-ops";
import { DUNGEON_THEMES } from "../domain/themes";
import {
  type CellPatch,
  cellKey,
  type DungeonMap,
  type DungeonThemeId,
  type GridExpansionDelta,
  generateDungeonId,
} from "../domain/types";
import { generateDungeonThumbnail } from "../engine/renderer";

export type DungeonSyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "pending"
  | "offline"
  | "error";

interface MapHistory {
  undo: CellPatch[];
  redo: CellPatch[];
}

interface DungeonStoreState {
  maps: Record<string, DungeonMap>;
  pendingUpsertIds: string[];
  pendingDeleteIds: string[];
  syncStatus: DungeonSyncStatus;
  lastSyncedAt: number | null;
  lastError: string | null;
  cacheUid: string | null;
  hasLoadedRemote: boolean;
  isInitialLoading: boolean;

  ensureSyncedForUser: (uid: string | null) => void;
  syncNow: (options?: { forcePull?: boolean }) => Promise<void>;
  createMap: (params: {
    name: string;
    description?: string;
    width?: number;
    height?: number;
    theme?: DungeonThemeId;
    ownerId: string | null;
    ownerName?: string | null;
    withSampleContent?: boolean;
  }) => DungeonMap;
  duplicateMap: (
    sourceId: string,
    ownerId: string | null,
    ownerName?: string | null,
  ) => DungeonMap | null;
  importMapJson: (
    raw: Partial<DungeonMap>,
    ownerId: string | null,
    ownerName?: string | null,
  ) => DungeonMap;
  updateMapMeta: (
    id: string,
    updates: Partial<
      Pick<
        DungeonMap,
        "name" | "description" | "theme" | "showGrid" | "gridSizeFt"
      >
    >,
  ) => void;
  resizeMap: (id: string, width: number, height: number) => void;
  expandMap: (
    id: string,
    delta: GridExpansionDelta,
  ) => { north: number; south: number; east: number; west: number } | null;
  clearMap: (id: string) => void;
  applyPatch: (id: string, patch: CellPatch) => void;
  undo: (id: string) => string[];
  redo: (id: string) => string[];
  canUndo: (id: string) => boolean;
  canRedo: (id: string) => boolean;
  deleteMap: (id: string) => void;
  refreshThumbnail: (id: string) => void;
}

const STORAGE_KEY = "castles-dungeons-v1";
const SYNC_DEBOUNCE_MS = 2000;
const MAX_HISTORY = 100;

const historyByMap = new Map<string, MapHistory>();

function getHistory(id: string): MapHistory {
  let hist = historyByMap.get(id);
  if (!hist) {
    hist = { undo: [], redo: [] };
    historyByMap.set(id, hist);
  }
  return hist;
}

const safeLocalStorage: StateStorage = {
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
    } catch (error) {
      console.warn("[dungeon-store] Falha ao salvar no localStorage:", error);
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

function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight: Promise<void> | null = null;
let needsFollowUp = false;
let listenersAttached = false;
let lastEnsuredUid: string | null | undefined;

function scheduleSync(delayMs = SYNC_DEBOUNCE_MS) {
  if (typeof window === "undefined") return;
  const uid = useDungeonStore.getState().cacheUid;
  // Usuários não logados usam 100% localStorage sem erro de 401
  if (!uid) return;

  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void useDungeonStore.getState().syncNow();
  }, delayMs);
}

function attachListeners() {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;

  window.addEventListener("online", () => {
    const state = useDungeonStore.getState();
    if (
      state.cacheUid &&
      (state.pendingUpsertIds.length > 0 || state.pendingDeleteIds.length > 0)
    ) {
      void state.syncNow();
    }
  });

  window.addEventListener("offline", () => {
    useDungeonStore.setState({ syncStatus: "offline" });
  });
}

function buildSampleCells(map: DungeonMap): DungeonMap {
  const theme = DUNGEON_THEMES[map.theme] ?? DUNGEON_THEMES.crosshatch;
  let curr = map;

  // Sala de entrada (4x4)
  const room1Coords = [];
  for (let r = 3; r <= 9; r += 2) {
    for (let c = 3; c <= 9; c += 2) room1Coords.push({ r, c });
  }
  const p1 = computeAutoWallPatch(curr, room1Coords, theme.defaultFloor);
  if (p1) curr = { ...curr, cells: applyPatchToCells(curr.cells, p1) };

  // Corredor (2x5)
  const hallCoords = [];
  for (let r = 5; r <= 7; r += 2) {
    for (let c = 11; c <= 17; c += 2) hallCoords.push({ r, c });
  }
  const p2 = computeAutoWallPatch(curr, hallCoords, theme.defaultFloor);
  if (p2) curr = { ...curr, cells: applyPatchToCells(curr.cells, p2) };

  // Salão principal (6x6)
  const room2Coords = [];
  for (let r = 3; r <= 13; r += 2) {
    for (let c = 19; c <= 29; c += 2) room2Coords.push({ r, c });
  }
  const p3 = computeAutoWallPatch(curr, room2Coords, theme.defaultFloor);
  if (p3) curr = { ...curr, cells: applyPatchToCells(curr.cells, p3) };

  // Câmara secreta (3x3)
  const secretCoords = [];
  for (let r = 13; r <= 17; r += 2) {
    for (let c = 5; c <= 9; c += 2) secretCoords.push({ r, c });
  }
  const p4 = computeAutoWallPatch(curr, secretCoords, "#f5f5f4");
  if (p4) curr = { ...curr, cells: applyPatchToCells(curr.cells, p4) };

  // Portas
  const d1 = computeDividerPatch(
    curr,
    [
      { r: 5, c: 10 },
      { r: 7, c: 10 },
    ],
    "wall",
  );
  if (d1) curr = { ...curr, cells: applyPatchToCells(curr.cells, d1) };
  const d2 = computeDividerPatch(curr, [{ r: 5, c: 10 }], "door");
  if (d2) curr = { ...curr, cells: applyPatchToCells(curr.cells, d2) };
  const d3 = computeDividerPatch(
    curr,
    [
      { r: 5, c: 18 },
      { r: 7, c: 18 },
    ],
    "double-door",
  );
  if (d3) curr = { ...curr, cells: applyPatchToCells(curr.cells, d3) };
  const d4 = computeDividerPatch(curr, [{ r: 10, c: 7 }], "secret-door", true);
  if (d4) curr = { ...curr, cells: applyPatchToCells(curr.cells, d4) };

  // Estruturas, tokens e rótulos
  const cells = { ...curr.cells };
  cells[cellKey(3, 3)] = {
    ...cells[cellKey(3, 3)],
    structure: { kind: "stairs-straight", rotation: 180 },
  };
  cells[cellKey(5, 21)] = {
    ...cells[cellKey(5, 21)],
    structure: { kind: "pillar-round", rotation: 0 },
  };
  cells[cellKey(5, 27)] = {
    ...cells[cellKey(5, 27)],
    structure: { kind: "pillar-round", rotation: 0 },
  };
  cells[cellKey(11, 21)] = {
    ...cells[cellKey(11, 21)],
    structure: { kind: "pillar-round", rotation: 0 },
  };
  cells[cellKey(11, 27)] = {
    ...cells[cellKey(11, 27)],
    structure: { kind: "pillar-round", rotation: 0 },
  };
  cells[cellKey(7, 25)] = {
    ...cells[cellKey(7, 25)],
    structure: { kind: "altar", rotation: 0 },
  };
  cells[cellKey(9, 25)] = {
    ...cells[cellKey(9, 25)],
    token: { iconId: "skull", color: "#dc2626", rotation: 0 },
  };
  cells[cellKey(15, 7)] = {
    ...cells[cellKey(15, 7)],
    structure: { kind: "chest", rotation: 0 },
    gmOnly: true,
  };
  cells[cellKey(7, 5)] = {
    ...cells[cellKey(7, 5)],
    text: { value: "1", color: theme.defaultInk, rotation: 0, size: "md" },
  };
  cells[cellKey(5, 25)] = {
    ...cells[cellKey(5, 25)],
    text: { value: "2", color: theme.defaultInk, rotation: 0, size: "md" },
  };

  return { ...curr, cells };
}

export async function fetchRemoteDungeonById(
  id: string,
): Promise<{ map: DungeonMap; isOwner: boolean } | null> {
  const response = await fetchCompendiumApi(`/api/dungeons/${id}`, {
    cache: "no-store",
  });
  if (response.status === 404) return null;
  return parseCompendiumResponse<{ map: DungeonMap; isOwner: boolean }>(
    response,
    "Falha ao carregar mapa",
  );
}

export const useDungeonStore = create<DungeonStoreState>()(
  persist(
    (set, get) => ({
      maps: {},
      pendingUpsertIds: [],
      pendingDeleteIds: [],
      syncStatus: "idle",
      lastSyncedAt: null,
      lastError: null,
      cacheUid: null,
      hasLoadedRemote: false,
      isInitialLoading: false,

      ensureSyncedForUser: (uid) => {
        attachListeners();
        const state = get();
        const uidChanged = state.cacheUid !== uid;

        if (!uid) {
          if (uidChanged) {
            const localOnlyMaps: Record<string, DungeonMap> = {};
            for (const [id, map] of Object.entries(state.maps)) {
              if (!map.ownerId) {
                localOnlyMaps[id] = map;
              }
            }
            set({
              cacheUid: null,
              maps: localOnlyMaps,
              pendingUpsertIds: [],
              pendingDeleteIds: [],
              hasLoadedRemote: false,
              syncStatus: "idle",
            });
          }
          lastEnsuredUid = null;
          return;
        }

        const alreadyEnsured =
          lastEnsuredUid === uid &&
          (state.hasLoadedRemote || state.isInitialLoading);

        if (alreadyEnsured && !uidChanged) {
          if (
            (state.pendingUpsertIds.length > 0 ||
              state.pendingDeleteIds.length > 0) &&
            isOnline()
          ) {
            scheduleSync(400);
          }
          return;
        }

        lastEnsuredUid = uid;
        if (uidChanged) {
          // Vincula mapas criados offline (ownerId === null) ao usuário que acabou de logar
          const nextMaps: Record<string, DungeonMap> = {};
          const newlyQueued = new Set(state.pendingUpsertIds);
          for (const [id, map] of Object.entries(state.maps)) {
            if (!map.ownerId) {
              nextMaps[id] = { ...map, ownerId: uid };
              newlyQueued.add(id);
            } else if (map.ownerId === uid) {
              nextMaps[id] = map;
            }
          }
          set({
            cacheUid: uid,
            maps: nextMaps,
            pendingUpsertIds: Array.from(newlyQueued),
            hasLoadedRemote: false,
          });
          void get().syncNow({ forcePull: true });
          return;
        }

        if (!state.hasLoadedRemote) {
          void get().syncNow({ forcePull: true });
        } else if (
          state.pendingUpsertIds.length > 0 ||
          state.pendingDeleteIds.length > 0
        ) {
          void get().syncNow();
        }
      },

      syncNow: async (options) => {
        if (typeof window === "undefined") return;
        const uid = get().cacheUid;
        if (!uid) return;

        if (!isOnline()) {
          set({ syncStatus: "offline", isInitialLoading: false });
          return;
        }

        if (syncInFlight) {
          needsFollowUp = true;
          return syncInFlight;
        }

        const run = async () => {
          const initial = get();
          const showInitial =
            Object.keys(initial.maps).length === 0 && !initial.hasLoadedRemote;

          set({
            syncStatus: "syncing",
            lastError: null,
            ...(showInitial ? { isInitialLoading: true } : {}),
          });

          try {
            // 1. Push deletes
            while (get().pendingDeleteIds.length > 0) {
              const targetId = get().pendingDeleteIds[0];
              if (!targetId) break;
              const res = await fetchCompendiumApi(
                `/api/dungeons/${targetId}`,
                {
                  method: "DELETE",
                },
              );
              if (res.status !== 404) {
                await parseCompendiumResponse<{ success: boolean }>(
                  res,
                  "Falha ao sincronizar exclusão do mapa",
                );
              }
              set((state) => ({
                pendingDeleteIds: state.pendingDeleteIds.filter(
                  (id) => id !== targetId,
                ),
              }));
            }

            // 2. Push upserts (coalesced: 1 PUT por mapa alterado)
            while (get().pendingUpsertIds.length > 0) {
              const targetId = get().pendingUpsertIds[0];
              if (!targetId) break;
              const mapToSave = get().maps[targetId];
              if (!mapToSave) {
                set((state) => ({
                  pendingUpsertIds: state.pendingUpsertIds.filter(
                    (id) => id !== targetId,
                  ),
                }));
                continue;
              }

              const res = await fetchCompendiumApi(
                `/api/dungeons/${targetId}`,
                {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(mapToSave),
                },
              );
              const saved = await parseCompendiumResponse<DungeonMap>(
                res,
                "Falha ao sincronizar mapa",
              );

              set((state) => ({
                pendingUpsertIds: state.pendingUpsertIds.filter(
                  (id) => id !== targetId,
                ),
                maps: {
                  ...state.maps,
                  [saved.id]:
                    state.maps[saved.id]?.updatedAt > saved.updatedAt
                      ? state.maps[saved.id]
                      : saved,
                },
              }));
            }

            // 3. Pull apenas quando solicitado (1ª carga / clique manual)
            if (options?.forcePull || !get().hasLoadedRemote) {
              const res = await fetchCompendiumApi("/api/dungeons", {
                cache: "no-store",
              });
              const data = await parseCompendiumResponse<{
                maps: DungeonMap[];
              }>(res, "Falha ao carregar mapas salvos");

              set((state) => {
                const pendingUpserts = new Set(state.pendingUpsertIds);
                const pendingDeletes = new Set(state.pendingDeleteIds);
                const merged: Record<string, DungeonMap> = {};

                for (const remote of data.maps) {
                  if (pendingDeletes.has(remote.id)) continue;
                  const local = state.maps[remote.id];
                  if (local && pendingUpserts.has(remote.id)) {
                    merged[remote.id] = local;
                  } else {
                    merged[remote.id] = remote;
                  }
                }

                // Mantém mapas locais ainda pendentes de envio
                for (const id of state.pendingUpsertIds) {
                  if (state.maps[id]) merged[id] = state.maps[id];
                }

                return {
                  maps: merged,
                  hasLoadedRemote: true,
                  isInitialLoading: false,
                  lastSyncedAt: Date.now(),
                  syncStatus:
                    state.pendingUpsertIds.length > 0 ||
                    state.pendingDeleteIds.length > 0
                      ? "pending"
                      : "synced",
                  lastError: null,
                };
              });
            } else {
              set((state) => ({
                isInitialLoading: false,
                lastSyncedAt: Date.now(),
                syncStatus:
                  state.pendingUpsertIds.length > 0 ||
                  state.pendingDeleteIds.length > 0
                    ? "pending"
                    : "synced",
              }));
            }
          } catch (error) {
            set({
              isInitialLoading: false,
              syncStatus: isOnline() ? "error" : "offline",
              lastError:
                error instanceof Error
                  ? error.message
                  : "Erro ao sincronizar mapas",
            });
          } finally {
            syncInFlight = null;
            if (needsFollowUp) {
              needsFollowUp = false;
              if (
                isOnline() &&
                (get().pendingUpsertIds.length > 0 ||
                  get().pendingDeleteIds.length > 0)
              ) {
                scheduleSync(500);
              }
            }
          }
        };

        syncInFlight = run();
        return syncInFlight;
      },

      createMap: ({
        name,
        description = "",
        width = 32,
        height = 24,
        theme = "crosshatch",
        ownerId,
        ownerName = null,
        withSampleContent = false,
      }) => {
        const nowIso = new Date().toISOString();
        const id = generateDungeonId();
        const themeDef = DUNGEON_THEMES[theme] ?? DUNGEON_THEMES.crosshatch;

        const dims = clampDungeonDimensions(width, height);
        let map: DungeonMap = {
          id,
          name: name.trim() || "Nova Masmorra",
          description: description.trim(),
          ownerId,
          ownerName,
          width: dims.width,
          height: dims.height,
          theme,
          showGrid: !themeDef.hideGridByDefault,
          gridSizeFt: 5,
          cells: {},
          thumbnail: "",
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        if (withSampleContent) {
          map = buildSampleCells(map);
        }
        map = { ...map, thumbnail: generateDungeonThumbnail(map) };

        set((state) => ({
          maps: { ...state.maps, [id]: map },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync(400);
        return map;
      },

      duplicateMap: (sourceId, ownerId, ownerName = null) => {
        const source = get().maps[sourceId];
        if (!source) return null;

        const nowIso = new Date().toISOString();
        const id = generateDungeonId();
        const copy: DungeonMap = {
          ...source,
          id,
          name: `${source.name} (cópia)`,
          ownerId,
          ownerName,
          cells: JSON.parse(JSON.stringify(source.cells)),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        copy.thumbnail = generateDungeonThumbnail(copy);

        set((state) => ({
          maps: { ...state.maps, [id]: copy },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync(400);
        return copy;
      },

      importMapJson: (raw, ownerId, ownerName = null) => {
        const nowIso = new Date().toISOString();
        const id = generateDungeonId();
        const theme: DungeonThemeId =
          raw.theme && raw.theme in DUNGEON_THEMES ? raw.theme : "crosshatch";
        const dims = clampDungeonDimensions(
          Number(raw.width) || 32,
          Number(raw.height) || 24,
        );
        const imported: DungeonMap = {
          id,
          name: String(raw.name || "Mapa Importado").trim(),
          description: String(raw.description || ""),
          ownerId,
          ownerName,
          width: dims.width,
          height: dims.height,
          theme,
          showGrid: raw.showGrid !== false,
          gridSizeFt: Math.max(1, Math.min(100, Number(raw.gridSizeFt) || 5)),
          cells:
            raw.cells && typeof raw.cells === "object" ? { ...raw.cells } : {},
          thumbnail: "",
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        imported.thumbnail = generateDungeonThumbnail(imported);

        set((state) => ({
          maps: { ...state.maps, [id]: imported },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync(400);
        return imported;
      },

      updateMapMeta: (id, updates) => {
        const existing = get().maps[id];
        if (!existing) return;

        const updated: DungeonMap = {
          ...existing,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        if (updates.theme !== undefined || updates.showGrid !== undefined) {
          updated.thumbnail = generateDungeonThumbnail(updated);
        }

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
      },

      resizeMap: (id, width, height) => {
        const existing = get().maps[id];
        if (!existing) return;

        const { width: clampedW, height: clampedH } = clampDungeonDimensions(
          width,
          height,
        );
        const nextCells = resizeMapCells(existing.cells, clampedW, clampedH);
        const updated: DungeonMap = {
          ...existing,
          width: clampedW,
          height: clampedH,
          cells: nextCells,
          updatedAt: new Date().toISOString(),
        };
        updated.thumbnail = generateDungeonThumbnail(updated);
        historyByMap.delete(id);

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
      },

      expandMap: (id, delta) => {
        const existing = get().maps[id];
        if (!existing) return null;

        const result = expandMapGrid(
          existing.cells,
          existing.width,
          existing.height,
          delta,
        );
        const { applied } = result;
        if (
          applied.north === 0 &&
          applied.south === 0 &&
          applied.east === 0 &&
          applied.west === 0
        ) {
          return applied;
        }

        const updated: DungeonMap = {
          ...existing,
          width: result.width,
          height: result.height,
          cells: result.cells,
          updatedAt: new Date().toISOString(),
        };
        updated.thumbnail = generateDungeonThumbnail(updated);
        historyByMap.delete(id);

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
        return applied;
      },

      clearMap: (id) => {
        const existing = get().maps[id];
        if (!existing || Object.keys(existing.cells).length === 0) return;

        const patch: CellPatch = {
          before: Object.fromEntries(
            Object.entries(existing.cells).map(([k, v]) => [k, v]),
          ),
          after: Object.fromEntries(
            Object.keys(existing.cells).map((k) => [k, null]),
          ),
        };
        get().applyPatch(id, patch);
      },

      applyPatch: (id, patch) => {
        const existing = get().maps[id];
        if (!existing) return;

        const hist = getHistory(id);
        hist.undo.push(patch);
        if (hist.undo.length > MAX_HISTORY) {
          hist.undo.shift();
        }
        hist.redo = [];

        const nextCells = applyPatchToCells(existing.cells, patch, "redo");
        const updated: DungeonMap = {
          ...existing,
          cells: nextCells,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
      },

      undo: (id) => {
        const existing = get().maps[id];
        if (!existing) return [];
        const hist = getHistory(id);
        const patch = hist.undo.pop();
        if (!patch) return [];
        hist.redo.push(patch);

        const nextCells = applyPatchToCells(existing.cells, patch, "undo");
        const updated: DungeonMap = {
          ...existing,
          cells: nextCells,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
        return Object.keys(patch.before);
      },

      redo: (id) => {
        const existing = get().maps[id];
        if (!existing) return [];
        const hist = getHistory(id);
        const patch = hist.redo.pop();
        if (!patch) return [];
        hist.undo.push(patch);

        const nextCells = applyPatchToCells(existing.cells, patch, "redo");
        const updated: DungeonMap = {
          ...existing,
          cells: nextCells,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          maps: { ...state.maps, [id]: updated },
          pendingUpsertIds: state.cacheUid
            ? Array.from(new Set([...state.pendingUpsertIds, id]))
            : state.pendingUpsertIds,
          syncStatus: state.cacheUid
            ? isOnline()
              ? "pending"
              : "offline"
            : state.syncStatus,
        }));

        scheduleSync();
        return Object.keys(patch.after);
      },

      canUndo: (id) => getHistory(id).undo.length > 0,
      canRedo: (id) => getHistory(id).redo.length > 0,

      deleteMap: (id) => {
        historyByMap.delete(id);
        set((state) => {
          const nextMaps = { ...state.maps };
          delete nextMaps[id];
          const nextPendingUpserts = state.pendingUpsertIds.filter(
            (x) => x !== id,
          );
          const nextPendingDeletes = state.cacheUid
            ? Array.from(new Set([...state.pendingDeleteIds, id]))
            : state.pendingDeleteIds;

          return {
            maps: nextMaps,
            pendingUpsertIds: nextPendingUpserts,
            pendingDeleteIds: nextPendingDeletes,
            syncStatus: state.cacheUid
              ? isOnline()
                ? "pending"
                : "offline"
              : state.syncStatus,
          };
        });

        scheduleSync(300);
      },

      refreshThumbnail: (id) => {
        const existing = get().maps[id];
        if (!existing) return;
        const thumb = generateDungeonThumbnail(existing);
        if (!thumb || thumb === existing.thumbnail) return;
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: { ...existing, thumbnail: thumb },
          },
        }));
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (state) => ({
        maps: state.maps,
        pendingUpsertIds: state.pendingUpsertIds,
        pendingDeleteIds: state.pendingDeleteIds,
        lastSyncedAt: state.lastSyncedAt,
        cacheUid: state.cacheUid,
        hasLoadedRemote: state.hasLoadedRemote,
      }),
    },
  ),
);
