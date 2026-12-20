"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { syncedStorage } from "@/lib/sync/zustand-synced-storage";
import {
  clampHexDimensions,
  expandHexcrawlMap,
  floodFillHexes,
  getHexesInBrush,
  hexKey,
  isHexInBounds,
} from "../domain/hex-math";
import {
  generateHexEntityId,
  type HexCellData,
  type HexcrawlMap,
  type HexExpansionDelta,
  type HexLandmarkId,
  type HexLink,
  type HexMarker,
  type HexMarkerKind,
  type HexTerrainId,
  type HexTokenId,
  type HexZone,
  isHexCellCoveredByFog,
} from "../domain/types";

export const HEXCRAWL_STORAGE_KEY = "hexcrawl-maps-v1";
const MAX_HISTORY = 50;

type MapSnapshot = Pick<
  HexcrawlMap,
  | "cols"
  | "rows"
  | "colParity"
  | "cells"
  | "markers"
  | "zones"
  | "roads"
  | "rivers"
  | "fogDefaultCovered"
  | "fogOverrides"
>;

interface MapHistory {
  undo: MapSnapshot[];
  redo: MapSnapshot[];
}

const historyByMap = new Map<string, MapHistory>();

function getHistory(mapId: string): MapHistory {
  let hist = historyByMap.get(mapId);
  if (!hist) {
    hist = { undo: [], redo: [] };
    historyByMap.set(mapId, hist);
  }
  return hist;
}

function captureSnapshot(map: HexcrawlMap): MapSnapshot {
  return {
    cols: map.cols,
    rows: map.rows,
    colParity: map.colParity,
    cells: { ...map.cells },
    markers: map.markers.map((m) => ({ ...m, links: [...m.links] })),
    zones: map.zones.map((z) => ({
      ...z,
      hexKeys: [...(z.hexKeys ?? [])],
      links: [...z.links],
    })),
    roads: [...map.roads],
    rivers: [...map.rivers],
    fogDefaultCovered: map.fogDefaultCovered,
    fogOverrides: { ...map.fogOverrides },
  };
}

function pushUndoSnapshot(map: HexcrawlMap) {
  const hist = getHistory(map.id);
  hist.undo.push(captureSnapshot(map));
  if (hist.undo.length > MAX_HISTORY) {
    hist.undo.shift();
  }
  hist.redo = [];
}

export interface CreateHexcrawlMapInput {
  name: string;
  description?: string;
  cols: number;
  rows: number;
  defaultTerrain?: HexTerrainId;
  hexScaleLabel?: string;
  startFogCovered?: boolean;
}

interface HexcrawlStoreState {
  maps: Record<string, HexcrawlMap>;
  historyTick: number;

  createMap: (input: CreateHexcrawlMapInput) => HexcrawlMap;
  duplicateMap: (sourceId: string) => HexcrawlMap | null;
  importMapJson: (raw: Partial<HexcrawlMap>) => HexcrawlMap;
  deleteMap: (id: string) => void;
  updateMapMeta: (
    id: string,
    updates: Partial<
      Pick<
        HexcrawlMap,
        | "name"
        | "description"
        | "hexScaleLabel"
        | "showZones"
        | "showGrid"
        | "showCoords"
        | "masterMode"
      >
    >,
  ) => void;

  /** Inicia uma ação contínua (ex: arrastar pincel) salvando 1 snapshot de undo */
  beginStroke: (id: string) => void;

  paintTerrainBrush: (
    id: string,
    col: number,
    row: number,
    terrain: HexTerrainId,
    brushSize: number,
    options?: { recordHistory?: boolean },
  ) => void;
  floodFillTerrain: (
    id: string,
    col: number,
    row: number,
    terrain: HexTerrainId,
  ) => number;
  updateHexCell: (
    id: string,
    col: number,
    row: number,
    updates: Partial<
      Pick<HexCellData, "terrain" | "title" | "notes" | "links">
    >,
  ) => void;
  clearHexContent: (id: string, col: number, row: number) => void;

  addMarker: (
    id: string,
    input: {
      kind: HexMarkerKind;
      iconId: HexLandmarkId | HexTokenId;
      col: number;
      row: number;
      name: string;
      notes?: string;
      links?: HexLink[];
    },
  ) => HexMarker | null;
  updateMarker: (
    id: string,
    markerId: string,
    updates: Partial<
      Pick<HexMarker, "name" | "iconId" | "col" | "row" | "notes" | "links">
    >,
  ) => void;
  moveMarker: (id: string, markerId: string, col: number, row: number) => void;
  deleteMarker: (id: string, markerId: string) => void;

  addZone: (
    id: string,
    input: Omit<HexZone, "id" | "hexKeys"> & { hexKeys?: string[] },
  ) => HexZone | null;
  paintZoneBrush: (
    id: string,
    zoneId: string,
    col: number,
    row: number,
    mode: "add" | "remove",
    brushSize: number,
    options?: { recordHistory?: boolean },
  ) => void;
  updateZone: (
    id: string,
    zoneId: string,
    updates: Partial<Omit<HexZone, "id">>,
  ) => void;
  deleteZone: (id: string, zoneId: string) => void;

  setRoadSegment: (
    id: string,
    pairKey: string,
    mode: "add" | "remove" | "toggle",
    options?: { recordHistory?: boolean },
  ) => void;
  setRiverSegment: (
    id: string,
    edgeKey: string,
    mode: "add" | "remove" | "toggle",
    options?: { recordHistory?: boolean },
  ) => void;

  paintFogBrush: (
    id: string,
    col: number,
    row: number,
    covered: boolean,
    brushSize: number,
    options?: { recordHistory?: boolean },
  ) => void;
  setAllFog: (id: string, covered: boolean) => void;

  expandMap: (
    id: string,
    delta: HexExpansionDelta,
  ) => { north: number; south: number; east: number; west: number } | null;

  undo: (id: string) => boolean;
  redo: (id: string) => boolean;
  canUndo: (id: string) => boolean;
  canRedo: (id: string) => boolean;
}

export const useHexcrawlStore = create<HexcrawlStoreState>()(
  persist(
    (set, get) => ({
      maps: {},
      historyTick: 0,

      createMap: (input) => {
        const now = new Date().toISOString();
        const { cols, rows } = clampHexDimensions(input.cols, input.rows);
        const id = generateHexEntityId("hexmap");
        const map: HexcrawlMap = {
          id,
          name: input.name.trim() || "Novo Mapa Regional",
          description: (input.description ?? "").trim(),
          cols,
          rows,
          colParity: 0,
          defaultTerrain: input.defaultTerrain ?? "grama",
          hexScaleLabel:
            (input.hexScaleLabel ?? "6 milhas").trim() || "6 milhas",
          cells: {},
          markers: [],
          zones: [],
          roads: [],
          rivers: [],
          fogDefaultCovered: input.startFogCovered ?? true,
          fogOverrides: {},
          showZones: true,
          showGrid: true,
          showCoords: true,
          masterMode: true,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          maps: { ...state.maps, [id]: map },
        }));

        return map;
      },

      duplicateMap: (sourceId) => {
        const source = get().maps[sourceId];
        if (!source) return null;
        const now = new Date().toISOString();
        const id = generateHexEntityId("hexmap");
        const copy: HexcrawlMap = {
          ...structuredClone(source),
          id,
          name: `${source.name} (Cópia)`,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          maps: { ...state.maps, [id]: copy },
        }));
        return copy;
      },

      importMapJson: (raw) => {
        const now = new Date().toISOString();
        const id = generateHexEntityId("hexmap");
        const { cols, rows } = clampHexDimensions(
          raw.cols ?? 20,
          raw.rows ?? 15,
        );
        const imported: HexcrawlMap = {
          id,
          name: raw.name?.trim() || "Mapa Importado",
          description: raw.description?.trim() ?? "",
          cols,
          rows,
          colParity: raw.colParity === 1 ? 1 : 0,
          defaultTerrain: raw.defaultTerrain ?? "grama",
          hexScaleLabel: raw.hexScaleLabel?.trim() || "6 milhas",
          cells: raw.cells && typeof raw.cells === "object" ? raw.cells : {},
          markers: Array.isArray(raw.markers) ? raw.markers : [],
          zones: Array.isArray(raw.zones)
            ? raw.zones.map((z) => ({
                ...z,
                hexKeys: Array.isArray(z.hexKeys) ? z.hexKeys : [],
                links: Array.isArray(z.links) ? z.links : [],
                notes: typeof z.notes === "string" ? z.notes : "",
              }))
            : [],
          roads: Array.isArray(raw.roads) ? raw.roads : [],
          rivers: Array.isArray(raw.rivers) ? raw.rivers : [],
          fogDefaultCovered: raw.fogDefaultCovered ?? true,
          fogOverrides:
            raw.fogOverrides && typeof raw.fogOverrides === "object"
              ? raw.fogOverrides
              : {},
          showZones: raw.showZones ?? true,
          showGrid: raw.showGrid ?? true,
          showCoords: raw.showCoords ?? true,
          masterMode: raw.masterMode ?? true,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          maps: { ...state.maps, [id]: imported },
        }));
        return imported;
      },

      deleteMap: (id) => {
        historyByMap.delete(id);
        set((state) => {
          const next = { ...state.maps };
          delete next[id];
          return { maps: next };
        });
      },

      updateMapMeta: (id, updates) => {
        const existing = get().maps[id];
        if (!existing) return;
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...existing,
              ...updates,
              name:
                updates.name !== undefined
                  ? updates.name.trim() || existing.name
                  : existing.name,
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      beginStroke: (id) => {
        const map = get().maps[id];
        if (!map) return;
        pushUndoSnapshot(map);
        set((state) => ({ historyTick: state.historyTick + 1 }));
      },

      paintTerrainBrush: (id, col, row, terrain, brushSize, options) => {
        const map = get().maps[id];
        if (!map) return;
        const targets = getHexesInBrush(
          col,
          row,
          brushSize,
          map.cols,
          map.rows,
          map.colParity,
        );
        if (targets.length === 0) return;

        let changed = false;
        const nextCells = { ...map.cells };

        for (const coord of targets) {
          const key = hexKey(coord.col, coord.row);
          const current = nextCells[key];
          const currentTerrain = current?.terrain ?? map.defaultTerrain;
          if (currentTerrain === terrain) continue;
          changed = true;
          nextCells[key] = {
            ...current,
            terrain,
          };
        }

        if (!changed) return;
        if (options?.recordHistory !== false) {
          pushUndoSnapshot(map);
        }

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              cells: nextCells,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      floodFillTerrain: (id, col, row, terrain) => {
        const map = get().maps[id];
        if (!map) return 0;
        const targets = floodFillHexes(
          col,
          row,
          map.cols,
          map.rows,
          map.colParity,
          map.cells,
          map.defaultTerrain,
          terrain,
        );
        if (targets.length === 0) return 0;

        pushUndoSnapshot(map);
        const nextCells = { ...map.cells };
        for (const coord of targets) {
          const key = hexKey(coord.col, coord.row);
          nextCells[key] = {
            ...nextCells[key],
            terrain,
          };
        }

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              cells: nextCells,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));

        return targets.length;
      },

      updateHexCell: (id, col, row, updates) => {
        const map = get().maps[id];
        if (!map || !isHexInBounds(col, row, map.cols, map.rows)) return;
        const key = hexKey(col, row);
        const current = map.cells[key] ?? { terrain: map.defaultTerrain };
        const nextCell: HexCellData = {
          ...current,
          ...updates,
        };

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              cells: { ...map.cells, [key]: nextCell },
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      clearHexContent: (id, col, row) => {
        const map = get().maps[id];
        if (!map) return;
        const key = hexKey(col, row);
        const current = map.cells[key];
        if (!current) return;

        pushUndoSnapshot(map);
        const nextCells = { ...map.cells };
        if (current.terrain === map.defaultTerrain) {
          delete nextCells[key];
        } else {
          nextCells[key] = { terrain: current.terrain };
        }

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              cells: nextCells,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      addMarker: (id, input) => {
        const map = get().maps[id];
        if (!map || !isHexInBounds(input.col, input.row, map.cols, map.rows)) {
          return null;
        }
        pushUndoSnapshot(map);
        const marker: HexMarker = {
          id: generateHexEntityId("marker"),
          kind: input.kind,
          iconId: input.iconId,
          col: input.col,
          row: input.row,
          name: input.name.trim() || "Marcador",
          notes: input.notes ?? "",
          links: input.links ?? [],
        };

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              markers: [...map.markers, marker],
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
        return marker;
      },

      updateMarker: (id, markerId, updates) => {
        const map = get().maps[id];
        if (!map) return;
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              markers: map.markers.map((m) =>
                m.id === markerId ? { ...m, ...updates } : m,
              ),
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      moveMarker: (id, markerId, col, row) => {
        const map = get().maps[id];
        if (!map || !isHexInBounds(col, row, map.cols, map.rows)) return;
        const target = map.markers.find((m) => m.id === markerId);
        if (!target || (target.col === col && target.row === row)) return;

        pushUndoSnapshot(map);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              markers: map.markers.map((m) =>
                m.id === markerId ? { ...m, col, row } : m,
              ),
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      deleteMarker: (id, markerId) => {
        const map = get().maps[id];
        if (!map) return;
        pushUndoSnapshot(map);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              markers: map.markers.filter((m) => m.id !== markerId),
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      addZone: (id, input) => {
        const map = get().maps[id];
        if (!map) return null;
        pushUndoSnapshot(map);
        const zone: HexZone = {
          ...input,
          id: generateHexEntityId("zone"),
          name: input.name.trim() || "Nova Zona",
          hexKeys: Array.from(new Set(input.hexKeys ?? [])),
        };
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              zones: [...map.zones, zone],
              showZones: true,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
        return zone;
      },

      paintZoneBrush: (id, zoneId, col, row, mode, brushSize, options) => {
        const map = get().maps[id];
        if (!map) return;
        const zone = map.zones.find((z) => z.id === zoneId);
        if (!zone) return;

        const targets = getHexesInBrush(
          col,
          row,
          brushSize,
          map.cols,
          map.rows,
          map.colParity,
        );
        if (targets.length === 0) return;

        const nextSet = new Set(zone.hexKeys ?? []);
        let changed = false;

        for (const coord of targets) {
          const key = hexKey(coord.col, coord.row);
          if (mode === "add") {
            if (!nextSet.has(key)) {
              nextSet.add(key);
              changed = true;
            }
          } else if (nextSet.has(key)) {
            nextSet.delete(key);
            changed = true;
          }
        }

        if (!changed) return;
        if (options?.recordHistory !== false) {
          pushUndoSnapshot(map);
        }

        const nextHexKeys = Array.from(nextSet);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              showZones: true,
              zones: map.zones.map((z) =>
                z.id === zoneId ? { ...z, hexKeys: nextHexKeys } : z,
              ),
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      updateZone: (id, zoneId, updates) => {
        const map = get().maps[id];
        if (!map) return;
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              zones: map.zones.map((z) =>
                z.id === zoneId ? { ...z, ...updates } : z,
              ),
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      deleteZone: (id, zoneId) => {
        const map = get().maps[id];
        if (!map) return;
        pushUndoSnapshot(map);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              zones: map.zones.filter((z) => z.id !== zoneId),
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      setRoadSegment: (id, pairKey, mode, options) => {
        const map = get().maps[id];
        if (!map) return;
        const exists = map.roads.includes(pairKey);
        const shouldAdd =
          mode === "add" ? true : mode === "remove" ? false : !exists;
        if (shouldAdd === exists) return;

        if (options?.recordHistory !== false) {
          pushUndoSnapshot(map);
        }

        const nextRoads = shouldAdd
          ? [...map.roads, pairKey]
          : map.roads.filter((k) => k !== pairKey);

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              roads: nextRoads,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      setRiverSegment: (id, edgeKey, mode, options) => {
        const map = get().maps[id];
        if (!map) return;
        const exists = map.rivers.includes(edgeKey);
        const shouldAdd =
          mode === "add" ? true : mode === "remove" ? false : !exists;
        if (shouldAdd === exists) return;

        if (options?.recordHistory !== false) {
          pushUndoSnapshot(map);
        }

        const nextRivers = shouldAdd
          ? [...map.rivers, edgeKey]
          : map.rivers.filter((k) => k !== edgeKey);

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              rivers: nextRivers,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      paintFogBrush: (id, col, row, covered, brushSize, options) => {
        const map = get().maps[id];
        if (!map) return;
        const targets = getHexesInBrush(
          col,
          row,
          brushSize,
          map.cols,
          map.rows,
          map.colParity,
        );
        if (targets.length === 0) return;

        let changed = false;
        const nextOverrides = { ...map.fogOverrides };

        for (const coord of targets) {
          const key = hexKey(coord.col, coord.row);
          const currentlyCovered = isHexCellCoveredByFog(map, key);
          if (currentlyCovered === covered) continue;
          changed = true;
          if (covered === map.fogDefaultCovered) {
            delete nextOverrides[key];
          } else {
            nextOverrides[key] = covered;
          }
        }

        if (!changed) return;
        if (options?.recordHistory !== false) {
          pushUndoSnapshot(map);
        }

        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              fogOverrides: nextOverrides,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      setAllFog: (id, covered) => {
        const map = get().maps[id];
        if (!map) return;
        pushUndoSnapshot(map);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              fogDefaultCovered: covered,
              fogOverrides: {},
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
      },

      expandMap: (id, delta) => {
        const map = get().maps[id];
        if (!map) return null;
        const result = expandHexcrawlMap(map, delta);
        if (!result) return null;

        pushUndoSnapshot(map);
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: result.map,
          },
          historyTick: state.historyTick + 1,
        }));
        return result.applied;
      },

      undo: (id) => {
        const map = get().maps[id];
        if (!map) return false;
        const hist = getHistory(id);
        const prev = hist.undo.pop();
        if (!prev) return false;

        hist.redo.push(captureSnapshot(map));
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              ...prev,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
        return true;
      },

      redo: (id) => {
        const map = get().maps[id];
        if (!map) return false;
        const hist = getHistory(id);
        const next = hist.redo.pop();
        if (!next) return false;

        hist.undo.push(captureSnapshot(map));
        set((state) => ({
          maps: {
            ...state.maps,
            [id]: {
              ...map,
              ...next,
              updatedAt: new Date().toISOString(),
            },
          },
          historyTick: state.historyTick + 1,
        }));
        return true;
      },

      canUndo: (id) => getHistory(id).undo.length > 0,
      canRedo: (id) => getHistory(id).redo.length > 0,
    }),
    {
      name: HEXCRAWL_STORAGE_KEY,
      storage: syncedStorage(),
      partialize: (state) => ({
        maps: state.maps,
      }),
    },
  ),
);

if (typeof window !== "undefined") {
  const globalWindow = window as typeof window & {
    __hexcrawlStorageListener?: boolean;
  };
  if (!globalWindow.__hexcrawlStorageListener) {
    globalWindow.__hexcrawlStorageListener = true;
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === HEXCRAWL_STORAGE_KEY) {
        void useHexcrawlStore.persist.rehydrate();
      }
    });
  }
}
