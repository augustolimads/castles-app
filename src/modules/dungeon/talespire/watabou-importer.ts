import {
  applyPatchToCells,
  clampDungeonDimensions,
  computeAutoWallPatch,
  computeDividerPatch,
} from "../domain/grid-ops";
import { DUNGEON_THEMES } from "../domain/themes";
import {
  cellKey,
  type DividerKind,
  type DungeonMap,
  type DungeonThemeId,
  type GridCoord,
  MAX_DUNGEON_DIM,
  type Rotation,
} from "../domain/types";

export interface WatabouRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotunda?: boolean;
  ending?: boolean;
}

export interface WatabouDoor {
  x: number;
  y: number;
  dir: { x: number; y: number };
  type: number;
}

export interface WatabouPoint {
  x: number;
  y: number;
}

export interface WatabouNote {
  text: string;
  ref?: string;
  pos?: WatabouPoint;
}

export interface WatabouDungeonJson {
  version?: string;
  title?: string;
  story?: string;
  rects: WatabouRect[];
  doors?: WatabouDoor[];
  columns?: WatabouPoint[];
  water?: Array<WatabouPoint | WatabouPoint[]>;
  notes?: WatabouNote[];
}

export interface WatabouImportSummary {
  title: string;
  width: number;
  height: number;
  rectCount: number;
  doorCount: number;
  columnCount: number;
  waterCount: number;
  noteCount: number;
  clipped: boolean;
}

export interface WatabouImportResult {
  mapData: Partial<DungeonMap>;
  summary: WatabouImportSummary;
}

/**
 * Detecta se um JSON arbitrário segue o formato do Watabou One Page Dungeon.
 */
export function isWatabouDungeonJson(raw: unknown): raw is WatabouDungeonJson {
  if (!raw || typeof raw !== "object") return false;
  const candidate = raw as Record<string, unknown>;
  if (!Array.isArray(candidate.rects) || candidate.rects.length === 0) {
    return false;
  }
  const first = candidate.rects[0] as Record<string, unknown> | undefined;
  return (
    Boolean(first) &&
    typeof first?.x === "number" &&
    typeof first?.y === "number" &&
    typeof first?.w === "number" &&
    typeof first?.h === "number"
  );
}

/**
 * Mapeia o código numérico de porta do Watabou One Page Dungeon para DividerKind do /dungeon:
 * - 0: arco/passagem aberta
 * - 1: porta comum
 * - 2: arco
 * - 3: escada / entrada (tratado como estrutura stairs-straight)
 * - 5: porta dupla
 * - 6: porta secreta (gmOnly)
 * - 7: grades / portcullis
 * - 9: porta trancada / reforçada
 */
function mapWatabouDoorType(type: number): DividerKind | "stairs" {
  switch (type) {
    case 0:
    case 2:
      return "arch";
    case 3:
      return "stairs";
    case 5:
      return "double-door";
    case 6:
      return "secret-door";
    case 7:
      return "bars";
    case 9:
      return "locked-door";
    default:
      return "door";
  }
}

function dirToStairsRotation(dir?: { x: number; y: number }): Rotation {
  if (!dir) return 0;
  if (dir.x === 1 && dir.y === 0) return 90;
  if (dir.x === 0 && dir.y === 1) return 180;
  if (dir.x === -1 && dir.y === 0) return 270;
  return 0;
}

function flattenWaterPoints(
  water?: Array<WatabouPoint | WatabouPoint[]>,
): WatabouPoint[] {
  if (!Array.isArray(water)) return [];
  const points: WatabouPoint[] = [];
  for (const entry of water) {
    if (Array.isArray(entry)) {
      for (const pt of entry) {
        if (pt && typeof pt.x === "number" && typeof pt.y === "number") {
          points.push(pt);
        }
      }
    } else if (
      entry &&
      typeof entry.x === "number" &&
      typeof entry.y === "number"
    ) {
      points.push(entry);
    }
  }
  return points;
}

/**
 * Converte um JSON do Watabou One Page Dungeon em dados prontos para `importMapJson` do /dungeon.
 */
export function convertWatabouToDungeonMap(
  raw: WatabouDungeonJson,
  options?: { theme?: DungeonThemeId; padding?: number },
): WatabouImportResult {
  if (!isWatabouDungeonJson(raw)) {
    throw new Error(
      "JSON do Watabou inválido: esperado campo 'rects' com salas e corredores.",
    );
  }

  const theme: DungeonThemeId = options?.theme ?? "crosshatch";
  const themeDef = DUNGEON_THEMES[theme] ?? DUNGEON_THEMES.crosshatch;
  const padding = Math.max(1, options?.padding ?? 2);

  // 1. Calcula bounding box de todas as células
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const rect of raw.rects) {
    if (rect.w <= 0 || rect.h <= 0) continue;
    minX = Math.min(minX, rect.x);
    maxX = Math.max(maxX, rect.x + rect.w - 1);
    minY = Math.min(minY, rect.y);
    maxY = Math.max(maxY, rect.y + rect.h - 1);
  }

  const waterPoints = flattenWaterPoints(raw.water);
  for (const pt of waterPoints) {
    const wx = Math.floor(pt.x);
    const wy = Math.floor(pt.y);
    minX = Math.min(minX, wx);
    maxX = Math.max(maxX, wx);
    minY = Math.min(minY, wy);
    maxY = Math.max(maxY, wy);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    throw new Error("O JSON do Watabou não possui nenhuma sala válida.");
  }

  const rawWidth = maxX - minX + 1 + padding * 2;
  const rawHeight = maxY - minY + 1 + padding * 2;
  const dims = clampDungeonDimensions(rawWidth, rawHeight);
  const clipped = rawWidth > MAX_DUNGEON_DIM || rawHeight > MAX_DUNGEON_DIM;

  const offsetX = padding - minX;
  const offsetY = padding - minY;

  const toPrimary = (wx: number, wy: number): GridCoord | null => {
    const col = wx + offsetX;
    const row = wy + offsetY;
    if (col < 0 || row < 0 || col >= dims.width || row >= dims.height) {
      return null;
    }
    return { r: row * 2 + 1, c: col * 2 + 1 };
  };

  let workingMap: DungeonMap = {
    id: "watabou-temp",
    name: raw.title?.trim() || "Masmorra Watabou",
    description: "",
    ownerId: null,
    width: dims.width,
    height: dims.height,
    theme,
    showGrid: true,
    gridSizeFt: 10, // 1 quadrado no /dungeon = 10ft = 2 tiles no TaleSpire
    cells: {},
    createdAt: "",
    updatedAt: "",
  };

  // 2. Pinta pisos de todos os rects com parede automática no perímetro
  const floorCoordsMap = new Map<string, GridCoord>();
  for (const rect of raw.rects) {
    for (let dy = 0; dy < rect.h; dy++) {
      for (let dx = 0; dx < rect.w; dx++) {
        const coord = toPrimary(rect.x + dx, rect.y + dy);
        if (coord) {
          floorCoordsMap.set(cellKey(coord.r, coord.c), coord);
        }
      }
    }
  }

  const floorPatch = computeAutoWallPatch(
    workingMap,
    Array.from(floorCoordsMap.values()),
    themeDef.defaultFloor,
    "solid",
  );
  if (floorPatch) {
    workingMap = {
      ...workingMap,
      cells: applyPatchToCells(workingMap.cells, floorPatch),
    };
  }

  // 3. Aplica água (floorPattern: "water")
  let waterApplied = 0;
  if (waterPoints.length > 0) {
    const nextCells = { ...workingMap.cells };
    for (const pt of waterPoints) {
      const coord = toPrimary(Math.floor(pt.x), Math.floor(pt.y));
      if (!coord) continue;
      const k = cellKey(coord.r, coord.c);
      if (nextCells[k]?.floor) {
        nextCells[k] = {
          ...nextCells[k],
          floor: "#7dd3fc",
          floorPattern: "water",
        };
        waterApplied += 1;
      }
    }
    workingMap = { ...workingMap, cells: nextCells };
  }

  // 4. Aplica portas, arcos, grades, secretas e escadas de entrada
  const doors = Array.isArray(raw.doors) ? raw.doors : [];
  let doorsApplied = 0;
  for (const door of doors) {
    const primary = toPrimary(door.x, door.y);
    if (!primary) continue;

    const mapped = mapWatabouDoorType(door.type);
    if (mapped === "stairs") {
      const k = cellKey(primary.r, primary.c);
      workingMap = {
        ...workingMap,
        cells: {
          ...workingMap.cells,
          [k]: {
            ...(workingMap.cells[k] ?? { floor: themeDef.defaultFloor }),
            structure: {
              kind: "stairs-straight",
              rotation: dirToStairsRotation(door.dir),
            },
          },
        },
      };
      doorsApplied += 1;
      continue;
    }

    const dirX = Math.sign(door.dir?.x ?? 0);
    const dirY = Math.sign(door.dir?.y ?? 0);
    if (dirX === 0 && dirY === 0) continue;

    const edgeCoord: GridCoord = {
      r: primary.r + dirY,
      c: primary.c + dirX,
    };
    const isSecret = mapped === "secret-door";
    const patch = computeDividerPatch(
      workingMap,
      [edgeCoord],
      mapped,
      isSecret,
    );
    if (patch) {
      workingMap = {
        ...workingMap,
        cells: applyPatchToCells(workingMap.cells, patch),
      };
      doorsApplied += 1;
    }
  }

  // 5. Aplica colunas como pilares quadrados
  const columns = Array.isArray(raw.columns) ? raw.columns : [];
  let columnsApplied = 0;
  if (columns.length > 0) {
    const nextCells = { ...workingMap.cells };
    for (const col of columns) {
      const coord = toPrimary(Math.floor(col.x), Math.floor(col.y));
      if (!coord) continue;
      const k = cellKey(coord.r, coord.c);
      nextCells[k] = {
        ...(nextCells[k] ?? { floor: themeDef.defaultFloor }),
        structure: { kind: "pillar-square", rotation: 0 },
      };
      columnsApplied += 1;
    }
    workingMap = { ...workingMap, cells: nextCells };
  }

  // 6. Aplica notas numeradas como marcadores de Mestre (gmOnly) e salva a legenda na descrição
  const notes = Array.isArray(raw.notes) ? raw.notes : [];
  const legendLines: string[] = [];
  let notesApplied = 0;
  if (notes.length > 0) {
    const nextCells = { ...workingMap.cells };
    const sortedNotes = [...notes].sort((a, b) => {
      const na = Number.parseInt(a.ref ?? "", 10);
      const nb = Number.parseInt(b.ref ?? "", 10);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return String(a.ref ?? "").localeCompare(String(b.ref ?? ""));
    });

    sortedNotes.forEach((note, idx) => {
      const refLabel = note.ref?.trim() || String(idx + 1);
      if (note.text?.trim()) {
        legendLines.push(`${refLabel}. ${note.text.trim()}`);
      }
      if (!note.pos) return;

      // Posição pode vir fracionada (ex.: 4.5, -1.5); floor cai dentro do quadrado correspondente
      const coord = toPrimary(Math.floor(note.pos.x), Math.floor(note.pos.y));
      if (!coord) return;
      const k = cellKey(coord.r, coord.c);
      nextCells[k] = {
        ...(nextCells[k] ?? { floor: themeDef.defaultFloor }),
        text: {
          value: refLabel,
          color: "#b91c1c",
          rotation: 0,
          size: "md",
        },
        gmOnly: true,
      };
      notesApplied += 1;
    });

    workingMap = { ...workingMap, cells: nextCells };
  }

  const descriptionParts: string[] = [];
  if (raw.story?.trim()) {
    descriptionParts.push(raw.story.trim());
  }
  if (legendLines.length > 0) {
    descriptionParts.push(`Notas do Mestre:\n${legendLines.join("\n")}`);
  }

  const finalTitle = raw.title?.trim() || "Masmorra Watabou";

  return {
    mapData: {
      name: finalTitle,
      description: descriptionParts.join("\n\n"),
      width: dims.width,
      height: dims.height,
      theme,
      showGrid: true,
      gridSizeFt: 10,
      cells: workingMap.cells,
    },
    summary: {
      title: finalTitle,
      width: dims.width,
      height: dims.height,
      rectCount: raw.rects.length,
      doorCount: doorsApplied,
      columnCount: columnsApplied,
      waterCount: waterApplied,
      noteCount: notesApplied,
      clipped,
    },
  };
}
