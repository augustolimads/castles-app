export const MIN_DUNGEON_DIM = 8;
export const MAX_DUNGEON_DIM = 120;
export const MAX_DUNGEON_AREA = 10_000;

export interface GridExpansionDelta {
  north?: number;
  south?: number;
  east?: number;
  west?: number;
}

export type DungeonThemeId =
  | "crosshatch"
  | "graph-paper"
  | "old-school"
  | "parchment"
  | "dark"
  | "gridless";

export type DungeonToolCategory =
  | "walls"
  | "doors"
  | "terrain"
  | "structures"
  | "tokens"
  | "text"
  | "select"
  | "gm"
  | "measure";

export type WallToolMode =
  | "auto-brush"
  | "auto-rect"
  | "auto-ellipse"
  | "manual-wall"
  | "manual-wall-thin"
  | "eraser";

export type DividerKind =
  | "wall"
  | "wall-thin"
  | "door"
  | "double-door"
  | "secret-door"
  | "locked-door"
  | "arch"
  | "bars"
  | "window"
  | "curtain";

export type DiagonalWallKind = "wall" | "wall-thin";

export type DiagonalWallDir = "tl-br" | "bl-tr";

export interface CellDiagonalWalls {
  /** Parede diagonal de topo-esquerda para baixo-direita (\) */
  tlBr?: DiagonalWallKind;
  /** Parede diagonal de baixo-esquerda para topo-direita (/) */
  blTr?: DiagonalWallKind;
}

export type FloorPattern = "solid" | "water" | "rubble" | "grass" | "lava";

export type StructureKind =
  | "stairs-straight"
  | "stairs-spiral"
  | "pillar-round"
  | "pillar-square"
  | "altar"
  | "statue"
  | "trap"
  | "chest"
  | "fire"
  | "pit";

export type Rotation = 0 | 90 | 180 | 270;

export interface CellStructure {
  kind: StructureKind;
  rotation: Rotation;
  color?: string;
}

export interface CellToken {
  iconId: string;
  color: string;
  rotation: Rotation;
  label?: string;
}

export interface CellText {
  value: string;
  color: string;
  rotation: Rotation;
  size?: "sm" | "md" | "lg";
}

export interface CellData {
  /** Cor do piso (hex) em células primárias (ímpar, ímpar) */
  floor?: string;
  floorPattern?: FloorPattern;
  /** Divisória em células de borda (par, ímpar) ou (ímpar, par) e cantos (par, par) */
  divider?: DividerKind;
  /** Paredes diagonais em células primárias (\ e/ou /) */
  diagonals?: CellDiagonalWalls;
  /** Estrutura em células primárias */
  structure?: CellStructure;
  /** Token monocromático em células primárias */
  token?: CellToken;
  /** Rótulo de texto em células primárias */
  text?: CellText;
  /** Elemento visível apenas para o Mestre */
  gmOnly?: boolean;
  /** Névoa de guerra cobrindo a célula no Modo Jogador */
  fog?: boolean;
}

export interface DungeonMap {
  id: string;
  name: string;
  description: string;
  ownerId: string | null;
  ownerName?: string | null;
  /** Número de quadrados táticos na largura */
  width: number;
  /** Número de quadrados táticos na altura */
  height: number;
  theme: DungeonThemeId;
  showGrid: boolean;
  gridSizeFt: number;
  /** Mapa esparso indexado por "r,c" (grid intercalado 2*H+1 x 2*W+1) */
  cells: Record<string, CellData>;
  thumbnail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CellPatch {
  before: Record<string, CellData | null>;
  after: Record<string, CellData | null>;
}

export interface GridCoord {
  r: number;
  c: number;
}

export interface RectSelection {
  minRow: number; // índice primário (0..height-1)
  maxRow: number;
  minCol: number; // índice primário (0..width-1)
  maxCol: number;
}

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function parseCellKey(key: string): GridCoord {
  const [rStr, cStr] = key.split(",");
  return {
    r: Number.parseInt(rStr ?? "0", 10),
    c: Number.parseInt(cStr ?? "0", 10),
  };
}

export function isPrimaryCell(r: number, c: number): boolean {
  return r % 2 === 1 && c % 2 === 1;
}

export function isHorizontalDivider(r: number, c: number): boolean {
  return r % 2 === 0 && c % 2 === 1;
}

export function isVerticalDivider(r: number, c: number): boolean {
  return r % 2 === 1 && c % 2 === 0;
}

export function isCornerCell(r: number, c: number): boolean {
  return r % 2 === 0 && c % 2 === 0;
}

export function isDividerCell(r: number, c: number): boolean {
  return isHorizontalDivider(r, c) || isVerticalDivider(r, c);
}

export function hasDiagonalWalls(
  diagonals?: CellDiagonalWalls | null,
): boolean {
  return Boolean(diagonals?.tlBr || diagonals?.blTr);
}

export function isCellEmpty(cell?: CellData | null): boolean {
  if (!cell) return true;
  return (
    !cell.floor &&
    !cell.floorPattern &&
    !cell.divider &&
    !hasDiagonalWalls(cell.diagonals) &&
    !cell.structure &&
    !cell.token &&
    !cell.text &&
    !cell.gmOnly &&
    !cell.fog
  );
}

export function generateDungeonId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `map-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `map-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
