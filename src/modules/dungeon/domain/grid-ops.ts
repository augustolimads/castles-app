import {
  type CellData,
  type CellDiagonalWalls,
  type CellPatch,
  cellKey,
  type DiagonalWallDir,
  type DiagonalWallKind,
  type DividerKind,
  type DungeonMap,
  type FloorPattern,
  type GridCoord,
  type GridExpansionDelta,
  hasDiagonalWalls,
  isCellEmpty,
  isCornerCell,
  isDividerCell,
  isPrimaryCell,
  MAX_DUNGEON_AREA,
  MAX_DUNGEON_DIM,
  MIN_DUNGEON_DIM,
  parseCellKey,
  type RectSelection,
} from "./types";

function cloneCell(cell?: CellData | null): CellData | null {
  if (!cell || isCellEmpty(cell)) return null;
  const cleanDiagonals: CellDiagonalWalls | undefined = hasDiagonalWalls(
    cell.diagonals,
  )
    ? {
        ...(cell.diagonals?.tlBr ? { tlBr: cell.diagonals.tlBr } : {}),
        ...(cell.diagonals?.blTr ? { blTr: cell.diagonals.blTr } : {}),
      }
    : undefined;
  return {
    ...cell,
    diagonals: cleanDiagonals,
    structure: cell.structure ? { ...cell.structure } : undefined,
    token: cell.token ? { ...cell.token } : undefined,
    text: cell.text ? { ...cell.text } : undefined,
  };
}

/**
 * Cria um CellPatch comparando o mapa atual com as mudanças propostas.
 */
export function buildCellPatch(
  cells: Record<string, CellData>,
  nextMap: Record<string, CellData | null>,
): CellPatch | null {
  const before: Record<string, CellData | null> = {};
  const after: Record<string, CellData | null> = {};
  let hasChange = false;

  for (const [key, nextVal] of Object.entries(nextMap)) {
    const prevVal = cloneCell(cells[key]);
    const cleanNext = cloneCell(nextVal);
    if (JSON.stringify(prevVal) !== JSON.stringify(cleanNext)) {
      before[key] = prevVal;
      after[key] = cleanNext;
      hasChange = true;
    }
  }

  return hasChange ? { before, after } : null;
}

export function applyPatchToCells(
  cells: Record<string, CellData>,
  patch: CellPatch,
  direction: "redo" | "undo" = "redo",
): Record<string, CellData> {
  const source = direction === "redo" ? patch.after : patch.before;
  const next = { ...cells };
  for (const [key, val] of Object.entries(source)) {
    if (!val || isCellEmpty(val)) {
      delete next[key];
    } else {
      next[key] = val;
    }
  }
  return next;
}

function isPrimaryWithinBounds(
  r: number,
  c: number,
  width: number,
  height: number,
): boolean {
  return (
    isPrimaryCell(r, c) &&
    r >= 1 &&
    r <= height * 2 - 1 &&
    c >= 1 &&
    c <= width * 2 - 1
  );
}

function hasWallLikeDivider(cell?: CellData | null): boolean {
  return Boolean(cell?.divider);
}

/**
 * Recalcula os vértices/cantos (par, par) ao redor de um conjunto de bordas modificadas
 * para manter as quinas das paredes sempre perfeitas e contínuas (estilo Mipui).
 */
function syncCornersAround(
  baseCells: Record<string, CellData>,
  pending: Record<string, CellData | null>,
  cornersToCheck: Set<string>,
  width: number,
  height: number,
) {
  const getCell = (r: number, c: number): CellData | null => {
    const k = cellKey(r, c);
    if (k in pending) return pending[k];
    return baseCells[k] ?? null;
  };

  for (const cornerKey of cornersToCheck) {
    const { r, c } = parseCellKey(cornerKey);
    if (!isCornerCell(r, c)) continue;
    if (r < 0 || r > height * 2 || c < 0 || c > width * 2) continue;

    const up = getCell(r - 1, c);
    const down = getCell(r + 1, c);
    const left = getCell(r, c - 1);
    const right = getCell(r, c + 1);

    const anyAdjacent =
      hasWallLikeDivider(up) ||
      hasWallLikeDivider(down) ||
      hasWallLikeDivider(left) ||
      hasWallLikeDivider(right);

    const current = getCell(r, c);
    if (anyAdjacent) {
      pending[cornerKey] = {
        ...(current ?? {}),
        divider: "wall",
      };
    } else if (current?.divider) {
      const next = { ...current };
      delete next.divider;
      pending[cornerKey] = isCellEmpty(next) ? null : next;
    }
  }
}

/**
 * Parede Automática (Auto-Wall): pinta células primárias com piso e atualiza
 * automaticamente paredes externas (remove paredes internas entre células contíguas).
 */
export function computeAutoWallPatch(
  map: DungeonMap,
  primaryCoords: GridCoord[],
  floorColor: string,
  floorPattern: FloorPattern = "solid",
): CellPatch | null {
  const valid = primaryCoords.filter(({ r, c }) =>
    isPrimaryWithinBounds(r, c, map.width, map.height),
  );
  if (valid.length === 0) return null;

  const pending: Record<string, CellData | null> = {};
  const corners = new Set<string>();

  const hasFloorAfter = (r: number, c: number): boolean => {
    if (!isPrimaryWithinBounds(r, c, map.width, map.height)) return false;
    const k = cellKey(r, c);
    if (k in pending) return Boolean(pending[k]?.floor);
    return Boolean(map.cells[k]?.floor);
  };

  // 1. Pinta o piso em todas as células primárias selecionadas
  for (const { r, c } of valid) {
    const k = cellKey(r, c);
    const existing = map.cells[k];
    pending[k] = {
      ...(existing ?? {}),
      floor: floorColor,
      floorPattern,
    };
  }

  // 2. Para cada célula pintada, verifica os 4 vizinhos
  const directions = [
    { dr: -2, dc: 0, er: -1, ec: 0 },
    { dr: 2, dc: 0, er: 1, ec: 0 },
    { dr: 0, dc: -2, er: 0, ec: -1 },
    { dr: 0, dc: 2, er: 0, ec: 1 },
  ];

  const newlyPaintedSet = new Set(valid.map(({ r, c }) => cellKey(r, c)));

  for (const { r, c } of valid) {
    for (const { dr, dc, er, ec } of directions) {
      const nr = r + dr;
      const nc = c + dc;
      const edgeR = r + er;
      const edgeC = c + ec;
      const edgeKey = cellKey(edgeR, edgeC);
      const existingEdge = map.cells[edgeKey];

      const neighborHasFloor = hasFloorAfter(nr, nc);
      const neighborInSameStroke = newlyPaintedSet.has(cellKey(nr, nc));

      if (!neighborHasFloor) {
        // Borda externa -> coloca parede (se já não tiver porta/divisória especial)
        if (!existingEdge?.divider) {
          pending[edgeKey] = {
            ...(existingEdge ?? {}),
            divider: "wall",
          };
        }
      } else if (neighborInSameStroke || existingEdge?.divider === "wall") {
        // Borda interna entre dois pisos -> remove parede comum para unir salas (preserva portas!)
        if (
          existingEdge?.divider === "wall" ||
          existingEdge?.divider === "wall-thin"
        ) {
          const next = { ...existingEdge };
          delete next.divider;
          pending[edgeKey] = isCellEmpty(next) ? null : next;
        }
      }

      // Registra os dois cantos ligados a esta borda
      if (edgeR % 2 === 0) {
        corners.add(cellKey(edgeR, edgeC - 1));
        corners.add(cellKey(edgeR, edgeC + 1));
      } else {
        corners.add(cellKey(edgeR - 1, edgeC));
        corners.add(cellKey(edgeR + 1, edgeC));
      }
    }
  }

  syncCornersAround(map.cells, pending, corners, map.width, map.height);
  return buildCellPatch(map.cells, pending);
}

/**
 * Define ou remove uma divisória (parede manual, porta, grades, arco, etc.) em uma borda.
 */
export function computeDividerPatch(
  map: DungeonMap,
  edgeCoords: GridCoord[],
  divider: DividerKind | null,
  gmOnly = false,
): CellPatch | null {
  const pending: Record<string, CellData | null> = {};
  const corners = new Set<string>();

  for (const { r, c } of edgeCoords) {
    if (!isDividerCell(r, c)) continue;
    if (r < 0 || r > map.height * 2 || c < 0 || c > map.width * 2) continue;

    const k = cellKey(r, c);
    const existing = map.cells[k];

    if (divider) {
      pending[k] = {
        ...(existing ?? {}),
        divider,
        ...(gmOnly || divider === "secret-door"
          ? { gmOnly: true }
          : { gmOnly: undefined }),
      };
    } else if (existing?.divider) {
      const next = { ...existing };
      delete next.divider;
      delete next.gmOnly;
      pending[k] = isCellEmpty(next) ? null : next;
    }

    if (r % 2 === 0) {
      corners.add(cellKey(r, c - 1));
      corners.add(cellKey(r, c + 1));
    } else {
      corners.add(cellKey(r - 1, c));
      corners.add(cellKey(r + 1, c));
    }
  }

  syncCornersAround(map.cells, pending, corners, map.width, map.height);
  return buildCellPatch(map.cells, pending);
}

/**
 * Define ou remove uma parede diagonal (\ ou /) dentro de uma célula primária.
 */
export function computeDiagonalWallPatch(
  map: DungeonMap,
  primaryCoord: GridCoord,
  dir: DiagonalWallDir,
  kind: DiagonalWallKind | null,
  gmOnly = false,
): CellPatch | null {
  const { r, c } = primaryCoord;
  if (!isPrimaryWithinBounds(r, c, map.width, map.height)) return null;

  const k = cellKey(r, c);
  const existing = map.cells[k];
  const next: CellData = { ...(existing ?? {}) };
  const nextDiag: CellDiagonalWalls = { ...(existing?.diagonals ?? {}) };
  const prop = dir === "tl-br" ? "tlBr" : "blTr";
  const otherProp = dir === "tl-br" ? "blTr" : "tlBr";

  if (kind) {
    nextDiag[prop] = kind;
    next.diagonals = nextDiag;
    if (gmOnly) next.gmOnly = true;
  } else {
    if (nextDiag[prop]) {
      delete nextDiag[prop];
    } else if (nextDiag[otherProp]) {
      // Facilita apagar com clique direito caso haja apenas a outra diagonal na célula
      delete nextDiag[otherProp];
    } else {
      return null;
    }

    if (hasDiagonalWalls(nextDiag)) {
      next.diagonals = nextDiag;
    } else {
      delete next.diagonals;
    }
  }

  return buildCellPatch(map.cells, {
    [k]: isCellEmpty(next) ? null : next,
  });
}

/**
 * Borracha: remove completamente piso + objetos das células primárias e atualiza paredes vizinhas.
 */
export function computeErasePrimaryPatch(
  map: DungeonMap,
  primaryCoords: GridCoord[],
): CellPatch | null {
  const valid = primaryCoords.filter(({ r, c }) =>
    isPrimaryWithinBounds(r, c, map.width, map.height),
  );
  if (valid.length === 0) return null;

  const pending: Record<string, CellData | null> = {};
  const corners = new Set<string>();

  for (const { r, c } of valid) {
    pending[cellKey(r, c)] = null;
  }

  const hasFloorAfter = (r: number, c: number): boolean => {
    if (!isPrimaryWithinBounds(r, c, map.width, map.height)) return false;
    const k = cellKey(r, c);
    if (k in pending) return Boolean(pending[k]?.floor);
    return Boolean(map.cells[k]?.floor);
  };

  const directions = [
    { dr: -2, dc: 0, er: -1, ec: 0 },
    { dr: 2, dc: 0, er: 1, ec: 0 },
    { dr: 0, dc: -2, er: 0, ec: -1 },
    { dr: 0, dc: 2, er: 0, ec: 1 },
  ];

  for (const { r, c } of valid) {
    for (const { dr, dc, er, ec } of directions) {
      const edgeR = r + er;
      const edgeC = c + ec;
      const edgeKey = cellKey(edgeR, edgeC);
      const neighborHasFloor = hasFloorAfter(r + dr, c + dc);

      if (!neighborHasFloor) {
        // Nenhum dos lados tem piso -> limpa a divisória
        pending[edgeKey] = null;
      } else {
        // O vizinho ainda tem piso -> garante parede fechando o vizinho
        const existingEdge = map.cells[edgeKey];
        if (!existingEdge?.divider) {
          pending[edgeKey] = { divider: "wall" };
        }
      }

      if (edgeR % 2 === 0) {
        corners.add(cellKey(edgeR, edgeC - 1));
        corners.add(cellKey(edgeR, edgeC + 1));
      } else {
        corners.add(cellKey(edgeR - 1, edgeC));
        corners.add(cellKey(edgeR + 1, edgeC));
      }
    }
  }

  syncCornersAround(map.cells, pending, corners, map.width, map.height);
  return buildCellPatch(map.cells, pending);
}

/**
 * Gera lista de coordenadas primárias (ímpar, ímpar) dentro de um retângulo.
 */
export function getRectPrimaryCells(
  start: GridCoord,
  end: GridCoord,
): GridCoord[] {
  const minR = Math.min(start.r, end.r);
  const maxR = Math.max(start.r, end.r);
  const minC = Math.min(start.c, end.c);
  const maxC = Math.max(start.c, end.c);
  const coords: GridCoord[] = [];

  for (let r = minR; r <= maxR; r += 2) {
    for (let c = minC; c <= maxC; c += 2) {
      coords.push({ r, c });
    }
  }
  return coords;
}

/**
 * Gera lista de coordenadas primárias (ímpar, ímpar) dentro de uma elipse.
 */
export function getEllipsePrimaryCells(
  start: GridCoord,
  end: GridCoord,
): GridCoord[] {
  const minR = Math.min(start.r, end.r);
  const maxR = Math.max(start.r, end.r);
  const minC = Math.min(start.c, end.c);
  const maxC = Math.max(start.c, end.c);

  const centerR = (minR + maxR) / 2;
  const centerC = (minC + maxC) / 2;
  const radiusR = Math.max(1, (maxR - minR) / 2 + 1);
  const radiusC = Math.max(1, (maxC - minC) / 2 + 1);

  const coords: GridCoord[] = [];
  for (let r = minR; r <= maxR; r += 2) {
    for (let c = minC; c <= maxC; c += 2) {
      const normR = (r - centerR) / radiusR;
      const normC = (c - centerC) / radiusC;
      if (normR * normR + normC * normC <= 1.0) {
        coords.push({ r, c });
      }
    }
  }
  return coords;
}

/**
 * Balde de tinta (Flood Fill) respeitando paredes e divisórias.
 */
export function computeFloodFillPatch(
  map: DungeonMap,
  start: GridCoord,
  floorColor: string,
  floorPattern: FloorPattern = "solid",
): CellPatch | null {
  if (!isPrimaryWithinBounds(start.r, start.c, map.width, map.height)) {
    return null;
  }

  const startCell = map.cells[cellKey(start.r, start.c)];
  const targetFloor = startCell?.floor ?? null;
  const targetPattern = startCell?.floorPattern ?? "solid";

  if (targetFloor === floorColor && targetPattern === floorPattern) {
    return null;
  }

  const visited = new Set<string>();
  const queue: GridCoord[] = [start];
  const pending: Record<string, CellData | null> = {};
  const maxCells = 2500;

  while (queue.length > 0 && visited.size < maxCells) {
    const curr = queue.shift();
    if (!curr) break;
    const k = cellKey(curr.r, curr.c);
    if (visited.has(k)) continue;
    visited.add(k);

    const existing = map.cells[k];
    const currFloor = existing?.floor ?? null;
    const currPattern = existing?.floorPattern ?? "solid";
    if (currFloor !== targetFloor || currPattern !== targetPattern) continue;

    pending[k] = {
      ...(existing ?? {}),
      floor: floorColor,
      floorPattern,
    };

    const dirs = [
      { dr: -2, dc: 0, er: -1, ec: 0 },
      { dr: 2, dc: 0, er: 1, ec: 0 },
      { dr: 0, dc: -2, er: 0, ec: -1 },
      { dr: 0, dc: 2, er: 0, ec: 1 },
    ];

    for (const { dr, dc, er, ec } of dirs) {
      const nr = curr.r + dr;
      const nc = curr.c + dc;
      if (!isPrimaryWithinBounds(nr, nc, map.width, map.height)) continue;
      // Para em qualquer parede/porta
      const edge = map.cells[cellKey(curr.r + er, curr.c + ec)];
      if (edge?.divider) continue;
      const nk = cellKey(nr, nc);
      if (!visited.has(nk)) {
        queue.push({ r: nr, c: nc });
      }
    }
  }

  return buildCellPatch(map.cells, pending);
}

/**
 * Numera automaticamente salas fechadas (componentes conexos de piso separados por paredes/portas).
 */
export function computeAutoRoomNumbersPatch(
  map: DungeonMap,
  inkColor: string,
): CellPatch | null {
  const visited = new Set<string>();
  const rooms: GridCoord[][] = [];

  for (let r = 1; r < map.height * 2; r += 2) {
    for (let c = 1; c < map.width * 2; c += 2) {
      const k = cellKey(r, c);
      if (visited.has(k) || !map.cells[k]?.floor) continue;

      const component: GridCoord[] = [];
      const queue: GridCoord[] = [{ r, c }];
      visited.add(k);

      while (queue.length > 0) {
        const curr = queue.shift();
        if (!curr) break;
        component.push(curr);

        const dirs = [
          { dr: -2, dc: 0, er: -1, ec: 0 },
          { dr: 2, dc: 0, er: 1, ec: 0 },
          { dr: 0, dc: -2, er: 0, ec: -1 },
          { dr: 0, dc: 2, er: 0, ec: 1 },
        ];

        for (const { dr, dc, er, ec } of dirs) {
          const nr = curr.r + dr;
          const nc = curr.c + dc;
          if (!isPrimaryWithinBounds(nr, nc, map.width, map.height)) continue;
          const edge = map.cells[cellKey(curr.r + er, curr.c + ec)];
          // Qualquer divisória (parede, porta, arco) separa salas distintas
          if (edge?.divider) continue;
          const nk = cellKey(nr, nc);
          if (!visited.has(nk) && map.cells[nk]?.floor) {
            visited.add(nk);
            queue.push({ r: nr, c: nc });
          }
        }
      }

      if (component.length >= 2) {
        rooms.push(component);
      }
    }
  }

  if (rooms.length === 0) return null;

  const pending: Record<string, CellData | null> = {};
  rooms.forEach((room, idx) => {
    // Escolhe a célula mais próxima do centroide da sala
    const avgR = room.reduce((s, p) => s + p.r, 0) / room.length;
    const avgC = room.reduce((s, p) => s + p.c, 0) / room.length;
    let best = room[0];
    let bestDist = Number.POSITIVE_INFINITY;

    for (const p of room) {
      const dist = (p.r - avgR) ** 2 + (p.c - avgC) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }

    const k = cellKey(best.r, best.c);
    pending[k] = {
      ...(map.cells[k] ?? {}),
      text: {
        value: String(idx + 1),
        color: inkColor,
        rotation: 0,
        size: "md",
      },
    };
  });

  return buildCellPatch(map.cells, pending);
}

/**
 * Extrai cópia relativa de todas as células dentro de uma seleção retangular (incluindo divisórias internas).
 */
export function copySelectionCells(
  map: DungeonMap,
  sel: RectSelection,
): Record<string, CellData> {
  const minR = sel.minRow * 2;
  const maxR = sel.maxRow * 2 + 2;
  const minC = sel.minCol * 2;
  const maxC = sel.maxCol * 2 + 2;
  const copied: Record<string, CellData> = {};

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const cell = map.cells[cellKey(r, c)];
      if (cell && !isCellEmpty(cell)) {
        const cloned = cloneCell(cell);
        if (cloned) {
          copied[cellKey(r - minR, c - minC)] = cloned;
        }
      }
    }
  }

  return copied;
}

export function pasteSelectionCells(
  map: DungeonMap,
  clipboard: Record<string, CellData>,
  targetPrimaryRow: number,
  targetPrimaryCol: number,
): CellPatch | null {
  const offsetR = targetPrimaryRow * 2;
  const offsetC = targetPrimaryCol * 2;
  const pending: Record<string, CellData | null> = {};

  for (const [relKey, val] of Object.entries(clipboard)) {
    const { r, c } = parseCellKey(relKey);
    const destR = r + offsetR;
    const destC = c + offsetC;
    if (
      destR < 0 ||
      destR > map.height * 2 ||
      destC < 0 ||
      destC > map.width * 2
    ) {
      continue;
    }
    pending[cellKey(destR, destC)] = cloneCell(val);
  }

  return buildCellPatch(map.cells, pending);
}

export function deleteSelectionCells(
  map: DungeonMap,
  sel: RectSelection,
): CellPatch | null {
  const primaryCoords: GridCoord[] = [];
  for (let r = sel.minRow; r <= sel.maxRow; r++) {
    for (let c = sel.minCol; c <= sel.maxCol; c++) {
      primaryCoords.push({ r: r * 2 + 1, c: c * 2 + 1 });
    }
  }
  return computeErasePrimaryPatch(map, primaryCoords);
}

export function clampDungeonDimensions(
  width: number,
  height: number,
): { width: number; height: number } {
  let w = Math.max(
    MIN_DUNGEON_DIM,
    Math.min(MAX_DUNGEON_DIM, Math.round(width)),
  );
  let h = Math.max(
    MIN_DUNGEON_DIM,
    Math.min(MAX_DUNGEON_DIM, Math.round(height)),
  );

  if (w * h > MAX_DUNGEON_AREA) {
    const scale = Math.sqrt(MAX_DUNGEON_AREA / (w * h));
    w = Math.max(MIN_DUNGEON_DIM, Math.floor(w * scale));
    h = Math.max(MIN_DUNGEON_DIM, Math.floor(h * scale));
  }

  return { width: w, height: h };
}

export function resizeMapCells(
  cells: Record<string, CellData>,
  newWidth: number,
  newHeight: number,
): Record<string, CellData> {
  const maxR = newHeight * 2;
  const maxC = newWidth * 2;
  const next: Record<string, CellData> = {};

  for (const [key, val] of Object.entries(cells)) {
    const { r, c } = parseCellKey(key);
    if (r >= 0 && r <= maxR && c >= 0 && c <= maxC && !isCellEmpty(val)) {
      next[key] = val;
    }
  }
  return next;
}

/**
 * Calcula o resultado clamped de uma expansão/recorte direcional sem iterar células.
 */
export function previewGridExpansion(
  currentWidth: number,
  currentHeight: number,
  delta: GridExpansionDelta,
): {
  width: number;
  height: number;
  applied: { north: number; south: number; east: number; west: number };
  clamped: boolean;
} {
  const reqNorth = Math.trunc(delta.north ?? 0);
  const reqSouth = Math.trunc(delta.south ?? 0);
  const reqEast = Math.trunc(delta.east ?? 0);
  const reqWest = Math.trunc(delta.west ?? 0);

  let north = reqNorth;
  let south = reqSouth;
  let east = reqEast;
  let west = reqWest;

  // Limita a largura dentro de [MIN_DUNGEON_DIM, MAX_DUNGEON_DIM]
  const rawWidth = currentWidth + west + east;
  if (rawWidth > MAX_DUNGEON_DIM) {
    let overflow = rawWidth - MAX_DUNGEON_DIM;
    if (east > 0) {
      const cut = Math.min(east, overflow);
      east -= cut;
      overflow -= cut;
    }
    if (overflow > 0 && west > 0) {
      west -= Math.min(west, overflow);
    }
  } else if (rawWidth < MIN_DUNGEON_DIM) {
    let deficit = MIN_DUNGEON_DIM - rawWidth;
    if (east < 0) {
      const add = Math.min(-east, deficit);
      east += add;
      deficit -= add;
    }
    if (deficit > 0 && west < 0) {
      west += Math.min(-west, deficit);
    }
  }

  // Limita a altura dentro de [MIN_DUNGEON_DIM, MAX_DUNGEON_DIM]
  const rawHeight = currentHeight + north + south;
  if (rawHeight > MAX_DUNGEON_DIM) {
    let overflow = rawHeight - MAX_DUNGEON_DIM;
    if (south > 0) {
      const cut = Math.min(south, overflow);
      south -= cut;
      overflow -= cut;
    }
    if (overflow > 0 && north > 0) {
      north -= Math.min(north, overflow);
    }
  } else if (rawHeight < MIN_DUNGEON_DIM) {
    let deficit = MIN_DUNGEON_DIM - rawHeight;
    if (south < 0) {
      const add = Math.min(-south, deficit);
      south += add;
      deficit -= add;
    }
    if (deficit > 0 && north < 0) {
      north += Math.min(-north, deficit);
    }
  }

  let newWidth = currentWidth + west + east;
  let newHeight = currentHeight + north + south;

  // Garante limite máximo de área total (proteção de performance e Firestore)
  if (newWidth * newHeight > MAX_DUNGEON_AREA) {
    const horizontalGrow = west + east > 0;
    const verticalGrow = north + south > 0;

    if (horizontalGrow && !verticalGrow) {
      const maxW = Math.max(
        MIN_DUNGEON_DIM,
        Math.floor(MAX_DUNGEON_AREA / Math.max(1, newHeight)),
      );
      let excess = Math.max(0, newWidth - maxW);
      if (east > 0) {
        const cut = Math.min(east, excess);
        east -= cut;
        excess -= cut;
      }
      if (excess > 0 && west > 0) {
        west -= Math.min(west, excess);
      }
    } else if (verticalGrow && !horizontalGrow) {
      const maxH = Math.max(
        MIN_DUNGEON_DIM,
        Math.floor(MAX_DUNGEON_AREA / Math.max(1, newWidth)),
      );
      let excess = Math.max(0, newHeight - maxH);
      if (south > 0) {
        const cut = Math.min(south, excess);
        south -= cut;
        excess -= cut;
      }
      if (excess > 0 && north > 0) {
        north -= Math.min(north, excess);
      }
    } else {
      const clamped = clampDungeonDimensions(newWidth, newHeight);
      let excessW = Math.max(0, newWidth - clamped.width);
      if (east > 0) {
        const cut = Math.min(east, excessW);
        east -= cut;
        excessW -= cut;
      }
      if (excessW > 0 && west > 0) {
        west -= Math.min(west, excessW);
      }

      let excessH = Math.max(0, newHeight - clamped.height);
      if (south > 0) {
        const cut = Math.min(south, excessH);
        south -= cut;
        excessH -= cut;
      }
      if (excessH > 0 && north > 0) {
        north -= Math.min(north, excessH);
      }
    }

    newWidth = currentWidth + west + east;
    newHeight = currentHeight + north + south;
  }

  return {
    width: newWidth,
    height: newHeight,
    applied: { north, south, east, west },
    clamped:
      north !== reqNorth ||
      south !== reqSouth ||
      east !== reqEast ||
      west !== reqWest,
  };
}

/**
 * Expande ou encolhe o mapa em qualquer combinação de direções (Norte, Sul, Leste, Oeste),
 * deslocando todas as células existentes quando há alteração em Norte ou Oeste e respeitando
 * os limites seguros de dimensão e área máxima.
 */
export function expandMapGrid(
  cells: Record<string, CellData>,
  currentWidth: number,
  currentHeight: number,
  delta: GridExpansionDelta,
): {
  width: number;
  height: number;
  cells: Record<string, CellData>;
  applied: { north: number; south: number; east: number; west: number };
} {
  const preview = previewGridExpansion(currentWidth, currentHeight, delta);
  const { width: newWidth, height: newHeight, applied } = preview;

  const shiftR = applied.north * 2;
  const shiftC = applied.west * 2;
  const maxR = newHeight * 2;
  const maxC = newWidth * 2;
  const nextCells: Record<string, CellData> = {};

  for (const [key, val] of Object.entries(cells)) {
    if (isCellEmpty(val)) continue;
    const { r, c } = parseCellKey(key);
    const nr = r + shiftR;
    const nc = c + shiftC;
    if (nr >= 0 && nr <= maxR && nc >= 0 && nc <= maxC) {
      nextCells[cellKey(nr, nc)] = val;
    }
  }

  return {
    width: newWidth,
    height: newHeight,
    cells: nextCells,
    applied,
  };
}
