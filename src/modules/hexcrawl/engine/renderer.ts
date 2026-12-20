"use client";

import {
  getEdgeEndpointsFromPair,
  getHexCorners,
  getHexesInBrush,
  getMapWorldBounds,
  getZoneAnchorWorld,
  getZoneOuterEdges,
  HEX_COL_STEP,
  HEX_HEIGHT,
  HEX_RADIUS,
  HEX_ROW_STEP,
  HEX_WIDTH,
  type HexCoord,
  hexKey,
  hexToWorld,
  parseHexKey,
  parseHexPairKey,
} from "../domain/hex-math";
import {
  getMarkerIconSrc,
  HEX_TERRAIN_MAP,
  type HexcrawlMap,
  type HexcrawlTool,
  type HexMarker,
  hasHexCellContent,
  isHexCellCoveredByFog,
  type WorldPoint,
} from "../domain/types";
import { getOrLoadHexAsset } from "./asset-cache";

export interface CanvasCamera {
  x: number;
  y: number;
  scale: number;
}

export interface HexcrawlSelection {
  type: "hex" | "marker" | "zone";
  hexKey?: string;
  markerId?: string;
  zoneId?: string;
}

export interface ZoneBadgeHitBox {
  zoneId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HexcrawlRenderOverlay {
  activeTool: HexcrawlTool;
  brushSize: number;
  hoveredHex: HexCoord | null;
  hoveredEdge: { edgeKey: string; endpoints: [WorldPoint, WorldPoint] } | null;
  hoveredZoneBadgeId: string | null;
  selection: HexcrawlSelection | null;
  activeZoneId: string | null;
  zoneMode: "paint" | "erase";
  draggingMarker: {
    marker: HexMarker;
    targetCol: number;
    targetRow: number;
  } | null;
  roadAnchorHex: HexCoord | null;
  fogPaintCovered: boolean;
}

function traceHexPath(
  ctx: CanvasRenderingContext2D,
  center: WorldPoint,
  radius = HEX_RADIUS,
) {
  const corners = getHexCorners(center, radius);
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 6; i++) {
    ctx.lineTo(corners[i].x, corners[i].y);
  }
  ctx.closePath();
}

function hexToRgba(hexColor: string, alpha: number): string {
  const clean = hexColor.replace("#", "").trim();
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0] + clean[0], 16);
    const g = Number.parseInt(clean[1] + clean[1], 16);
    const b = Number.parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(245, 158, 11, ${alpha})`;
}

/** Calcula as posições dos marcadores dentro de um hexágono (suporta múltiplos no mesmo hex) */
export function getMarkerPositionsInHex(
  center: WorldPoint,
  count: number,
): { x: number; y: number; size: number }[] {
  const baseY = center.y - 4;
  if (count <= 1) {
    return [{ x: center.x, y: baseY, size: 34 }];
  }
  if (count === 2) {
    return [
      { x: center.x - 15, y: baseY, size: 26 },
      { x: center.x + 15, y: baseY, size: 26 },
    ];
  }
  if (count === 3) {
    return [
      { x: center.x, y: baseY - 12, size: 23 },
      { x: center.x - 14, y: baseY + 10, size: 23 },
      { x: center.x + 14, y: baseY + 10, size: 23 },
    ];
  }
  const positions: { x: number; y: number; size: number }[] = [];
  const cols = Math.ceil(Math.sqrt(count));
  const spacing = 22;
  const size = 20;
  for (let i = 0; i < count; i++) {
    const gx = i % cols;
    const gy = Math.floor(i / cols);
    const rowCount = Math.ceil(count / cols);
    positions.push({
      x: center.x + (gx - (cols - 1) / 2) * spacing,
      y: baseY + (gy - (rowCount - 1) / 2) * spacing,
      size,
    });
  }
  return positions;
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  marker: HexMarker,
  x: number,
  y: number,
  size: number,
  options: {
    selected: boolean;
    ghost?: boolean;
    showLabel: boolean;
  },
) {
  const half = size / 2;
  const iconSrc = getMarkerIconSrc(marker);
  const asset = getOrLoadHexAsset(iconSrc, false);

  ctx.save();
  if (options.ghost) {
    ctx.globalAlpha = 0.65;
  }

  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;

  if (marker.kind === "token") {
    ctx.beginPath();
    ctx.arc(x, y, half + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = options.selected ? "#f59e0b" : "#1c1917";
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, half - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#292524";
    ctx.fill();
    if (asset?.loaded) {
      ctx.drawImage(asset.img, x - half + 1, y - half + 1, size - 2, size - 2);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(x, y, half + 1.5, 0, Math.PI * 2);
    ctx.lineWidth = options.selected ? 2.5 : 1.8;
    ctx.strokeStyle = options.selected ? "#fde047" : "#fbbf24";
    ctx.stroke();
  } else {
    const r = Math.max(5, size * 0.22);
    const drawRoundedRect = (
      rx: number,
      ry: number,
      rw: number,
      rh: number,
      rad: number,
    ) => {
      ctx.beginPath();
      ctx.moveTo(rx + rad, ry);
      ctx.lineTo(rx + rw - rad, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
      ctx.lineTo(rx + rw, ry + rh - rad);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
      ctx.lineTo(rx + rad, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
      ctx.lineTo(rx, ry + rad);
      ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
      ctx.closePath();
    };

    drawRoundedRect(x - half, y - half, size, size, r);
    ctx.fillStyle = "#fef3c7";
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.save();
    drawRoundedRect(x - half + 1.5, y - half + 1.5, size - 3, size - 3, r - 1);
    ctx.clip();
    if (asset?.loaded) {
      ctx.drawImage(
        asset.img,
        x - half + 1.5,
        y - half + 1.5,
        size - 3,
        size - 3,
      );
    }
    ctx.restore();

    drawRoundedRect(x - half, y - half, size, size, r);
    ctx.lineWidth = options.selected ? 2.5 : 1.6;
    ctx.strokeStyle = options.selected ? "#f59e0b" : "#451a03";
    ctx.stroke();
  }

  if (options.showLabel && marker.name.trim()) {
    ctx.shadowColor = "transparent";
    const label =
      marker.name.length > 16 ? `${marker.name.slice(0, 15)}…` : marker.name;
    ctx.font = "600 9px ui-sans-serif, system-ui, sans-serif";
    const metrics = ctx.measureText(label);
    const padX = 4;
    const pillW = metrics.width + padX * 2;
    const pillH = 13;
    const pillX = x - pillW / 2;
    const pillY = y + half + 3;

    ctx.fillStyle = "rgba(24, 20, 17, 0.82)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 3);
    ctx.fill();

    ctx.fillStyle = "#fef3c7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, pillY + pillH / 2 + 0.5);
  }

  ctx.restore();
}

export function renderHexcrawlCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  map: HexcrawlMap,
  camera: CanvasCamera,
  overlay: HexcrawlRenderOverlay,
): ZoneBadgeHitBox[] {
  const zoneBadgeHitBoxes: ZoneBadgeHitBox[] = [];

  ctx.save();
  ctx.fillStyle = "#181512";
  ctx.fillRect(0, 0, width, height);

  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.scale, camera.scale);

  // Viewport culling
  const worldMinX = -camera.x / camera.scale - HEX_WIDTH;
  const worldMinY = -camera.y / camera.scale - HEX_HEIGHT;
  const worldMaxX = (width - camera.x) / camera.scale + HEX_WIDTH;
  const worldMaxY = (height - camera.y) / camera.scale + HEX_HEIGHT;

  const minCol = Math.max(
    1,
    Math.floor((worldMinX - HEX_RADIUS) / HEX_COL_STEP) + 1,
  );
  const maxCol = Math.min(
    map.cols,
    Math.ceil((worldMaxX - HEX_RADIUS) / HEX_COL_STEP) + 1,
  );
  const minRow = Math.max(
    1,
    Math.floor((worldMinY - HEX_HEIGHT / 2) / HEX_ROW_STEP) + 1,
  );
  const maxRow = Math.min(
    map.rows,
    Math.ceil((worldMaxY - HEX_HEIGHT / 2) / HEX_ROW_STEP) + 2,
  );

  // 1. Terrenos + Grade
  for (let col = minCol; col <= maxCol; col++) {
    for (let row = minRow; row <= maxRow; row++) {
      const key = hexKey(col, row);
      const cell = map.cells[key];
      const terrainId = cell?.terrain ?? map.defaultTerrain;
      const terrainDef = HEX_TERRAIN_MAP[terrainId] ?? HEX_TERRAIN_MAP.grama;
      const center = hexToWorld(col, row, map.colParity);

      ctx.save();
      traceHexPath(ctx, center, HEX_RADIUS + 0.6);
      ctx.clip();

      const asset = getOrLoadHexAsset(terrainDef.imageSrc, true);
      if (asset?.loaded && asset.crop.sw > 0 && asset.crop.sh > 0) {
        const bleed = 1.2;
        ctx.drawImage(
          asset.img,
          asset.crop.sx,
          asset.crop.sy,
          asset.crop.sw,
          asset.crop.sh,
          center.x - HEX_RADIUS - bleed,
          center.y - HEX_HEIGHT / 2 - bleed,
          HEX_WIDTH + bleed * 2,
          HEX_HEIGHT + bleed * 2,
        );
      } else {
        ctx.fillStyle = terrainDef.fallbackColor;
        ctx.fillRect(
          center.x - HEX_RADIUS - 1,
          center.y - HEX_HEIGHT / 2 - 1,
          HEX_WIDTH + 2,
          HEX_HEIGHT + 2,
        );
      }
      ctx.restore();

      if (map.showGrid) {
        traceHexPath(ctx, center, HEX_RADIUS);
        ctx.strokeStyle = "rgba(38, 29, 20, 0.32)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // 2. Rios (nas arestas dos hexágonos)
  if (map.rivers.length > 0) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = "rgba(15, 45, 78, 0.72)";
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    for (const edgeKey of map.rivers) {
      const endpoints = getEdgeEndpointsFromPair(edgeKey, map.colParity);
      if (!endpoints) continue;
      ctx.moveTo(endpoints[0].x, endpoints[0].y);
      ctx.lineTo(endpoints[1].x, endpoints[1].y);
    }
    ctx.stroke();

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4.6;
    ctx.stroke();

    ctx.strokeStyle = "rgba(224, 242, 254, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Estradas (centro a centro)
  if (map.roads.length > 0) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const traceRoads = () => {
      ctx.beginPath();
      for (const pairKey of map.roads) {
        const parsed = parseHexPairKey(pairKey);
        if (!parsed) continue;
        const p1 = hexToWorld(parsed[0].col, parsed[0].row, map.colParity);
        const p2 = hexToWorld(parsed[1].col, parsed[1].row, map.colParity);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
    };

    traceRoads();
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 7;
    ctx.stroke();

    traceRoads();
    ctx.strokeStyle = "#e7c98f";
    ctx.lineWidth = 4;
    ctx.stroke();

    traceRoads();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(120, 53, 15, 0.55)";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Preenchimento e borda externa das Zonas hexagonais (a badge fica na camada mais alta!)
  if (map.showZones && map.zones.length > 0) {
    for (const zone of map.zones) {
      const keys = zone.hexKeys ?? [];
      if (keys.length === 0) continue;

      const isActive =
        (overlay.activeTool === "zone" && overlay.activeZoneId === zone.id) ||
        (overlay.selection?.type === "zone" &&
          overlay.selection.zoneId === zone.id) ||
        overlay.hoveredZoneBadgeId === zone.id;

      ctx.save();
      ctx.fillStyle = hexToRgba(zone.fillColor, zone.fillOpacity);
      for (const key of keys) {
        const coord = parseHexKey(key);
        if (!coord) continue;
        if (
          coord.col < minCol - 1 ||
          coord.col > maxCol + 1 ||
          coord.row < minRow - 1 ||
          coord.row > maxRow + 1
        ) {
          continue;
        }
        const center = hexToWorld(coord.col, coord.row, map.colParity);
        traceHexPath(ctx, center, HEX_RADIUS + 0.3);
        ctx.fill();
      }

      // Contorno somente nas arestas externas da zona
      const outerEdges = getZoneOuterEdges(keys, map.colParity);
      if (outerEdges.length > 0) {
        ctx.beginPath();
        for (const [p1, p2] of outerEdges) {
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = zone.borderColor;
        ctx.lineWidth = isActive ? 3.8 : 2.8;
        ctx.stroke();

        if (isActive) {
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
  }

  // 5. Indicador discreto de hexágonos com conteúdo
  for (let col = minCol; col <= maxCol; col++) {
    for (let row = minRow; row <= maxRow; row++) {
      const key = hexKey(col, row);
      if (!hasHexCellContent(map.cells[key])) continue;
      if (!map.masterMode && isHexCellCoveredByFog(map, key)) continue;

      const center = hexToWorld(col, row, map.colParity);
      const badgeX = center.x + HEX_RADIUS * 0.44;
      const badgeY = center.y - HEX_HEIGHT * 0.34;

      ctx.save();
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#1c1917";
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. Marcadores (Pontos de Referência e Tokens de Mapa)
  const markersByHex = new Map<string, HexMarker[]>();
  for (const marker of map.markers) {
    if (
      marker.col < minCol - 1 ||
      marker.col > maxCol + 1 ||
      marker.row < minRow - 1 ||
      marker.row > maxRow + 1
    ) {
      continue;
    }
    const key = hexKey(marker.col, marker.row);
    if (!map.masterMode && isHexCellCoveredByFog(map, key)) {
      continue;
    }
    const list = markersByHex.get(key) ?? [];
    list.push(marker);
    markersByHex.set(key, list);
  }

  const showMarkerLabels = camera.scale >= 0.72;
  for (const [key, list] of markersByHex.entries()) {
    const [cStr, rStr] = key.split(",");
    const center = hexToWorld(
      Number.parseInt(cStr, 10),
      Number.parseInt(rStr, 10),
      map.colParity,
    );
    const positions = getMarkerPositionsInHex(center, list.length);
    list.forEach((marker, idx) => {
      const pos = positions[idx] ?? { x: center.x, y: center.y - 4, size: 28 };
      const isSelected =
        overlay.selection?.type === "marker" &&
        overlay.selection.markerId === marker.id;
      drawMarker(ctx, marker, pos.x, pos.y, pos.size, {
        selected: isSelected,
        showLabel: showMarkerLabels || isSelected,
      });
    });
  }

  if (overlay.draggingMarker) {
    const destCenter = hexToWorld(
      overlay.draggingMarker.targetCol,
      overlay.draggingMarker.targetRow,
      map.colParity,
    );
    drawMarker(
      ctx,
      overlay.draggingMarker.marker,
      destCenter.x,
      destCenter.y - 4,
      34,
      {
        selected: true,
        ghost: true,
        showLabel: true,
      },
    );
  }

  // 7. Camada de Fog of War
  for (let col = minCol; col <= maxCol; col++) {
    for (let row = minRow; row <= maxRow; row++) {
      const key = hexKey(col, row);
      if (!isHexCellCoveredByFog(map, key)) continue;

      const center = hexToWorld(col, row, map.colParity);
      ctx.save();
      traceHexPath(ctx, center, HEX_RADIUS + 0.5);
      if (map.masterMode) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.48)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = "#1c1917";
        ctx.fill();
        ctx.strokeStyle = "rgba(68, 64, 60, 0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 8. Coordenadas 8px na base inferior de cada hexágono
  if (map.showCoords && camera.scale >= 0.42) {
    ctx.save();
    ctx.font = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    for (let col = minCol; col <= maxCol; col++) {
      for (let row = minRow; row <= maxRow; row++) {
        const key = hexKey(col, row);
        const covered = isHexCellCoveredByFog(map, key);
        const center = hexToWorld(col, row, map.colParity);
        const labelX = center.x;
        const labelY = center.y + HEX_HEIGHT / 2 - 3;

        if (!map.masterMode && covered) {
          ctx.fillStyle = "rgba(168, 162, 158, 0.5)";
          ctx.fillText(key, labelX, labelY);
        } else {
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = "rgba(18, 14, 10, 0.85)";
          ctx.strokeText(key, labelX, labelY);
          ctx.fillStyle = "#fef3c7";
          ctx.fillText(key, labelX, labelY);
        }
      }
    }
    ctx.restore();
  }

  // 9. Destaque do hexágono selecionado
  if (overlay.selection?.type === "hex" && overlay.selection.hexKey) {
    const coord = parseHexKey(overlay.selection.hexKey);
    if (coord) {
      const center = hexToWorld(coord.col, coord.row, map.colParity);
      ctx.save();
      traceHexPath(ctx, center, HEX_RADIUS - 1);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10. Pré-visualização interativa do pincel / ferramenta ativa
  if (
    overlay.hoveredHex &&
    !overlay.hoveredZoneBadgeId &&
    (overlay.activeTool === "brush" ||
      overlay.activeTool === "fog" ||
      overlay.activeTool === "zone" ||
      overlay.activeTool === "bucket" ||
      overlay.activeTool === "landmark" ||
      overlay.activeTool === "token" ||
      overlay.activeTool === "road")
  ) {
    const size =
      overlay.activeTool === "brush" ||
      overlay.activeTool === "fog" ||
      overlay.activeTool === "zone"
        ? overlay.brushSize
        : 1;
    const previewHexes = getHexesInBrush(
      overlay.hoveredHex.col,
      overlay.hoveredHex.row,
      size,
      map.cols,
      map.rows,
      map.colParity,
    );

    const activeZone = overlay.activeZoneId
      ? map.zones.find((z) => z.id === overlay.activeZoneId)
      : null;

    ctx.save();
    for (const h of previewHexes) {
      const center = hexToWorld(h.col, h.row, map.colParity);
      traceHexPath(ctx, center, HEX_RADIUS - 1);
      if (overlay.activeTool === "fog") {
        ctx.fillStyle = overlay.fogPaintCovered
          ? "rgba(15, 23, 42, 0.35)"
          : "rgba(250, 204, 21, 0.2)";
        ctx.fill();
        ctx.strokeStyle = overlay.fogPaintCovered ? "#94a3b8" : "#facc15";
      } else if (overlay.activeTool === "zone") {
        if (overlay.zoneMode === "erase") {
          ctx.fillStyle = "rgba(239, 68, 68, 0.2)";
          ctx.fill();
          ctx.strokeStyle = "#f87171";
        } else {
          const borderCol = activeZone?.borderColor ?? "#f59e0b";
          const fillCol = activeZone?.fillColor ?? "#f59e0b";
          ctx.fillStyle = hexToRgba(fillCol, 0.28);
          ctx.fill();
          ctx.strokeStyle = borderCol;
        }
      } else {
        ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
        ctx.fill();
        ctx.strokeStyle = "#fbbf24";
      }
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pré-visualização de estrada
  if (
    overlay.activeTool === "road" &&
    overlay.roadAnchorHex &&
    overlay.hoveredHex
  ) {
    const p1 = hexToWorld(
      overlay.roadAnchorHex.col,
      overlay.roadAnchorHex.row,
      map.colParity,
    );
    const p2 = hexToWorld(
      overlay.hoveredHex.col,
      overlay.hoveredHex.row,
      map.colParity,
    );
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Pré-visualização da aresta do rio
  if (overlay.activeTool === "river" && overlay.hoveredEdge) {
    const [p1, p2] = overlay.hoveredEdge.endpoints;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  // 11. CAMADA MAIS ALTA: Badges com o nome de cada Zona (sempre acima de Fog, marcadores e terrenos)
  if (map.showZones && map.zones.length > 0) {
    ctx.save();
    ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
    ctx.textBaseline = "middle";

    for (const zone of map.zones) {
      const allKeys = zone.hexKeys ?? [];
      if (allKeys.length === 0 || !zone.name.trim()) continue;

      const visibleKeys = map.masterMode
        ? allKeys
        : allKeys.filter((k) => !isHexCellCoveredByFog(map, k));
      if (visibleKeys.length === 0) continue;

      const anchor = getZoneAnchorWorld(visibleKeys, map.colParity);
      if (!anchor) continue;

      const label = zone.name.trim();
      const textWidth = ctx.measureText(label).width;
      const dotRadius = 3.5;
      const padLeft = 10;
      const padRight = 9;
      const dotGap = 6;
      const pillW = padLeft + dotRadius * 2 + dotGap + textWidth + padRight;
      const pillH = 22;
      const pillX = anchor.x - pillW / 2;
      const pillY = anchor.y - pillH / 2;

      const isHovered = overlay.hoveredZoneBadgeId === zone.id;
      const isSelected =
        overlay.selection?.type === "zone" &&
        overlay.selection.zoneId === zone.id;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = isHovered ? 10 : 6;
      ctx.shadowOffsetY = 2;

      ctx.fillStyle = isHovered
        ? "rgba(38, 30, 22, 0.96)"
        : "rgba(20, 17, 14, 0.9)";
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 999);
      ctx.fill();

      ctx.shadowColor = "transparent";
      ctx.lineWidth = isHovered || isSelected ? 2.2 : 1.5;
      ctx.strokeStyle = isHovered ? "#fde047" : zone.borderColor;
      ctx.stroke();

      // Bolinha de cor da zona
      ctx.beginPath();
      ctx.arc(
        pillX + padLeft + dotRadius,
        pillY + pillH / 2,
        dotRadius,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = zone.borderColor;
      ctx.fill();

      // Texto do nome da zona
      ctx.fillStyle = isHovered ? "#ffffff" : "#fef3c7";
      ctx.textAlign = "left";
      ctx.fillText(
        label,
        pillX + padLeft + dotRadius * 2 + dotGap,
        pillY + pillH / 2 + 0.5,
      );
      ctx.restore();

      zoneBadgeHitBoxes.push({
        zoneId: zone.id,
        x: pillX,
        y: pillY,
        width: pillW,
        height: pillH,
      });
    }

    ctx.restore();
  }

  ctx.restore();
  return zoneBadgeHitBoxes;
}

export function exportHexcrawlMapToPngDataUrl(map: HexcrawlMap): string | null {
  if (typeof document === "undefined") return null;
  const bounds = getMapWorldBounds(map.cols, map.rows);
  const padding = 24;
  const scale = Math.min(
    2,
    Math.max(1, 2200 / Math.max(bounds.width, bounds.height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((bounds.width + padding * 2) * scale);
  canvas.height = Math.ceil((bounds.height + padding * 2) * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  renderHexcrawlCanvas(
    ctx,
    canvas.width,
    canvas.height,
    map,
    { x: padding * scale, y: padding * scale, scale },
    {
      activeTool: "select",
      brushSize: 1,
      hoveredHex: null,
      hoveredEdge: null,
      hoveredZoneBadgeId: null,
      selection: null,
      activeZoneId: null,
      zoneMode: "paint",
      draggingMarker: null,
      roadAnchorHex: null,
      fogPaintCovered: false,
    },
  );

  return canvas.toDataURL("image/png");
}
