import {
  type HexCellData,
  type HexcrawlMap,
  type HexExpansionDelta,
  type HexTerrainId,
  MAX_HEX_COLS,
  MAX_HEX_ROWS,
  MIN_HEX_COLS,
  MIN_HEX_ROWS,
  type WorldPoint,
} from "./types";

/** Raio (centro até vértice) de cada hexágono flat-top em unidades do mundo */
export const HEX_RADIUS = 46;
export const HEX_WIDTH = HEX_RADIUS * 2;
export const HEX_HEIGHT = Math.sqrt(3) * HEX_RADIUS;
export const HEX_COL_STEP = 1.5 * HEX_RADIUS;
export const HEX_ROW_STEP = HEX_HEIGHT;

export interface HexCoord {
  col: number;
  row: number;
}

export interface AxialCoord {
  q: number;
  r: number;
}

export function hexKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function parseHexKey(key: string): HexCoord | null {
  const parts = key.split(",");
  if (parts.length !== 2) return null;
  const col = Number.parseInt(parts[0], 10);
  const row = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(col) || !Number.isFinite(row)) return null;
  return { col, row };
}

export function isColShifted(col: number, colParity: 0 | 1): boolean {
  return ((col - 1 + colParity) & 1) === 1;
}

export function isHexInBounds(
  col: number,
  row: number,
  cols: number,
  rows: number,
): boolean {
  return col >= 1 && col <= cols && row >= 1 && row <= rows;
}

export function offsetToAxial(
  col: number,
  row: number,
  colParity: 0 | 1,
): AxialCoord {
  const q = col - 1;
  const r =
    colParity === 0
      ? row - 1 - Math.floor(q / 2)
      : row - 1 - Math.floor((q - 1) / 2);
  return { q, r };
}

export function axialToOffset(
  q: number,
  r: number,
  colParity: 0 | 1,
): HexCoord {
  const col = q + 1;
  const row =
    colParity === 0
      ? r + Math.floor(q / 2) + 1
      : r + Math.floor((q - 1) / 2) + 1;
  return { col, row };
}

export function hexToWorld(
  col: number,
  row: number,
  colParity: 0 | 1,
): WorldPoint {
  const x = HEX_RADIUS + (col - 1) * HEX_COL_STEP;
  const y =
    HEX_HEIGHT / 2 +
    (row - 1) * HEX_ROW_STEP +
    (isColShifted(col, colParity) ? HEX_ROW_STEP / 2 : 0);
  return { x, y };
}

export function worldToHex(wx: number, wy: number, colParity: 0 | 1): HexCoord {
  const qf = (wx - HEX_RADIUS) / HEX_COL_STEP;
  const rf =
    (wy - HEX_HEIGHT / 2) / HEX_ROW_STEP - qf / 2 + (colParity === 1 ? 0.5 : 0);
  const sf = -qf - rf;

  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);

  const qDiff = Math.abs(rq - qf);
  const rDiff = Math.abs(rr - rf);
  const sDiff = Math.abs(rs - sf);

  if (qDiff > rDiff && qDiff > sDiff) {
    rq = -rr - rs;
  } else if (rDiff > sDiff) {
    rr = -rq - rs;
  }

  return axialToOffset(rq, rr, colParity);
}

/** Retorna os 6 vértices (0=Leste, 1=SE, 2=SO, 3=Oeste, 4=NO, 5=NE) de um hex flat-top */
export function getHexCorners(
  center: WorldPoint,
  radius = HEX_RADIUS,
): WorldPoint[] {
  const corners: WorldPoint[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    corners.push({
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    });
  }
  return corners;
}

/**
 * Vizinho correspondente a cada aresta i (ligando vértice i ao vértice (i+1)%6):
 * 0=SE, 1=S, 2=SO, 3=NO, 4=N, 5=NE
 */
export function getHexNeighborByEdge(
  col: number,
  row: number,
  edgeIndex: number,
  colParity: 0 | 1,
): HexCoord {
  const shifted = isColShifted(col, colParity);
  const dir = ((edgeIndex % 6) + 6) % 6;

  if (!shifted) {
    switch (dir) {
      case 0:
        return { col: col + 1, row };
      case 1:
        return { col, row: row + 1 };
      case 2:
        return { col: col - 1, row };
      case 3:
        return { col: col - 1, row: row - 1 };
      case 4:
        return { col, row: row - 1 };
      default:
        return { col: col + 1, row: row - 1 };
    }
  }

  switch (dir) {
    case 0:
      return { col: col + 1, row: row + 1 };
    case 1:
      return { col, row: row + 1 };
    case 2:
      return { col: col - 1, row: row + 1 };
    case 3:
      return { col: col - 1, row };
    case 4:
      return { col, row: row - 1 };
    default:
      return { col: col + 1, row };
  }
}

export function getHexNeighbors(
  col: number,
  row: number,
  colParity: 0 | 1,
): HexCoord[] {
  const neighbors: HexCoord[] = [];
  for (let edge = 0; edge < 6; edge++) {
    neighbors.push(getHexNeighborByEdge(col, row, edge, colParity));
  }
  return neighbors;
}

export function areHexesAdjacent(
  a: HexCoord,
  b: HexCoord,
  colParity: 0 | 1,
): boolean {
  return getHexNeighbors(a.col, a.row, colParity).some(
    (n) => n.col === b.col && n.row === b.row,
  );
}

export function hexDistance(
  a: HexCoord,
  b: HexCoord,
  colParity: 0 | 1,
): number {
  const aa = offsetToAxial(a.col, a.row, colParity);
  const ab = offsetToAxial(b.col, b.row, colParity);
  const dq = aa.q - ab.q;
  const dr = aa.r - ab.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

/**
 * Retorna todos os hexágonos dentro do raio do pincel:
 * brushSize 1 -> apenas o hexágono central (raio 0)
 * brushSize 2 -> hex central + 6 vizinhos (raio 1)
 * brushSize 3 -> raio 2 (19 hexágonos)
 */
export function getHexesInBrush(
  centerCol: number,
  centerRow: number,
  brushSize: number,
  cols: number,
  rows: number,
  colParity: 0 | 1,
): HexCoord[] {
  const radius = Math.max(0, Math.min(3, Math.floor(brushSize) - 1));
  if (radius === 0) {
    return isHexInBounds(centerCol, centerRow, cols, rows)
      ? [{ col: centerCol, row: centerRow }]
      : [];
  }

  const centerAxial = offsetToAxial(centerCol, centerRow, colParity);
  const result: HexCoord[] = [];

  for (let dq = -radius; dq <= radius; dq++) {
    const rMin = Math.max(-radius, -dq - radius);
    const rMax = Math.min(radius, -dq + radius);
    for (let dr = rMin; dr <= rMax; dr++) {
      const coord = axialToOffset(
        centerAxial.q + dq,
        centerAxial.r + dr,
        colParity,
      );
      if (isHexInBounds(coord.col, coord.row, cols, rows)) {
        result.push(coord);
      }
    }
  }

  return result;
}

/** Flood-fill (lata de tinta) em todos os hexágonos adjacentes de mesmo terreno */
export function floodFillHexes(
  startCol: number,
  startRow: number,
  cols: number,
  rows: number,
  colParity: 0 | 1,
  cells: Record<string, HexCellData>,
  defaultTerrain: HexTerrainId,
  targetTerrain: HexTerrainId,
): HexCoord[] {
  if (!isHexInBounds(startCol, startRow, cols, rows)) return [];
  const startKey = hexKey(startCol, startRow);
  const sourceTerrain = cells[startKey]?.terrain ?? defaultTerrain;
  if (sourceTerrain === targetTerrain) return [];

  const visited = new Set<string>([startKey]);
  const queue: HexCoord[] = [{ col: startCol, row: startRow }];
  const filled: HexCoord[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    filled.push(current);

    for (const neighbor of getHexNeighbors(
      current.col,
      current.row,
      colParity,
    )) {
      if (!isHexInBounds(neighbor.col, neighbor.row, cols, rows)) continue;
      const nKey = hexKey(neighbor.col, neighbor.row);
      if (visited.has(nKey)) continue;
      const nTerrain = cells[nKey]?.terrain ?? defaultTerrain;
      if (nTerrain === sourceTerrain) {
        visited.add(nKey);
        queue.push(neighbor);
      }
    }
  }

  return filled;
}

/** Chave canônica para estradas (entre centros de 2 hexágonos) ou rios (aresta compartilhada entre 2 hexágonos) */
export function canonicalHexPairKey(a: HexCoord, b: HexCoord): string {
  const ka = hexKey(a.col, a.row);
  const kb = hexKey(b.col, b.row);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

export function parseHexPairKey(pairKey: string): [HexCoord, HexCoord] | null {
  const parts = pairKey.split("|");
  if (parts.length !== 2) return null;
  const a = parseHexKey(parts[0]);
  const b = parseHexKey(parts[1]);
  if (!a || !b) return null;
  return [a, b];
}

/** Calcula os dois pontos finais (vértices) da aresta compartilhada entre dois hexágonos adjacentes */
export function getEdgeEndpointsFromPair(
  pairKey: string,
  colParity: 0 | 1,
): [WorldPoint, WorldPoint] | null {
  const parsed = parseHexPairKey(pairKey);
  if (!parsed) return null;
  const [a, b] = parsed;

  for (let edge = 0; edge < 6; edge++) {
    const neighbor = getHexNeighborByEdge(a.col, a.row, edge, colParity);
    if (neighbor.col === b.col && neighbor.row === b.row) {
      const center = hexToWorld(a.col, a.row, colParity);
      const corners = getHexCorners(center);
      return [corners[edge], corners[(edge + 1) % 6]];
    }
  }

  return null;
}

function distToSegment(p: WorldPoint, a: WorldPoint, b: WorldPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq),
  );
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Encontra a aresta de hexágono mais próxima de um ponto no mundo (para traçar rios) */
export function findClosestHexEdge(
  wx: number,
  wy: number,
  cols: number,
  rows: number,
  colParity: 0 | 1,
  maxDistance = HEX_RADIUS * 0.45,
): { edgeKey: string; endpoints: [WorldPoint, WorldPoint] } | null {
  const hovered = worldToHex(wx, wy, colParity);
  const candidates: HexCoord[] = [
    hovered,
    ...getHexNeighbors(hovered.col, hovered.row, colParity),
  ];

  let bestKey: string | null = null;
  let bestEndpoints: [WorldPoint, WorldPoint] | null = null;
  let bestDist = maxDistance;
  const checked = new Set<string>();

  for (const hex of candidates) {
    if (!isHexInBounds(hex.col, hex.row, cols, rows)) continue;
    const center = hexToWorld(hex.col, hex.row, colParity);
    const corners = getHexCorners(center);

    for (let edge = 0; edge < 6; edge++) {
      const neighbor = getHexNeighborByEdge(hex.col, hex.row, edge, colParity);
      const key = canonicalHexPairKey(hex, neighbor);
      if (checked.has(key)) continue;
      checked.add(key);

      const p1 = corners[edge];
      const p2 = corners[(edge + 1) % 6];
      const d = distToSegment({ x: wx, y: wy }, p1, p2);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
        bestEndpoints = [p1, p2];
      }
    }
  }

  if (!bestKey || !bestEndpoints) return null;
  return { edgeKey: bestKey, endpoints: bestEndpoints };
}

export function getMapWorldBounds(
  cols: number,
  rows: number,
): {
  width: number;
  height: number;
} {
  const width = HEX_RADIUS * 2 + Math.max(0, cols - 1) * HEX_COL_STEP;
  const height = rows * HEX_ROW_STEP + (cols > 1 ? HEX_ROW_STEP / 2 : 0);
  return { width, height };
}

export function pointInPolygon(
  point: WorldPoint,
  polygon: WorldPoint[],
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonCentroid(polygon: WorldPoint[]): WorldPoint {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const pt of polygon) {
    sumX += pt.x;
    sumY += pt.y;
  }
  return { x: sumX / polygon.length, y: sumY / polygon.length };
}

/**
 * Calcula a posição do rótulo/badge de uma zona baseada em hexágonos.
 * Escolhe o centro médio e ancora no hexágono da zona mais próximo desse centro,
 * garantindo que a badge fique sempre sobre um hexágono real da zona.
 */
export function getZoneAnchorWorld(
  hexKeys: string[],
  colParity: 0 | 1,
): WorldPoint | null {
  const centers: WorldPoint[] = [];
  for (const key of hexKeys) {
    const coord = parseHexKey(key);
    if (!coord) continue;
    centers.push(hexToWorld(coord.col, coord.row, colParity));
  }
  if (centers.length === 0) return null;

  let sumX = 0;
  let sumY = 0;
  for (const c of centers) {
    sumX += c.x;
    sumY += c.y;
  }
  const avgX = sumX / centers.length;
  const avgY = sumY / centers.length;

  let best = centers[0];
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const c of centers) {
    const dSq = (c.x - avgX) ** 2 + (c.y - avgY) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = c;
    }
  }
  return best;
}

/**
 * Calcula os segmentos de aresta externa que formam o contorno de uma zona hexagonal
 * (apenas arestas cujo vizinho não pertence à mesma zona).
 */
export function getZoneOuterEdges(
  hexKeys: string[],
  colParity: 0 | 1,
): [WorldPoint, WorldPoint][] {
  const set = new Set(hexKeys);
  const edges: [WorldPoint, WorldPoint][] = [];

  for (const key of set) {
    const coord = parseHexKey(key);
    if (!coord) continue;
    const center = hexToWorld(coord.col, coord.row, colParity);
    const corners = getHexCorners(center, HEX_RADIUS);

    for (let edge = 0; edge < 6; edge++) {
      const neighbor = getHexNeighborByEdge(
        coord.col,
        coord.row,
        edge,
        colParity,
      );
      if (!set.has(hexKey(neighbor.col, neighbor.row))) {
        edges.push([corners[edge], corners[(edge + 1) % 6]]);
      }
    }
  }

  return edges;
}

export function clampHexDimensions(
  cols: number,
  rows: number,
): {
  cols: number;
  rows: number;
} {
  return {
    cols: Math.max(MIN_HEX_COLS, Math.min(MAX_HEX_COLS, Math.round(cols))),
    rows: Math.max(MIN_HEX_ROWS, Math.min(MAX_HEX_ROWS, Math.round(rows))),
  };
}

/**
 * Expande um mapa hexcrawl em qualquer direção (Norte, Sul, Leste, Oeste),
 * deslocando células, marcadores, estradas, rios, fog e vértices das zonas poligonais
 * mantendo o encaixe vertical das colunas via colParity.
 */
export function expandHexcrawlMap(
  map: HexcrawlMap,
  delta: HexExpansionDelta,
): {
  map: HexcrawlMap;
  applied: { north: number; south: number; east: number; west: number };
} | null {
  const reqNorth = Math.max(0, Math.floor(delta.north ?? 0));
  const reqSouth = Math.max(0, Math.floor(delta.south ?? 0));
  const reqEast = Math.max(0, Math.floor(delta.east ?? 0));
  const reqWest = Math.max(0, Math.floor(delta.west ?? 0));

  const availCols = Math.max(0, MAX_HEX_COLS - map.cols);
  const availRows = Math.max(0, MAX_HEX_ROWS - map.rows);

  const west = Math.min(reqWest, availCols);
  const east = Math.min(reqEast, availCols - west);
  const north = Math.min(reqNorth, availRows);
  const south = Math.min(reqSouth, availRows - north);

  if (north === 0 && south === 0 && east === 0 && west === 0) return null;

  const newCols = map.cols + west + east;
  const newRows = map.rows + north + south;
  const newParity = ((map.colParity + west) & 1) as 0 | 1;

  const nextCells: Record<string, HexCellData> = {};
  for (const [key, data] of Object.entries(map.cells)) {
    const coord = parseHexKey(key);
    if (!coord) continue;
    nextCells[hexKey(coord.col + west, coord.row + north)] = data;
  }

  const nextFogOverrides: Record<string, boolean> = {};
  for (const [key, covered] of Object.entries(map.fogOverrides)) {
    const coord = parseHexKey(key);
    if (!coord) continue;
    nextFogOverrides[hexKey(coord.col + west, coord.row + north)] = covered;
  }

  const shiftPairList = (pairs: string[]): string[] =>
    pairs
      .map((pair) => {
        const parsed = parseHexPairKey(pair);
        if (!parsed) return null;
        return canonicalHexPairKey(
          { col: parsed[0].col + west, row: parsed[0].row + north },
          { col: parsed[1].col + west, row: parsed[1].row + north },
        );
      })
      .filter((v): v is string => v !== null);

  const nextMarkers = map.markers.map((m) => ({
    ...m,
    col: m.col + west,
    row: m.row + north,
  }));

  const nextZones = map.zones.map((z) => ({
    ...z,
    hexKeys: (z.hexKeys ?? [])
      .map((key) => {
        const coord = parseHexKey(key);
        if (!coord) return null;
        return hexKey(coord.col + west, coord.row + north);
      })
      .filter((v): v is string => v !== null),
  }));

  return {
    map: {
      ...map,
      cols: newCols,
      rows: newRows,
      colParity: newParity,
      cells: nextCells,
      markers: nextMarkers,
      zones: nextZones,
      roads: shiftPairList(map.roads),
      rivers: shiftPairList(map.rivers),
      fogOverrides: nextFogOverrides,
      updatedAt: new Date().toISOString(),
    },
    applied: { north, south, east, west },
  };
}
