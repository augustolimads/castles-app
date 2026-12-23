export type BoardTool =
  | "select"
  | "pan"
  | "pen"
  | "eraser"
  | "sticky"
  | "text"
  | "rect"
  | "circle"
  | "frame"
  | "connector";

export type BoardItemKind =
  | "sticky"
  | "text"
  | "rect"
  | "circle"
  | "frame"
  | "entity";

export type BoardEntityKind = "sheet" | "compendium" | "wiki";

export interface BoardViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface BoardItem {
  id: string;
  kind: BoardItemKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  fontSize?: number;
  // Campos opcionais usados em cards linkados (kind === "entity")
  entityKind?: BoardEntityKind;
  entityId?: string;
  wikiId?: string;
  subtitle?: string;
  badge?: string;
  thumbnail?: string;
}

export interface BoardConnector {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color: string;
  style: "solid" | "dashed";
  arrowEnd: boolean;
}

export interface BoardPoint {
  x: number;
  y: number;
}

export interface BoardStroke {
  id: string;
  /** Usa objetos { x, y } em vez de tuplas [x, y] porque o Firestore não suporta arrays aninhados */
  points: BoardPoint[];
  color: string;
  width: number;
}

/**
 * Converte pontos legados `[x, y]` para `{ x, y }` (compatível com Firestore).
 */
export function normalizeStrokePoints(rawPoints: unknown): BoardPoint[] {
  if (!Array.isArray(rawPoints)) return [];
  const result: BoardPoint[] = [];
  for (const pt of rawPoints) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        result.push({ x, y });
      }
    } else if (pt && typeof pt === "object") {
      const obj = pt as { x?: unknown; y?: unknown };
      const x = Number(obj.x);
      const y = Number(obj.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        result.push({ x, y });
      }
    }
  }
  return result;
}

export function normalizeBoardStrokes(rawStrokes: unknown): BoardStroke[] {
  if (!Array.isArray(rawStrokes)) return [];
  return rawStrokes
    .filter((s): s is Record<string, unknown> =>
      Boolean(s && typeof s === "object"),
    )
    .map((s) => ({
      id: typeof s.id === "string" && s.id ? s.id : generateBoardId("stroke"),
      points: normalizeStrokePoints(s.points),
      color: typeof s.color === "string" && s.color ? s.color : "#f59e0b",
      width:
        typeof s.width === "number" && Number.isFinite(s.width) && s.width > 0
          ? s.width
          : 4,
    }))
    .filter((s) => s.points.length > 0);
}

export interface BoardSnapshot {
  items: BoardItem[];
  connectors: BoardConnector[];
  strokes: BoardStroke[];
}

export interface BoardDocument {
  id: string;
  title: string;
  description: string;
  viewport: BoardViewport;
  items: BoardItem[];
  connectors: BoardConnector[];
  strokes: BoardStroke[];
  createdAt: string;
  updatedAt: string;
}

export type BoardSort = "updated_desc" | "title_asc" | "title_desc";

export interface BoardColorPreset {
  id: string;
  label: string;
  stickyBg: string;
  stickyBorder: string;
  stickyText: string;
  shapeBg: string;
  shapeBorder: string;
  swatch: string;
}

export const BOARD_COLOR_PRESETS: BoardColorPreset[] = [
  {
    id: "amber",
    label: "Pergaminho",
    stickyBg: "#fef08a",
    stickyBorder: "#eab308",
    stickyText: "#422006",
    shapeBg: "rgba(245, 158, 11, 0.14)",
    shapeBorder: "#d97706",
    swatch: "#f59e0b",
  },
  {
    id: "rose",
    label: "Carmim",
    stickyBg: "#fecdd3",
    stickyBorder: "#f43f5e",
    stickyText: "#4c0519",
    shapeBg: "rgba(244, 63, 94, 0.14)",
    shapeBorder: "#e11d48",
    swatch: "#f43f5e",
  },
  {
    id: "emerald",
    label: "Esmeralda",
    stickyBg: "#bbf7d0",
    stickyBorder: "#22c55e",
    stickyText: "#052e16",
    shapeBg: "rgba(16, 185, 129, 0.14)",
    shapeBorder: "#059669",
    swatch: "#10b981",
  },
  {
    id: "sky",
    label: "Safira",
    stickyBg: "#bae6fd",
    stickyBorder: "#0ea5e9",
    stickyText: "#082f49",
    shapeBg: "rgba(14, 165, 233, 0.14)",
    shapeBorder: "#0284c7",
    swatch: "#0ea5e9",
  },
  {
    id: "violet",
    label: "Arcano",
    stickyBg: "#ddd6fe",
    stickyBorder: "#8b5cf6",
    stickyText: "#2e1065",
    shapeBg: "rgba(139, 92, 246, 0.14)",
    shapeBorder: "#7c3aed",
    swatch: "#8b5cf6",
  },
  {
    id: "stone",
    label: "Pedra",
    stickyBg: "#e7e5e4",
    stickyBorder: "#78716c",
    stickyText: "#1c1917",
    shapeBg: "rgba(120, 113, 108, 0.14)",
    shapeBorder: "#78716c",
    swatch: "#78716c",
  },
];

export const PEN_COLORS = [
  "#f59e0b",
  "#ef4444",
  "#10b981",
  "#3b82f6",
  "#a855f7",
  "#f8fafc",
  "#1c1917",
] as const;

export const PEN_WIDTHS = [2, 4, 8] as const;

export function getColorPreset(colorId?: string): BoardColorPreset {
  return (
    BOARD_COLOR_PRESETS.find((c) => c.id === colorId) ?? BOARD_COLOR_PRESETS[0]
  );
}

export function generateBoardId(prefix: string): string {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${suffix}`;
}
