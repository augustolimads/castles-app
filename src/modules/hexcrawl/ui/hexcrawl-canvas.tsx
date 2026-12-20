"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  areHexesAdjacent,
  canonicalHexPairKey,
  findClosestHexEdge,
  type HexCoord,
  hexKey,
  hexToWorld,
  isHexInBounds,
  worldToHex,
} from "../domain/hex-math";
import {
  getMarkerDefaultLabel,
  type HexcrawlMap,
  type HexcrawlTool,
  type HexLandmarkId,
  type HexMarker,
  type HexTerrainId,
  type HexTokenId,
  isHexCellCoveredByFog,
  type WorldPoint,
} from "../domain/types";
import {
  preloadAllHexcrawlAssets,
  subscribeHexcrawlAssets,
} from "../engine/asset-cache";
import {
  type CanvasCamera,
  getMarkerPositionsInHex,
  type HexcrawlSelection,
  renderHexcrawlCanvas,
  type ZoneBadgeHitBox,
} from "../engine/renderer";

interface HexcrawlCanvasProps {
  map: HexcrawlMap;
  camera: CanvasCamera;
  onCameraChange: (next: CanvasCamera) => void;
  activeTool: HexcrawlTool;
  selectedTerrain: HexTerrainId;
  selectedLandmark: HexLandmarkId;
  selectedToken: HexTokenId;
  brushSize: number;
  roadMode: "draw" | "erase";
  riverMode: "draw" | "erase";
  fogMode: "reveal" | "cover";
  activeZoneId: string | null;
  zoneMode: "paint" | "erase";
  selection: HexcrawlSelection | null;
  onSelect: (sel: HexcrawlSelection | null) => void;
  onOpenZoneModal: (zoneId: string) => void;
  onBeginStroke: () => void;
  onPaintTerrain: (col: number, row: number, recordHistory: boolean) => void;
  onFloodFill: (col: number, row: number) => void;
  onPaintZone: (col: number, row: number, recordHistory: boolean) => void;
  onPlaceMarker: (
    kind: "landmark" | "token",
    iconId: HexLandmarkId | HexTokenId,
    col: number,
    row: number,
    defaultName: string,
  ) => HexMarker | null;
  onMoveMarker: (markerId: string, col: number, row: number) => void;
  onSetRoad: (
    pairKey: string,
    mode: "add" | "remove" | "toggle",
    recordHistory: boolean,
  ) => void;
  onSetRiver: (
    edgeKey: string,
    mode: "add" | "remove" | "toggle",
    recordHistory: boolean,
  ) => void;
  onPaintFog: (
    col: number,
    row: number,
    covered: boolean,
    recordHistory: boolean,
  ) => void;
  onCanvasSizeChange?: (size: { width: number; height: number }) => void;
}

export function HexcrawlCanvas({
  map,
  camera,
  onCameraChange,
  activeTool,
  selectedLandmark,
  selectedToken,
  brushSize,
  roadMode,
  riverMode,
  fogMode,
  activeZoneId,
  zoneMode,
  selection,
  onSelect,
  onOpenZoneModal,
  onBeginStroke,
  onPaintTerrain,
  onFloodFill,
  onPaintZone,
  onPlaceMarker,
  onMoveMarker,
  onSetRoad,
  onSetRiver,
  onPaintFog,
  onCanvasSizeChange,
}: HexcrawlCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoneBadgeHitBoxesRef = useRef<ZoneBadgeHitBox[]>([]);

  const [size, setSize] = useState({ width: 800, height: 600 });
  const [assetTick, setAssetTick] = useState(0);
  const [hoveredHex, setHoveredHex] = useState<HexCoord | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<{
    edgeKey: string;
    endpoints: [WorldPoint, WorldPoint];
  } | null>(null);
  const [hoveredZoneBadgeId, setHoveredZoneBadgeId] = useState<string | null>(
    null,
  );
  const [spacePressed, setSpacePressed] = useState(false);

  const [draggingMarker, setDraggingMarker] = useState<{
    marker: HexMarker;
    targetCol: number;
    targetRow: number;
  } | null>(null);
  const [roadAnchorHex, setRoadAnchorHex] = useState<HexCoord | null>(null);

  const isPanningRef = useRef(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    camX: number;
    camY: number;
  } | null>(null);
  const isPaintingRef = useRef(false);
  const lastPaintedKeyRef = useRef<string | null>(null);
  const dragMarkerRef = useRef<{
    marker: HexMarker;
    startClientX: number;
    startClientY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    preloadAllHexcrawlAssets();
    return subscribeHexcrawlAssets(() => {
      setAssetTick((t) => t + 1);
    });
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const next = {
        width: Math.max(100, Math.floor(rect.width)),
        height: Math.max(100, Math.floor(rect.height)),
      };
      setSize(next);
      onCanvasSizeChange?.(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [onCanvasSizeChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === "Space") {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpacePressed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Render principal do canvas em High-DPI
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr =
      typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    void assetTick;

    zoneBadgeHitBoxesRef.current = renderHexcrawlCanvas(
      ctx,
      size.width,
      size.height,
      map,
      camera,
      {
        activeTool,
        brushSize,
        hoveredHex,
        hoveredEdge,
        hoveredZoneBadgeId,
        selection,
        activeZoneId,
        zoneMode,
        draggingMarker,
        roadAnchorHex,
        fogPaintCovered: fogMode === "cover",
      },
    );
  }, [
    size,
    assetTick,
    map,
    camera,
    activeTool,
    brushSize,
    hoveredHex,
    hoveredEdge,
    hoveredZoneBadgeId,
    selection,
    activeZoneId,
    zoneMode,
    draggingMarker,
    roadAnchorHex,
    fogMode,
  ]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): WorldPoint => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - camera.x) / camera.scale,
        y: (clientY - rect.top - camera.y) / camera.scale,
      };
    },
    [camera],
  );

  const hitTestZoneBadge = useCallback((world: WorldPoint): string | null => {
    const boxes = zoneBadgeHitBoxesRef.current;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (
        world.x >= b.x &&
        world.x <= b.x + b.width &&
        world.y >= b.y &&
        world.y <= b.y + b.height
      ) {
        return b.zoneId;
      }
    }
    return null;
  }, []);

  const hitTestMarker = useCallback(
    (world: WorldPoint): HexMarker | null => {
      const hex = worldToHex(world.x, world.y, map.colParity);
      const candidates = [
        hex,
        { col: hex.col - 1, row: hex.row },
        { col: hex.col + 1, row: hex.row },
        { col: hex.col, row: hex.row - 1 },
        { col: hex.col, row: hex.row + 1 },
      ];

      for (const coord of candidates) {
        const key = hexKey(coord.col, coord.row);
        if (!map.masterMode && isHexCellCoveredByFog(map, key)) continue;
        const list = map.markers.filter(
          (m) => m.col === coord.col && m.row === coord.row,
        );
        if (list.length === 0) continue;
        const center = hexToWorld(coord.col, coord.row, map.colParity);
        const positions = getMarkerPositionsInHex(center, list.length);
        for (let i = list.length - 1; i >= 0; i--) {
          const pos = positions[i];
          if (!pos) continue;
          const dist = Math.hypot(world.x - pos.x, world.y - pos.y);
          if (dist <= pos.size * 0.62) {
            return list[i];
          }
        }
      }
      return null;
    },
    [map],
  );

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextScale = Math.max(0.28, Math.min(2.8, camera.scale * factor));
    const ratio = nextScale / camera.scale;

    onCameraChange({
      scale: nextScale,
      x: mx - (mx - camera.x) * ratio,
      y: my - (my - camera.y) * ratio,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const world = screenToWorld(e.clientX, e.clientY);

    if (
      e.button === 1 ||
      e.button === 2 ||
      spacePressed ||
      activeTool === "pan"
    ) {
      isPanningRef.current = true;
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        camX: camera.x,
        camY: camera.y,
      };
      return;
    }

    if (e.button !== 0) return;

    // Clicar diretamente na badge do nome de qualquer zona (camada mais alta) abre o modal da zona
    const clickedZoneBadgeId = hitTestZoneBadge(world);
    if (clickedZoneBadgeId) {
      onOpenZoneModal(clickedZoneBadgeId);
      return;
    }

    const hex = worldToHex(world.x, world.y, map.colParity);
    const inBounds = isHexInBounds(hex.col, hex.row, map.cols, map.rows);

    if (activeTool === "select") {
      const marker = hitTestMarker(world);
      if (marker) {
        onSelect({ type: "marker", markerId: marker.id });
        dragMarkerRef.current = {
          marker,
          startClientX: e.clientX,
          startClientY: e.clientY,
          moved: false,
        };
        return;
      }

      if (inBounds) {
        onSelect({ type: "hex", hexKey: hexKey(hex.col, hex.row) });
      } else {
        onSelect(null);
      }
      return;
    }

    if (activeTool === "brush") {
      if (!inBounds) return;
      onBeginStroke();
      isPaintingRef.current = true;
      lastPaintedKeyRef.current = hexKey(hex.col, hex.row);
      onPaintTerrain(hex.col, hex.row, false);
      return;
    }

    if (activeTool === "zone") {
      if (!inBounds) return;
      onBeginStroke();
      isPaintingRef.current = true;
      lastPaintedKeyRef.current = hexKey(hex.col, hex.row);
      onPaintZone(hex.col, hex.row, false);
      return;
    }

    if (activeTool === "bucket") {
      if (!inBounds) return;
      onFloodFill(hex.col, hex.row);
      return;
    }

    if (activeTool === "landmark") {
      if (!inBounds) return;
      const created = onPlaceMarker(
        "landmark",
        selectedLandmark,
        hex.col,
        hex.row,
        getMarkerDefaultLabel("landmark", selectedLandmark),
      );
      if (created) {
        onSelect({ type: "marker", markerId: created.id });
      }
      return;
    }

    if (activeTool === "token") {
      if (!inBounds) return;
      const created = onPlaceMarker(
        "token",
        selectedToken,
        hex.col,
        hex.row,
        getMarkerDefaultLabel("token", selectedToken),
      );
      if (created) {
        onSelect({ type: "marker", markerId: created.id });
      }
      return;
    }

    if (activeTool === "road") {
      if (!inBounds) return;
      onBeginStroke();
      isPaintingRef.current = true;
      setRoadAnchorHex(hex);
      return;
    }

    if (activeTool === "river") {
      const closest = findClosestHexEdge(
        world.x,
        world.y,
        map.cols,
        map.rows,
        map.colParity,
      );
      if (!closest) return;
      onBeginStroke();
      isPaintingRef.current = true;
      lastPaintedKeyRef.current = closest.edgeKey;
      onSetRiver(
        closest.edgeKey,
        riverMode === "draw" ? "add" : "remove",
        false,
      );
      return;
    }

    if (activeTool === "fog") {
      if (!inBounds) return;
      onBeginStroke();
      isPaintingRef.current = true;
      lastPaintedKeyRef.current = hexKey(hex.col, hex.row);
      onPaintFog(hex.col, hex.row, fogMode === "cover", false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      onCameraChange({
        ...camera,
        x: panStartRef.current.camX + dx,
        y: panStartRef.current.camY + dy,
      });
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hex = worldToHex(world.x, world.y, map.colParity);
    const inBounds = isHexInBounds(hex.col, hex.row, map.cols, map.rows);
    setHoveredHex(inBounds ? hex : null);

    // Só destaca badge de zona quando não está no meio de um traço/arraste
    if (!isPaintingRef.current && !dragMarkerRef.current) {
      const hitBadge = hitTestZoneBadge(world);
      if (hitBadge !== hoveredZoneBadgeId) {
        setHoveredZoneBadgeId(hitBadge);
      }
    } else if (hoveredZoneBadgeId !== null) {
      setHoveredZoneBadgeId(null);
    }

    if (activeTool === "river") {
      const closest = findClosestHexEdge(
        world.x,
        world.y,
        map.cols,
        map.rows,
        map.colParity,
      );
      setHoveredEdge(closest);
    } else if (hoveredEdge !== null) {
      setHoveredEdge(null);
    }

    if (dragMarkerRef.current) {
      const movedDist = Math.hypot(
        e.clientX - dragMarkerRef.current.startClientX,
        e.clientY - dragMarkerRef.current.startClientY,
      );
      if (movedDist > 6) {
        dragMarkerRef.current.moved = true;
      }
      if (dragMarkerRef.current.moved && inBounds) {
        setDraggingMarker({
          marker: dragMarkerRef.current.marker,
          targetCol: hex.col,
          targetRow: hex.row,
        });
      }
      return;
    }

    if (!isPaintingRef.current) return;

    if (activeTool === "brush" && inBounds) {
      const key = hexKey(hex.col, hex.row);
      if (lastPaintedKeyRef.current !== key) {
        lastPaintedKeyRef.current = key;
        onPaintTerrain(hex.col, hex.row, false);
      }
    } else if (activeTool === "zone" && inBounds) {
      const key = hexKey(hex.col, hex.row);
      if (lastPaintedKeyRef.current !== key) {
        lastPaintedKeyRef.current = key;
        onPaintZone(hex.col, hex.row, false);
      }
    } else if (activeTool === "fog" && inBounds) {
      const key = hexKey(hex.col, hex.row);
      if (lastPaintedKeyRef.current !== key) {
        lastPaintedKeyRef.current = key;
        onPaintFog(hex.col, hex.row, fogMode === "cover", false);
      }
    } else if (activeTool === "road" && inBounds && roadAnchorHex) {
      if (
        (hex.col !== roadAnchorHex.col || hex.row !== roadAnchorHex.row) &&
        areHexesAdjacent(roadAnchorHex, hex, map.colParity)
      ) {
        const pairKey = canonicalHexPairKey(roadAnchorHex, hex);
        onSetRoad(pairKey, roadMode === "draw" ? "add" : "remove", false);
        setRoadAnchorHex(hex);
      }
    } else if (activeTool === "river") {
      const closest = findClosestHexEdge(
        world.x,
        world.y,
        map.cols,
        map.rows,
        map.colParity,
      );
      if (closest && lastPaintedKeyRef.current !== closest.edgeKey) {
        lastPaintedKeyRef.current = closest.edgeKey;
        onSetRiver(
          closest.edgeKey,
          riverMode === "draw" ? "add" : "remove",
          false,
        );
      }
    }
  };

  const handlePointerUp = () => {
    if (dragMarkerRef.current) {
      if (dragMarkerRef.current.moved && draggingMarker) {
        onMoveMarker(
          draggingMarker.marker.id,
          draggingMarker.targetCol,
          draggingMarker.targetRow,
        );
      }
      dragMarkerRef.current = null;
      setDraggingMarker(null);
    }

    isPanningRef.current = false;
    panStartRef.current = null;
    isPaintingRef.current = false;
    lastPaintedKeyRef.current = null;
    setRoadAnchorHex(null);
  };

  const cursorClass =
    spacePressed || activeTool === "pan"
      ? "cursor-grab active:cursor-grabbing"
      : hoveredZoneBadgeId
        ? "cursor-pointer"
        : activeTool === "select"
          ? "cursor-default"
          : "cursor-crosshair";

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[#181512] select-none"
    >
      <canvas
        ref={canvasRef}
        style={{ width: size.width, height: size.height }}
        className={`block touch-none ${cursorClass}`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          setHoveredHex(null);
          setHoveredEdge(null);
          setHoveredZoneBadgeId(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-amber-500/20 bg-background/85 px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm shadow-sm">
        <span className="font-mono text-amber-600 dark:text-amber-400">
          {hoveredHex
            ? `Hex ${hoveredHex.col},${hoveredHex.row}`
            : "Fora do grid"}
        </span>
        <span className="text-muted-foreground">•</span>
        <span className="text-muted-foreground">
          {map.cols}×{map.rows} ({map.hexScaleLabel})
        </span>
        <span className="hidden md:inline text-muted-foreground">
          • Botão direito / Espaço para mover
        </span>
      </div>
    </div>
  );
}
