import { DUNGEON_THEMES, type DungeonTheme } from "../domain/themes";
import { DUNGEON_TOKEN_MAP } from "../domain/tokens";
import {
  type CellStructure,
  type CellText,
  type CellToken,
  cellKey,
  type DiagonalWallDir,
  type DiagonalWallKind,
  type DividerKind,
  type DungeonMap,
  type FloorPattern,
  type GridCoord,
  isCornerCell,
  isHorizontalDivider,
  isPrimaryCell,
  isVerticalDivider,
  parseCellKey,
  type RectSelection,
} from "../domain/types";

export interface RenderOptions {
  cellSize: number;
  viewMode: "gm" | "player";
  hoverPrimary?: GridCoord | null;
  hoverDivider?: GridCoord | null;
  previewPrimaryCells?: GridCoord[];
  previewDivider?: { coord: GridCoord; kind: DividerKind } | null;
  previewDiagonal?: {
    coord: GridCoord;
    dir: DiagonalWallDir;
    kind: DiagonalWallKind;
  } | null;
  selection?: RectSelection | null;
  measureLine?: { start: GridCoord; end: GridCoord } | null;
  flashKeys?: Set<string>;
}

const path2DCache = new Map<string, Path2D>();

function getPath2D(d: string): Path2D | null {
  if (typeof Path2D === "undefined") return null;
  let cached = path2DCache.get(d);
  if (!cached) {
    cached = new Path2D(d);
    path2DCache.set(d, cached);
  }
  return cached;
}

/**
 * Desenha hachura cruzada estilo Dyson/Mipui ao redor das células que têm piso adjacente.
 */
function drawCrosshatchBackdrop(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  theme: DungeonTheme,
  cellSize: number,
  viewMode: "gm" | "player",
) {
  if (!theme.crosshatch) return;

  ctx.save();
  ctx.strokeStyle = theme.crosshatchColor;
  ctx.lineWidth = Math.max(1, cellSize * 0.032);
  ctx.lineCap = "round";

  for (let row = 0; row < map.height; row++) {
    for (let col = 0; col < map.width; col++) {
      const pr = row * 2 + 1;
      const pc = col * 2 + 1;
      const cell = map.cells[cellKey(pr, pc)];

      // Só hachura células vazias (fora das salas) que estejam próximas a uma célula com piso
      const hasVisibleFloor =
        Boolean(cell?.floor) &&
        !(viewMode === "player" && (cell?.fog || cell?.gmOnly));
      if (hasVisibleFloor) continue;

      let nearFloor = false;
      for (let dr = -1; dr <= 1 && !nearFloor; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = (row + dr) * 2 + 1;
          const nc = (col + dc) * 2 + 1;
          const neighbor = map.cells[cellKey(nr, nc)];
          if (
            neighbor?.floor &&
            !(viewMode === "player" && (neighbor.fog || neighbor.gmOnly))
          ) {
            nearFloor = true;
            break;
          }
        }
      }

      if (!nearFloor) continue;

      const x = col * cellSize;
      const y = row * cellSize;
      // Determinístico por (row, col): alterna grupos de 3 linhas inclinadas ou perpendiculares
      const hash = (row * 31 + col * 17) & 3;
      const step = cellSize / 4;
      ctx.beginPath();
      if (hash === 0 || hash === 2) {
        // 3 traços inclinados para a direita
        for (let i = 1; i <= 3; i++) {
          const ox = x + step * i * 0.65;
          const oy = y + step * 0.4;
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + cellSize * 0.35, oy + cellSize * 0.38);
        }
      } else {
        // 3 traços inclinados para a esquerda
        for (let i = 1; i <= 3; i++) {
          const ox = x + cellSize - step * i * 0.65;
          const oy = y + step * 0.4;
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox - cellSize * 0.35, oy + cellSize * 0.38);
        }
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawFloorPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  pattern: FloorPattern,
) {
  if (pattern === "solid") return;

  ctx.save();
  if (pattern === "water") {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.beginPath();
    for (const rowFactor of [0.32, 0.68]) {
      const wy = y + size * rowFactor;
      ctx.moveTo(x + size * 0.14, wy);
      ctx.quadraticCurveTo(
        x + size * 0.34,
        wy - size * 0.08,
        x + size * 0.5,
        wy,
      );
      ctx.quadraticCurveTo(
        x + size * 0.66,
        wy + size * 0.08,
        x + size * 0.86,
        wy,
      );
    }
    ctx.stroke();
  } else if (pattern === "lava") {
    ctx.strokeStyle = "rgba(254, 240, 138, 0.65)";
    ctx.lineWidth = Math.max(1, size * 0.055);
    ctx.beginPath();
    ctx.moveTo(x + size * 0.15, y + size * 0.3);
    ctx.lineTo(x + size * 0.48, y + size * 0.52);
    ctx.lineTo(x + size * 0.85, y + size * 0.35);
    ctx.moveTo(x + size * 0.2, y + size * 0.72);
    ctx.lineTo(x + size * 0.58, y + size * 0.64);
    ctx.lineTo(x + size * 0.82, y + size * 0.8);
    ctx.stroke();
  } else if (pattern === "rubble") {
    ctx.fillStyle = "rgba(71, 85, 105, 0.35)";
    const dots = [
      [0.24, 0.28, 0.07],
      [0.65, 0.25, 0.09],
      [0.44, 0.54, 0.08],
      [0.75, 0.68, 0.07],
      [0.28, 0.76, 0.09],
    ];
    for (const [dx, dy, rad] of dots) {
      ctx.beginPath();
      ctx.arc(x + size * dx, y + size * dy, size * rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === "grass") {
    ctx.strokeStyle = "rgba(22, 101, 52, 0.42)";
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    for (const [gx, gy] of [
      [0.28, 0.42],
      [0.68, 0.38],
      [0.45, 0.76],
    ]) {
      const bx = x + size * gx;
      const by = y + size * gy;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - size * 0.06, by - size * 0.14);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + size * 0.06, by - size * 0.14);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawDiagonalWall(
  ctx: CanvasRenderingContext2D,
  r: number,
  c: number,
  dir: DiagonalWallDir,
  kind: DiagonalWallKind,
  theme: DungeonTheme,
  cellSize: number,
  gmOnly: boolean,
  viewMode: "gm" | "player",
  alpha = 1,
) {
  if (!isPrimaryCell(r, c)) return;
  if (viewMode === "player" && gmOnly) return;

  const col = (c - 1) / 2;
  const row = (r - 1) / 2;
  const x1 = col * cellSize;
  const y1 = dir === "tl-br" ? row * cellSize : (row + 1) * cellSize;
  const x2 = (col + 1) * cellSize;
  const y2 = dir === "tl-br" ? (row + 1) * cellSize : row * cellSize;

  const wallThickness = Math.max(3, cellSize * 0.16);
  const thinThickness = Math.max(1.5, cellSize * 0.075);

  ctx.save();
  ctx.globalAlpha = gmOnly && viewMode === "gm" ? Math.min(alpha, 0.75) : alpha;
  ctx.strokeStyle = theme.wallColor;
  ctx.lineWidth = kind === "wall-thin" ? thinThickness : wallThickness;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawDivider(
  ctx: CanvasRenderingContext2D,
  r: number,
  c: number,
  kind: DividerKind,
  theme: DungeonTheme,
  cellSize: number,
  gmOnly: boolean,
  viewMode: "gm" | "player",
  alpha = 1,
) {
  const isHoriz = isHorizontalDivider(r, c);
  const isVert = isVerticalDivider(r, c);
  if (!isHoriz && !isVert) return;

  // No modo Jogador, porta secreta aparece como parede comum!
  const effectiveKind: DividerKind =
    viewMode === "player" && (kind === "secret-door" || gmOnly)
      ? kind === "secret-door"
        ? "wall"
        : kind
      : kind;

  if (viewMode === "player" && gmOnly && kind !== "secret-door") {
    return;
  }

  const x1 = isHoriz ? ((c - 1) / 2) * cellSize : (c / 2) * cellSize;
  const y1 = isHoriz ? (r / 2) * cellSize : ((r - 1) / 2) * cellSize;
  const x2 = isHoriz ? x1 + cellSize : x1;
  const y2 = isHoriz ? y1 : y1 + cellSize;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const wallThickness = Math.max(3, cellSize * 0.16);
  const thinThickness = Math.max(1.5, cellSize * 0.075);

  ctx.save();
  ctx.globalAlpha = gmOnly && viewMode === "gm" ? Math.min(alpha, 0.75) : alpha;
  ctx.strokeStyle = theme.wallColor;
  ctx.fillStyle = theme.doorFill;
  ctx.lineCap = "square";

  if (effectiveKind === "wall") {
    ctx.lineWidth = wallThickness;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (effectiveKind === "wall-thin") {
    ctx.lineWidth = thinThickness;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Para aberturas, desenhamos pequenos batentes nas pontas + símbolo central
  const stub = cellSize * 0.22;
  ctx.lineWidth = wallThickness;
  ctx.beginPath();
  if (isHoriz) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + stub, y1);
    ctx.moveTo(x2 - stub, y2);
    ctx.lineTo(x2, y2);
  } else {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1, y1 + stub);
    ctx.moveTo(x2, y2 - stub);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();

  const span = cellSize - stub * 2;
  const thick = Math.max(4, cellSize * 0.22);

  ctx.translate(mx, my);
  if (isVert) ctx.rotate(Math.PI / 2);

  if (effectiveKind === "door" || effectiveKind === "locked-door") {
    ctx.fillStyle = theme.doorFill;
    ctx.strokeStyle = theme.doorStroke;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.055);
    ctx.fillRect(-span / 2, -thick / 2, span, thick);
    ctx.strokeRect(-span / 2, -thick / 2, span, thick);

    if (effectiveKind === "locked-door") {
      // Marca de cadeado / trava no centro
      ctx.fillStyle = theme.doorStroke;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, cellSize * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effectiveKind === "double-door") {
    ctx.fillStyle = theme.doorFill;
    ctx.strokeStyle = theme.doorStroke;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.055);
    ctx.fillRect(-span / 2, -thick / 2, span, thick);
    ctx.strokeRect(-span / 2, -thick / 2, span, thick);
    ctx.beginPath();
    ctx.moveTo(0, -thick / 2);
    ctx.lineTo(0, thick / 2);
    ctx.stroke();
  } else if (effectiveKind === "secret-door") {
    // Parede tracejada + "S" estilizado no modo Mestre
    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.setLineDash([cellSize * 0.1, cellSize * 0.08]);
    ctx.beginPath();
    ctx.moveTo(-span / 2, 0);
    ctx.lineTo(span / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.max(8, Math.round(cellSize * 0.28))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", 0, 0.5);
  } else if (effectiveKind === "arch") {
    ctx.strokeStyle = theme.doorStroke;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.05);
    ctx.setLineDash([cellSize * 0.09, cellSize * 0.09]);
    ctx.beginPath();
    ctx.moveTo(-span / 2, 0);
    ctx.lineTo(span / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (effectiveKind === "bars") {
    ctx.strokeStyle = theme.doorStroke;
    ctx.lineWidth = Math.max(1.2, cellSize * 0.045);
    ctx.beginPath();
    ctx.moveTo(-span / 2, 0);
    ctx.lineTo(span / 2, 0);
    ctx.stroke();
    ctx.fillStyle = theme.doorStroke;
    for (const factor of [-0.3, 0, 0.3]) {
      ctx.beginPath();
      ctx.arc(
        span * factor,
        0,
        Math.max(1.5, cellSize * 0.055),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (effectiveKind === "window") {
    ctx.strokeStyle = theme.doorStroke;
    ctx.lineWidth = Math.max(1.2, cellSize * 0.045);
    ctx.beginPath();
    ctx.moveTo(-span / 2, -thick * 0.3);
    ctx.lineTo(span / 2, -thick * 0.3);
    ctx.moveTo(-span / 2, thick * 0.3);
    ctx.lineTo(span / 2, thick * 0.3);
    ctx.stroke();
  } else if (effectiveKind === "curtain") {
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = Math.max(1.8, cellSize * 0.065);
    ctx.beginPath();
    ctx.moveTo(-span / 2, 0);
    ctx.quadraticCurveTo(-span / 4, -thick * 0.45, 0, 0);
    ctx.quadraticCurveTo(span / 4, thick * 0.45, span / 2, 0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStructure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  structure: CellStructure,
  theme: DungeonTheme,
) {
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate((structure.rotation * Math.PI) / 180);

  const stroke = structure.color || theme.structureStroke;
  const fill = theme.structureFill;
  const half = size / 2;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = Math.max(1.3, size * 0.05);

  switch (structure.kind) {
    case "stairs-straight": {
      const pad = size * 0.1;
      const w = size - pad * 2;
      ctx.strokeRect(-half + pad, -half + pad, w, w);
      const steps = 5;
      for (let i = 1; i < steps; i++) {
        const sy = -half + pad + (w / steps) * i;
        // Degraus afinam na direção da subida (estilo Mipui / OSR)
        const inset = (i / steps) * w * 0.22;
        ctx.beginPath();
        ctx.moveTo(-half + pad + inset, sy);
        ctx.lineTo(half - pad - inset, sy);
        ctx.stroke();
      }
      // Seta de direção
      ctx.beginPath();
      ctx.moveTo(0, half - pad - size * 0.1);
      ctx.lineTo(0, -half + pad + size * 0.14);
      ctx.lineTo(-size * 0.1, -half + pad + size * 0.26);
      ctx.moveTo(0, -half + pad + size * 0.14);
      ctx.lineTo(size * 0.1, -half + pad + size * 0.26);
      ctx.stroke();
      break;
    }
    case "stairs-spiral": {
      const rad = size * 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
        ctx.stroke();
      }
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pillar-round": {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "pillar-square": {
      const side = size * 0.56;
      ctx.fillRect(-side / 2, -side / 2, side, side);
      ctx.strokeRect(-side / 2, -side / 2, side, side);
      break;
    }
    case "altar": {
      const w = size * 0.74;
      const h = size * 0.44;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, 0);
      ctx.lineTo(w * 0.28, 0);
      ctx.moveTo(0, -h * 0.32);
      ctx.lineTo(0, h * 0.32);
      ctx.stroke();
      break;
    }
    case "statue": {
      const r = size * 0.32;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.6);
      ctx.lineTo(r * 0.6, r * 0.6);
      ctx.moveTo(r * 0.6, -r * 0.6);
      ctx.lineTo(-r * 0.6, r * 0.6);
      ctx.stroke();
      break;
    }
    case "trap": {
      const r = size * 0.34;
      ctx.strokeStyle = "#dc2626";
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();
      break;
    }
    case "chest": {
      const w = size * 0.66;
      const h = size * 0.48;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h * 0.08);
      ctx.lineTo(w / 2, -h * 0.08);
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.fillRect(-size * 0.06, -h * 0.16, size * 0.12, size * 0.16);
      break;
    }
    case "fire": {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pit": {
      const s = size * 0.76;
      ctx.fillStyle = "#18181b";
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeStyle = stroke;
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.moveTo(-s / 2, -s / 2);
      ctx.lineTo(s / 2, s / 2);
      ctx.moveTo(s / 2, -s / 2);
      ctx.lineTo(-s / 2, s / 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  token: CellToken,
  theme: DungeonTheme,
) {
  const def = DUNGEON_TOKEN_MAP.get(token.iconId);
  if (!def) return;

  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate((token.rotation * Math.PI) / 180);

  const scale = (size * 0.72) / 24;
  ctx.scale(scale, scale);
  ctx.translate(-12, -12);

  const color = token.color || theme.defaultInk;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const d of def.paths) {
    const p = getPath2D(d);
    if (!p) continue;
    if (def.strokeOnly) {
      ctx.stroke(p);
    } else {
      ctx.fill(p);
    }
  }

  ctx.restore();
}

function drawTextLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  text: CellText,
  theme: DungeonTheme,
) {
  if (!text.value.trim()) return;

  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate((text.rotation * Math.PI) / 180);

  const fontScale =
    text.size === "sm" ? 0.34 : text.size === "lg" ? 0.62 : 0.46;
  const fontSize = Math.max(9, Math.round(size * fontScale));
  ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Halo discreto para garantir legibilidade sobre qualquer piso/grade
  ctx.lineWidth = Math.max(2, fontSize * 0.22);
  ctx.strokeStyle = theme.defaultFloor;
  ctx.strokeText(text.value, 0, 0);

  ctx.fillStyle = text.color || theme.defaultInk;
  ctx.fillText(text.value, 0, 0);
  ctx.restore();
}

/**
 * Renderiza o mapa completo no contexto 2D do Canvas.
 */
export function renderDungeonMap(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  options: RenderOptions,
) {
  const { cellSize, viewMode } = options;
  const theme = DUNGEON_THEMES[map.theme] ?? DUNGEON_THEMES.crosshatch;
  const totalWidth = map.width * cellSize;
  const totalHeight = map.height * cellSize;

  // 1. Fundo
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, totalWidth, totalHeight);

  // 2. Hachura externa (Cross Hatch / Old School / Parchment)
  drawCrosshatchBackdrop(ctx, map, theme, cellSize, viewMode);

  // 3. Pisos e padrões de terreno
  for (const [key, cell] of Object.entries(map.cells)) {
    if (!cell.floor) continue;
    const { r, c } = parseCellKey(key);
    if (!isPrimaryCell(r, c)) continue;
    if (viewMode === "player" && cell.gmOnly) continue;

    const col = (c - 1) / 2;
    const row = (r - 1) / 2;
    const x = col * cellSize;
    const y = row * cellSize;

    ctx.save();
    if (viewMode === "gm" && cell.gmOnly) {
      ctx.globalAlpha = 0.68;
    }
    ctx.fillStyle = cell.floor;
    ctx.fillRect(x, y, cellSize, cellSize);
    if (cell.floorPattern && cell.floorPattern !== "solid") {
      drawFloorPattern(ctx, x, y, cellSize, cell.floorPattern);
    }
    ctx.restore();
  }

  // 4. Grade tática (5ft por quadrado + destaque mais escuro a cada 10ft)
  const shouldDrawGrid = map.showGrid && !theme.hideGridByDefault;
  if (shouldDrawGrid) {
    const majorStep = map.gridSizeFt === 5 ? 2 : 5;
    ctx.save();

    // 4a. Linhas secundárias (5ft) primeiro
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let col = 0; col <= map.width; col++) {
      if (col % majorStep === 0) continue;
      const x = Math.round(col * cellSize) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, totalHeight);
    }
    for (let row = 0; row <= map.height; row++) {
      if (row % majorStep === 0) continue;
      const y = Math.round(row * cellSize) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(totalWidth, y);
    }
    ctx.stroke();

    // 4b. Linhas principais (10ft na escala padrão de 5ft) por cima
    ctx.strokeStyle = theme.gridMajorLine;
    ctx.lineWidth = cellSize >= 18 ? 1.5 : 1.2;
    ctx.beginPath();
    for (let col = 0; col <= map.width; col += majorStep) {
      const x = Math.round(col * cellSize) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, totalHeight);
    }
    for (let row = 0; row <= map.height; row += majorStep) {
      const y = Math.round(row * cellSize) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(totalWidth, y);
    }
    ctx.stroke();

    ctx.restore();
  }

  // 5. Estruturas, Tokens e Textos nas células primárias
  for (const [key, cell] of Object.entries(map.cells)) {
    const { r, c } = parseCellKey(key);
    if (!isPrimaryCell(r, c)) continue;
    if (viewMode === "player" && (cell.gmOnly || cell.fog)) continue;

    const col = (c - 1) / 2;
    const row = (r - 1) / 2;
    const x = col * cellSize;
    const y = row * cellSize;

    ctx.save();
    if (viewMode === "gm" && cell.gmOnly) {
      ctx.globalAlpha = 0.72;
    }
    if (cell.structure) {
      drawStructure(ctx, x, y, cellSize, cell.structure, theme);
    }
    if (cell.token) {
      drawToken(ctx, x, y, cellSize, cell.token, theme);
    }
    if (cell.text) {
      drawTextLabel(ctx, x, y, cellSize, cell.text, theme);
    }
    ctx.restore();

    // Indicador discreto "GM" no canto no modo Mestre
    if (viewMode === "gm" && cell.gmOnly) {
      ctx.save();
      ctx.fillStyle = "rgba(217, 119, 6, 0.85)";
      ctx.fillRect(x + 2, y + 2, 6, 6);
      ctx.restore();
    }
  }

  // 6. Paredes, divisórias, cantos e paredes diagonais
  const wallCornerSize = Math.max(3, cellSize * 0.16);
  for (const [key, cell] of Object.entries(map.cells)) {
    const { r, c } = parseCellKey(key);
    if (cell.divider) {
      if (isCornerCell(r, c)) {
        const cx = (c / 2) * cellSize;
        const cy = (r / 2) * cellSize;
        ctx.fillStyle = theme.wallColor;
        ctx.fillRect(
          cx - wallCornerSize / 2,
          cy - wallCornerSize / 2,
          wallCornerSize,
          wallCornerSize,
        );
      } else {
        drawDivider(
          ctx,
          r,
          c,
          cell.divider,
          theme,
          cellSize,
          Boolean(cell.gmOnly),
          viewMode,
        );
      }
    }

    if (cell.diagonals && isPrimaryCell(r, c)) {
      if (viewMode === "player" && cell.fog) continue;
      if (cell.diagonals.tlBr) {
        drawDiagonalWall(
          ctx,
          r,
          c,
          "tl-br",
          cell.diagonals.tlBr,
          theme,
          cellSize,
          Boolean(cell.gmOnly),
          viewMode,
        );
      }
      if (cell.diagonals.blTr) {
        drawDiagonalWall(
          ctx,
          r,
          c,
          "bl-tr",
          cell.diagonals.blTr,
          theme,
          cellSize,
          Boolean(cell.gmOnly),
          viewMode,
        );
      }
    }
  }

  // 7. Névoa de Guerra (Fog of War)
  for (const [key, cell] of Object.entries(map.cells)) {
    if (!cell.fog) continue;
    const { r, c } = parseCellKey(key);
    if (!isPrimaryCell(r, c)) continue;
    const col = (c - 1) / 2;
    const row = (r - 1) / 2;
    const x = col * cellSize;
    const y = row * cellSize;

    ctx.fillStyle = viewMode === "player" ? theme.fogFill : theme.fogGmOverlay;
    ctx.fillRect(x, y, cellSize, cellSize);
  }

  // 8. Flash de destaque Undo/Redo (estilo Mipui)
  if (options.flashKeys && options.flashKeys.size > 0) {
    ctx.save();
    ctx.fillStyle = "rgba(59, 130, 246, 0.28)";
    for (const key of options.flashKeys) {
      const { r, c } = parseCellKey(key);
      if (isPrimaryCell(r, c)) {
        ctx.fillRect(
          ((c - 1) / 2) * cellSize,
          ((r - 1) / 2) * cellSize,
          cellSize,
          cellSize,
        );
      }
    }
    ctx.restore();
  }

  // 9. Preview de arraste / hover
  if (options.previewPrimaryCells && options.previewPrimaryCells.length > 0) {
    ctx.save();
    ctx.fillStyle = "rgba(59, 130, 246, 0.25)";
    ctx.strokeStyle = "rgba(37, 99, 235, 0.85)";
    ctx.lineWidth = 1.5;
    for (const { r, c } of options.previewPrimaryCells) {
      const x = ((c - 1) / 2) * cellSize;
      const y = ((r - 1) / 2) * cellSize;
      ctx.fillRect(x, y, cellSize, cellSize);
      ctx.strokeRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
    }
    ctx.restore();
  } else if (options.hoverPrimary) {
    const x = ((options.hoverPrimary.c - 1) / 2) * cellSize;
    const y = ((options.hoverPrimary.r - 1) / 2) * cellSize;
    ctx.save();
    ctx.strokeStyle = "rgba(59, 130, 246, 0.75)";
    ctx.fillStyle = "rgba(59, 130, 246, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, cellSize, cellSize);
    ctx.strokeRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
    ctx.restore();
  }

  if (options.previewDiagonal) {
    const { coord, dir, kind } = options.previewDiagonal;
    const col = (coord.c - 1) / 2;
    const row = (coord.r - 1) / 2;
    const x1 = col * cellSize;
    const y1 = dir === "tl-br" ? row * cellSize : (row + 1) * cellSize;
    const x2 = (col + 1) * cellSize;
    const y2 = dir === "tl-br" ? (row + 1) * cellSize : row * cellSize;

    ctx.save();
    ctx.strokeStyle = "rgba(59, 130, 246, 0.35)";
    ctx.lineWidth = Math.max(7, cellSize * 0.28);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();

    drawDiagonalWall(
      ctx,
      coord.r,
      coord.c,
      dir,
      kind,
      theme,
      cellSize,
      false,
      "gm",
      0.72,
    );
  } else if (options.previewDivider) {
    drawDivider(
      ctx,
      options.previewDivider.coord.r,
      options.previewDivider.coord.c,
      options.previewDivider.kind,
      theme,
      cellSize,
      false,
      "gm",
      0.65,
    );
  } else if (options.hoverDivider) {
    const { r, c } = options.hoverDivider;
    const isHoriz = isHorizontalDivider(r, c);
    const x1 = isHoriz ? ((c - 1) / 2) * cellSize : (c / 2) * cellSize;
    const y1 = isHoriz ? (r / 2) * cellSize : ((r - 1) / 2) * cellSize;
    const x2 = isHoriz ? x1 + cellSize : x1;
    const y2 = isHoriz ? y1 : y1 + cellSize;
    ctx.save();
    ctx.strokeStyle = "rgba(59, 130, 246, 0.85)";
    ctx.lineWidth = Math.max(4, cellSize * 0.18);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  // 10. Caixa de seleção retangular
  if (options.selection) {
    const { minRow, maxRow, minCol, maxCol } = options.selection;
    const sx = minCol * cellSize;
    const sy = minRow * cellSize;
    const sw = (maxCol - minCol + 1) * cellSize;
    const sh = (maxRow - minRow + 1) * cellSize;
    ctx.save();
    ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.restore();
  }

  // 11. Régua tática de medição
  if (options.measureLine) {
    const { start, end } = options.measureLine;
    const sx = ((start.c - 1) / 2 + 0.5) * cellSize;
    const sy = ((start.r - 1) / 2 + 0.5) * cellSize;
    const ex = ((end.c - 1) / 2 + 0.5) * cellSize;
    const ey = ((end.r - 1) / 2 + 0.5) * cellSize;

    const dx = Math.abs((end.c - start.c) / 2);
    const dy = Math.abs((end.r - start.r) / 2);
    const squares = Math.round(Math.hypot(dx, dy) * 10) / 10;
    const feet = Math.round(squares * (map.gridSizeFt || 5));
    const meters = Math.round(feet * 0.3 * 10) / 10;
    const label = `${squares} qd • ${feet}ft (${meters}m)`;

    ctx.save();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.arc(ex, ey, 4, 0, Math.PI * 2);
    ctx.fill();

    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2 - 14;
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    const metrics = ctx.measureText(label);
    const padX = 8;
    const boxW = metrics.width + padX * 2;
    const boxH = 22;
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(mx - boxW / 2, my - boxH / 2, boxW, boxH);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, mx, my);
    ctx.restore();
  }
}

/**
 * Exporta o mapa para Data URL PNG em alta resolução.
 */
export function exportDungeonToPngDataUrl(
  map: DungeonMap,
  options?: { cellSize?: number; viewMode?: "gm" | "player" },
): string {
  const requestedCellSize = options?.cellSize ?? 48;
  const maxExportPx = 6144;
  const safeMaxCell = Math.max(
    12,
    Math.floor(maxExportPx / Math.max(1, map.width, map.height)),
  );
  const cellSize = Math.min(requestedCellSize, safeMaxCell);
  const viewMode = options?.viewMode ?? "gm";
  const canvas = document.createElement("canvas");
  canvas.width = map.width * cellSize;
  canvas.height = map.height * cellSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  renderDungeonMap(ctx, map, { cellSize, viewMode });
  return canvas.toDataURL("image/png");
}

/**
 * Gera uma miniatura compacta (WebP/PNG) do mapa para exibir na galeria /dungeon.
 */
export function generateDungeonThumbnail(map: DungeonMap): string {
  if (typeof document === "undefined") return "";
  const targetMaxW = 360;
  const targetMaxH = 220;
  const cellSize = Math.max(
    4,
    Math.min(
      18,
      Math.floor(Math.min(targetMaxW / map.width, targetMaxH / map.height)),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = map.width * cellSize;
  canvas.height = map.height * cellSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  renderDungeonMap(ctx, map, { cellSize, viewMode: "gm" });
  try {
    return canvas.toDataURL("image/webp", 0.72);
  } catch {
    return canvas.toDataURL("image/png");
  }
}
