import type { BoardItem, BoardStroke } from "./types";

export interface ConnectorGeometry {
  path: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  midX: number;
  midY: number;
}

/**
 * Escolhe automaticamente os pontos de ancoragem mais próximos nas bordas de
 * dois elementos e gera uma curva Bézier suave estilo Miro.
 */
export function computeConnectorGeometry(
  from: Pick<BoardItem, "x" | "y" | "w" | "h">,
  to: Pick<BoardItem, "x" | "y" | "w" | "h">,
): ConnectorGeometry {
  const fromCx = from.x + from.w / 2;
  const fromCy = from.y + from.h / 2;
  const toCx = to.x + to.w / 2;
  const toCy = to.y + to.h / 2;

  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  let startX = fromCx;
  let startY = fromCy;
  let endX = toCx;
  let endY = toCy;
  let c1x = fromCx;
  let c1y = fromCy;
  let c2x = toCx;
  let c2y = toCy;

  const horizontal = Math.abs(dx) >= Math.abs(dy);

  if (horizontal) {
    const dir = dx >= 0 ? 1 : -1;
    startX = dir > 0 ? from.x + from.w : from.x;
    startY = fromCy;
    endX = dir > 0 ? to.x : to.x + to.w;
    endY = toCy;
    const curve = Math.max(40, Math.min(180, Math.abs(endX - startX) * 0.45));
    c1x = startX + dir * curve;
    c1y = startY;
    c2x = endX - dir * curve;
    c2y = endY;
  } else {
    const dir = dy >= 0 ? 1 : -1;
    startX = fromCx;
    startY = dir > 0 ? from.y + from.h : from.y;
    endX = toCx;
    endY = dir > 0 ? to.y : to.y + to.h;
    const curve = Math.max(40, Math.min(180, Math.abs(endY - startY) * 0.45));
    c1x = startX;
    c1y = startY + dir * curve;
    c2x = endX;
    c2y = endY - dir * curve;
  }

  // Ponto médio real da curva cúbica de Bézier em t = 0.5
  const midX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX;
  const midY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY;

  const path = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;

  return { path, startX, startY, endX, endY, midX, midY };
}

/**
 * Gera um caminho SVG suavizado com curvas quadráticas a partir de pontos de caneta.
 */
export function buildSmoothStrokePath(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 0.1).toFixed(1)} ${(y + 0.1).toFixed(1)}`;
  }

  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    d += ` Q ${x0.toFixed(1)} ${y0.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

/**
 * Reduz pontos muito próximos para manter os traços leves para localStorage e Firebase.
 */
export function simplifyStrokePoints(
  points: Array<[number, number]>,
  minDistance = 3,
): Array<[number, number]> {
  if (points.length <= 2) return points;
  const minSq = minDistance * minDistance;
  const out: Array<[number, number]> = [
    [Math.round(points[0][0] * 10) / 10, Math.round(points[0][1] * 10) / 10],
  ];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = out[out.length - 1];
    const dx = points[i][0] - prev[0];
    const dy = points[i][1] - prev[1];
    if (dx * dx + dy * dy >= minSq) {
      out.push([
        Math.round(points[i][0] * 10) / 10,
        Math.round(points[i][1] * 10) / 10,
      ]);
    }
  }

  const last = points[points.length - 1];
  out.push([Math.round(last[0] * 10) / 10, Math.round(last[1] * 10) / 10]);
  return out;
}

function pointToSegmentDistanceSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

/**
 * Verifica se o cursor da borracha atingiu um traço livre.
 */
export function isPointNearStroke(
  px: number,
  py: number,
  stroke: BoardStroke,
  radius = 12,
): boolean {
  const hitRadius = radius + stroke.width / 2;
  const hitSq = hitRadius * hitRadius;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    const dx = px - pts[0][0];
    const dy = py - pts[0][1];
    return dx * dx + dy * dy <= hitSq;
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const distSq = pointToSegmentDistanceSq(
      px,
      py,
      pts[i][0],
      pts[i][1],
      pts[i + 1][0],
      pts[i + 1][1],
    );
    if (distSq <= hitSq) return true;
  }
  return false;
}

/**
 * Verifica se o centro de `child` está contido dentro de um `frame` (para mover junto).
 */
export function isItemInsideFrame(
  child: Pick<BoardItem, "x" | "y" | "w" | "h">,
  frame: Pick<BoardItem, "x" | "y" | "w" | "h">,
): boolean {
  const cx = child.x + child.w / 2;
  const cy = child.y + child.h / 2;
  return (
    cx >= frame.x &&
    cx <= frame.x + frame.w &&
    cy >= frame.y &&
    cy <= frame.y + frame.h
  );
}
