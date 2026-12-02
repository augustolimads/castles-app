"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  buildCellPatch,
  computeAutoWallPatch,
  computeDiagonalWallPatch,
  computeDividerPatch,
  computeErasePrimaryPatch,
  computeFloodFillPatch,
  getEllipsePrimaryCells,
  getRectPrimaryCells,
} from "../domain/grid-ops";
import { DUNGEON_THEMES } from "../domain/themes";
import {
  type CellData,
  type CellPatch,
  cellKey,
  type DiagonalWallDir,
  type DiagonalWallKind,
  type DungeonMap,
  type GridCoord,
  type GridExpansionDelta,
  isCellEmpty,
  MAX_DUNGEON_AREA,
  MAX_DUNGEON_DIM,
  type RectSelection,
} from "../domain/types";
import { renderDungeonMap } from "../engine/renderer";
import type { EditorToolState } from "./dungeon-toolbar";

interface DungeonCanvasProps {
  map: DungeonMap;
  readOnly: boolean;
  viewMode: "gm" | "player";
  tool: EditorToolState;
  zoom: number;
  selection: RectSelection | null;
  flashKeys: Set<string>;
  onZoomChange: (nextZoom: number) => void;
  onSelectionChange: (sel: RectSelection | null) => void;
  onApplyPatch: (patch: CellPatch) => void;
  onExpandMap?: (
    delta: GridExpansionDelta,
  ) => { north: number; south: number; east: number; west: number } | null;
  onHoverCoordChange?: (coord: { col: number; row: number } | null) => void;
}

const BASE_CELL_SIZE = 32;
const QUICK_EXPAND_STEP = 4;

export function DungeonCanvas({
  map,
  readOnly,
  viewMode,
  tool,
  zoom,
  selection,
  flashKeys,
  onZoomChange,
  onSelectionChange,
  onApplyPatch,
  onExpandMap,
  onHoverCoordChange,
}: DungeonCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [isSpaceDown, setIsSpaceDown] = useState(false);
  const [hoverPrimary, setHoverPrimary] = useState<GridCoord | null>(null);
  const [hoverDivider, setHoverDivider] = useState<GridCoord | null>(null);
  const [hoverDiagonal, setHoverDiagonal] = useState<{
    coord: GridCoord;
    dir: DiagonalWallDir;
  } | null>(null);
  const [dragStart, setDragStart] = useState<GridCoord | null>(null);
  const [dragCurrent, setDragCurrent] = useState<GridCoord | null>(null);
  const [measureLine, setMeasureLine] = useState<{
    start: GridCoord;
    end: GridCoord;
  } | null>(null);

  // Input flutuante para ferramenta de Texto
  const [textPrompt, setTextPrompt] = useState<{
    coord: GridCoord;
    screenX: number;
    screenY: number;
    value: string;
  } | null>(null);

  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ mouseX: 0, mouseY: 0, panX: 0, panY: 0 });
  const isDrawingRef = useRef(false);
  const isRightButtonRef = useRef(false);
  const lastPaintedKeyRef = useRef<string | null>(null);
  const manualWallDragLockRef = useRef<"ortho" | "diagonal" | null>(null);

  const cellSize = Math.max(12, Math.round(BASE_CELL_SIZE * zoom));
  const isManualWallTool =
    !readOnly &&
    tool.category === "walls" &&
    (tool.wallMode === "manual-wall" || tool.wallMode === "manual-wall-thin");
  const isDividerTool =
    !readOnly && (tool.category === "doors" || isManualWallTool);

  // Atalho de teclado: Espaço para Pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setIsSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpaceDown(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const getMapPixelCoords = useCallback(
    (clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container) return null;
      const rect = container.getBoundingClientRect();
      const px = clientX - rect.left - pan.x;
      const py = clientY - rect.top - pan.y;
      return {
        px,
        py,
        localX: clientX - rect.left,
        localY: clientY - rect.top,
      };
    },
    [pan],
  );

  const hitTestPrimary = useCallback(
    (px: number, py: number): GridCoord | null => {
      const col = Math.floor(px / cellSize);
      const row = Math.floor(py / cellSize);
      if (col < 0 || col >= map.width || row < 0 || row >= map.height) {
        return null;
      }
      return { r: row * 2 + 1, c: col * 2 + 1 };
    },
    [cellSize, map.width, map.height],
  );

  const hitTestDivider = useCallback(
    (px: number, py: number): GridCoord | null => {
      const colFloat = px / cellSize;
      const rowFloat = py / cellSize;
      if (
        colFloat < -0.35 ||
        colFloat > map.width + 0.35 ||
        rowFloat < -0.35 ||
        rowFloat > map.height + 0.35
      ) {
        return null;
      }

      const nearestColLine = Math.round(colFloat);
      const nearestRowLine = Math.round(rowFloat);
      const distToVert = Math.abs(colFloat - nearestColLine);
      const distToHoriz = Math.abs(rowFloat - nearestRowLine);

      if (distToHoriz <= distToVert) {
        const cIdx = Math.max(0, Math.min(map.width - 1, Math.floor(colFloat)));
        const rLine = Math.max(0, Math.min(map.height, nearestRowLine));
        return { r: rLine * 2, c: cIdx * 2 + 1 };
      }

      const rIdx = Math.max(0, Math.min(map.height - 1, Math.floor(rowFloat)));
      const cLine = Math.max(0, Math.min(map.width, nearestColLine));
      return { r: rIdx * 2 + 1, c: cLine * 2 };
    },
    [cellSize, map.width, map.height],
  );

  const hitTestDiagonal = useCallback(
    (
      px: number,
      py: number,
      interiorMargin = 0,
    ): { coord: GridCoord; dir: DiagonalWallDir } | null => {
      const colFloat = px / cellSize;
      const rowFloat = py / cellSize;
      const col = Math.floor(colFloat);
      const row = Math.floor(rowFloat);
      if (col < 0 || col >= map.width || row < 0 || row >= map.height) {
        return null;
      }

      const fx = colFloat - col;
      const fy = rowFloat - row;
      const minOrthoDist = Math.min(fx, 1 - fx, fy, 1 - fy);
      if (minOrthoDist < interiorMargin) {
        return null;
      }

      const distTlBr = Math.abs(fx - fy);
      const distBlTr = Math.abs(fx + fy - 1);
      const dir: DiagonalWallDir = distTlBr <= distBlTr ? "tl-br" : "bl-tr";

      return {
        coord: { r: row * 2 + 1, c: col * 2 + 1 },
        dir,
      };
    },
    [cellSize, map.width, map.height],
  );

  const applySingleCellAction = useCallback(
    (
      primary: GridCoord | null,
      divider: GridCoord | null,
      diagonal: { coord: GridCoord; dir: DiagonalWallDir } | null,
      eraseMode: boolean,
    ) => {
      if (readOnly) return;
      const theme = DUNGEON_THEMES[map.theme] ?? DUNGEON_THEMES.crosshatch;

      if (isManualWallTool && diagonal) {
        const k = `diag:${cellKey(diagonal.coord.r, diagonal.coord.c)}:${diagonal.dir}`;
        if (lastPaintedKeyRef.current === k) return;
        lastPaintedKeyRef.current = k;

        if (eraseMode) {
          const patch = computeDiagonalWallPatch(
            map,
            diagonal.coord,
            diagonal.dir,
            null,
          );
          if (patch) onApplyPatch(patch);
          return;
        }

        const diagKind: DiagonalWallKind =
          tool.wallMode === "manual-wall-thin" ? "wall-thin" : "wall";
        const patch = computeDiagonalWallPatch(
          map,
          diagonal.coord,
          diagonal.dir,
          diagKind,
          tool.gmOnlyNew,
        );
        if (patch) onApplyPatch(patch);
        return;
      }

      if (isDividerTool && divider) {
        const k = cellKey(divider.r, divider.c);
        if (lastPaintedKeyRef.current === k) return;
        lastPaintedKeyRef.current = k;

        if (eraseMode) {
          const patch = computeDividerPatch(map, [divider], null);
          if (patch) onApplyPatch(patch);
          return;
        }

        const dividerKind =
          tool.category === "doors"
            ? tool.doorKind
            : tool.wallMode === "manual-wall-thin"
              ? "wall-thin"
              : "wall";
        const patch = computeDividerPatch(
          map,
          [divider],
          dividerKind,
          tool.gmOnlyNew,
        );
        if (patch) onApplyPatch(patch);
        return;
      }

      if (isDividerTool) return;

      if (!primary) return;
      const k = cellKey(primary.r, primary.c);
      if (lastPaintedKeyRef.current === k) return;
      lastPaintedKeyRef.current = k;

      // Borracha ou clique direito
      if (
        eraseMode ||
        (tool.category === "walls" && tool.wallMode === "eraser")
      ) {
        if (tool.category === "tokens") {
          const existing = map.cells[k];
          if (!existing?.token) return;
          const next: CellData = { ...existing };
          delete next.token;
          const patch = buildCellPatch(map.cells, {
            [k]: isCellEmpty(next) ? null : next,
          });
          if (patch) onApplyPatch(patch);
          return;
        }
        if (tool.category === "structures") {
          const existing = map.cells[k];
          if (!existing?.structure) return;
          const next: CellData = { ...existing };
          delete next.structure;
          const patch = buildCellPatch(map.cells, {
            [k]: isCellEmpty(next) ? null : next,
          });
          if (patch) onApplyPatch(patch);
          return;
        }
        if (tool.category === "text") {
          const existing = map.cells[k];
          if (!existing?.text) return;
          const next: CellData = { ...existing };
          delete next.text;
          const patch = buildCellPatch(map.cells, {
            [k]: isCellEmpty(next) ? null : next,
          });
          if (patch) onApplyPatch(patch);
          return;
        }
        if (tool.category === "gm") {
          const existing = map.cells[k];
          if (!existing?.fog && !existing?.gmOnly) return;
          const next: CellData = { ...existing };
          delete next.fog;
          delete next.gmOnly;
          const patch = buildCellPatch(map.cells, {
            [k]: isCellEmpty(next) ? null : next,
          });
          if (patch) onApplyPatch(patch);
          return;
        }

        const patch = computeErasePrimaryPatch(map, [primary]);
        if (patch) onApplyPatch(patch);
        return;
      }

      if (tool.category === "walls" && tool.wallMode === "auto-brush") {
        const patch = computeAutoWallPatch(
          map,
          [primary],
          theme.defaultFloor,
          "solid",
        );
        if (patch) onApplyPatch(patch);
        return;
      }

      if (tool.category === "terrain") {
        if (tool.terrainMode === "bucket") {
          const patch = computeFloodFillPatch(
            map,
            primary,
            tool.floorColor,
            tool.floorPattern,
          );
          if (patch) onApplyPatch(patch);
        } else {
          const existing = map.cells[k];
          const patch = buildCellPatch(map.cells, {
            [k]: {
              ...(existing ?? {}),
              floor: tool.floorColor,
              floorPattern: tool.floorPattern,
            },
          });
          if (patch) onApplyPatch(patch);
        }
        return;
      }

      if (tool.category === "structures") {
        const existing = map.cells[k];
        const patch = buildCellPatch(map.cells, {
          [k]: {
            ...(existing ?? {}),
            structure: {
              kind: tool.structureKind,
              rotation: tool.rotation,
            },
            ...(tool.gmOnlyNew ? { gmOnly: true } : {}),
          },
        });
        if (patch) onApplyPatch(patch);
        return;
      }

      if (tool.category === "tokens") {
        const existing = map.cells[k];
        const patch = buildCellPatch(map.cells, {
          [k]: {
            ...(existing ?? {}),
            token: {
              iconId: tool.tokenId,
              color: tool.inkColor,
              rotation: tool.rotation,
            },
            ...(tool.gmOnlyNew ? { gmOnly: true } : {}),
          },
        });
        if (patch) onApplyPatch(patch);
        return;
      }

      if (tool.category === "gm") {
        const existing = map.cells[k];
        const next: CellData = { ...(existing ?? {}) };
        if (tool.gmToolMode === "fog-add") {
          next.fog = true;
        } else if (tool.gmToolMode === "fog-remove") {
          delete next.fog;
        } else {
          if (next.gmOnly) delete next.gmOnly;
          else next.gmOnly = true;
        }
        const patch = buildCellPatch(map.cells, {
          [k]: isCellEmpty(next) ? null : next,
        });
        if (patch) onApplyPatch(patch);
      }
    },
    [isDividerTool, isManualWallTool, map, onApplyPatch, readOnly, tool],
  );

  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (textPrompt) return;

    const coords = getMapPixelCoords(e.clientX, e.clientY);
    if (!coords) return;

    // Pan com botão do meio, Espaço+clique, ou clique esquerdo no modo somente leitura (exceto Medir)
    if (
      e.button === 1 ||
      isSpaceDown ||
      (readOnly && tool.category !== "measure")
    ) {
      isPanningRef.current = true;
      panOriginRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    const primary = hitTestPrimary(coords.px, coords.py);
    const divider = hitTestDivider(coords.px, coords.py);
    const isRight = e.button === 2;
    isRightButtonRef.current = isRight;

    // Régua tática (funciona tanto para autor quanto para jogadores!)
    if (tool.category === "measure") {
      if (primary) {
        setMeasureLine({ start: primary, end: primary });
        isDrawingRef.current = true;
      }
      return;
    }

    if (readOnly) return;

    // Ferramenta de Texto: abre input inline
    if (tool.category === "text" && !isRight && primary) {
      const existingText =
        map.cells[cellKey(primary.r, primary.c)]?.text?.value ?? "";
      setTextPrompt({
        coord: primary,
        screenX: coords.localX,
        screenY: coords.localY,
        value: existingText,
      });
      return;
    }

    // Formas de arraste (Sala Retangular, Sala Elíptica, Seleção)
    if (
      !isRight &&
      primary &&
      (tool.category === "select" ||
        (tool.category === "walls" &&
          (tool.wallMode === "auto-rect" || tool.wallMode === "auto-ellipse")))
    ) {
      setDragStart(primary);
      setDragCurrent(primary);
      isDrawingRef.current = true;
      return;
    }

    isDrawingRef.current = true;
    lastPaintedKeyRef.current = null;
    if (isManualWallTool) {
      const diag = hitTestDiagonal(
        coords.px,
        coords.py,
        tool.wallDiagonalOnly ? 0 : 0.22,
      );
      if (diag) {
        manualWallDragLockRef.current = "diagonal";
        applySingleCellAction(primary, null, diag, isRight);
      } else if (!tool.wallDiagonalOnly) {
        manualWallDragLockRef.current = "ortho";
        applySingleCellAction(primary, divider, null, isRight);
      } else {
        manualWallDragLockRef.current = "diagonal";
      }
      return;
    }

    manualWallDragLockRef.current = null;
    applySingleCellAction(primary, divider, null, isRight);
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanningRef.current) {
      const dx = e.clientX - panOriginRef.current.mouseX;
      const dy = e.clientY - panOriginRef.current.mouseY;
      setPan({
        x: panOriginRef.current.panX + dx,
        y: panOriginRef.current.panY + dy,
      });
      return;
    }

    const coords = getMapPixelCoords(e.clientX, e.clientY);
    if (!coords) return;

    const primary = hitTestPrimary(coords.px, coords.py);
    const divider = hitTestDivider(coords.px, coords.py);

    let activeDiagonal: { coord: GridCoord; dir: DiagonalWallDir } | null =
      null;
    let activeDivider: GridCoord | null = divider;

    if (isManualWallTool) {
      const dragLock = isDrawingRef.current
        ? manualWallDragLockRef.current
        : null;
      if (dragLock === "diagonal" || tool.wallDiagonalOnly) {
        activeDiagonal = hitTestDiagonal(
          coords.px,
          coords.py,
          dragLock === "diagonal" ? 0.18 : 0,
        );
        activeDivider = null;
      } else if (dragLock === "ortho") {
        activeDiagonal = null;
        activeDivider = divider;
      } else {
        const diag = hitTestDiagonal(coords.px, coords.py, 0.22);
        if (diag) {
          activeDiagonal = diag;
          activeDivider = null;
        }
      }
      setHoverDiagonal(activeDiagonal);
      setHoverDivider(activeDivider);
      setHoverPrimary(null);
    } else if (isDividerTool) {
      setHoverDiagonal(null);
      setHoverDivider(divider);
      setHoverPrimary(null);
    } else {
      setHoverDiagonal(null);
      setHoverPrimary(primary);
      setHoverDivider(null);
    }

    if (onHoverCoordChange) {
      onHoverCoordChange(
        primary
          ? { col: (primary.c - 1) / 2 + 1, row: (primary.r - 1) / 2 + 1 }
          : null,
      );
    }

    if (!isDrawingRef.current) return;

    if (tool.category === "measure" && primary && measureLine) {
      setMeasureLine({ start: measureLine.start, end: primary });
      return;
    }

    if (dragStart && primary) {
      setDragCurrent(primary);
      return;
    }

    // Arraste contínuo para pincel, borracha, névoa, paredes manuais
    if (
      tool.category === "walls" ||
      tool.category === "doors" ||
      (tool.category === "terrain" && tool.terrainMode === "brush") ||
      tool.category === "gm"
    ) {
      applySingleCellAction(
        primary,
        activeDivider,
        activeDiagonal,
        isRightButtonRef.current,
      );
    }
  };

  const handlePointerUp = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPaintedKeyRef.current = null;
    manualWallDragLockRef.current = null;

    if (tool.category === "measure") {
      return;
    }

    if (dragStart && dragCurrent) {
      const theme = DUNGEON_THEMES[map.theme] ?? DUNGEON_THEMES.crosshatch;
      if (tool.category === "select") {
        onSelectionChange({
          minRow: Math.min((dragStart.r - 1) / 2, (dragCurrent.r - 1) / 2),
          maxRow: Math.max((dragStart.r - 1) / 2, (dragCurrent.r - 1) / 2),
          minCol: Math.min((dragStart.c - 1) / 2, (dragCurrent.c - 1) / 2),
          maxCol: Math.max((dragStart.c - 1) / 2, (dragCurrent.c - 1) / 2),
        });
      } else if (tool.category === "walls" && tool.wallMode === "auto-rect") {
        const rectCells = getRectPrimaryCells(dragStart, dragCurrent);
        const patch = computeAutoWallPatch(map, rectCells, theme.defaultFloor);
        if (patch) onApplyPatch(patch);
      } else if (
        tool.category === "walls" &&
        tool.wallMode === "auto-ellipse"
      ) {
        const ellipseCells = getEllipsePrimaryCells(dragStart, dragCurrent);
        const patch = computeAutoWallPatch(
          map,
          ellipseCells,
          theme.defaultFloor,
        );
        if (patch) onApplyPatch(patch);
      }

      setDragStart(null);
      setDragCurrent(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    const nextZoom = Math.max(
      0.4,
      Math.min(2.5, Number((zoom + delta).toFixed(2))),
    );
    onZoomChange(nextZoom);
  };

  const commitTextPrompt = () => {
    if (!textPrompt) return;
    const k = cellKey(textPrompt.coord.r, textPrompt.coord.c);
    const existing = map.cells[k];
    const trimmed = textPrompt.value.trim();

    const next: CellData = { ...(existing ?? {}) };
    if (trimmed) {
      next.text = {
        value: trimmed,
        color: tool.inkColor,
        rotation: tool.rotation,
        size: tool.textSize,
      };
      if (tool.gmOnlyNew) next.gmOnly = true;
    } else {
      delete next.text;
    }

    const patch = buildCellPatch(map.cells, {
      [k]: isCellEmpty(next) ? null : next,
    });
    if (patch) onApplyPatch(patch);
    setTextPrompt(null);
  };

  // Renderização principal no Canvas (DPI-aware)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rawDpr =
      typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const widthPx = map.width * cellSize;
    const heightPx = map.height * cellSize;
    const maxCanvasPx = 8192;
    const effectiveDpr = Math.min(
      rawDpr,
      2,
      maxCanvasPx / Math.max(1, widthPx, heightPx),
    );

    canvas.width = Math.max(1, Math.round(widthPx * effectiveDpr));
    canvas.height = Math.max(1, Math.round(heightPx * effectiveDpr));
    canvas.style.width = `${widthPx}px`;
    canvas.style.height = `${heightPx}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(effectiveDpr, 0, 0, effectiveDpr, 0, 0);

    let previewPrimaryCells: GridCoord[] | undefined;
    if (dragStart && dragCurrent) {
      if (tool.category === "walls" && tool.wallMode === "auto-rect") {
        previewPrimaryCells = getRectPrimaryCells(dragStart, dragCurrent);
      } else if (
        tool.category === "walls" &&
        tool.wallMode === "auto-ellipse"
      ) {
        previewPrimaryCells = getEllipsePrimaryCells(dragStart, dragCurrent);
      } else if (tool.category === "select") {
        previewPrimaryCells = getRectPrimaryCells(dragStart, dragCurrent);
      }
    }

    const previewDiagonal =
      isManualWallTool && hoverDiagonal
        ? {
            coord: hoverDiagonal.coord,
            dir: hoverDiagonal.dir,
            kind:
              tool.wallMode === "manual-wall-thin"
                ? ("wall-thin" as const)
                : ("wall" as const),
          }
        : null;

    const previewDivider =
      !previewDiagonal && isDividerTool && hoverDivider
        ? {
            coord: hoverDivider,
            kind:
              tool.category === "doors"
                ? tool.doorKind
                : tool.wallMode === "manual-wall-thin"
                  ? ("wall-thin" as const)
                  : ("wall" as const),
          }
        : null;

    renderDungeonMap(ctx, map, {
      cellSize,
      viewMode,
      hoverPrimary:
        readOnly && tool.category !== "measure" ? null : hoverPrimary,
      hoverDivider: readOnly ? null : hoverDivider,
      previewPrimaryCells,
      previewDivider,
      previewDiagonal,
      selection,
      measureLine,
      flashKeys,
    });
  }, [
    map,
    cellSize,
    viewMode,
    hoverPrimary,
    hoverDivider,
    hoverDiagonal,
    dragStart,
    dragCurrent,
    isDividerTool,
    isManualWallTool,
    readOnly,
    tool,
    selection,
    measureLine,
    flashKeys,
  ]);

  const canExpandVertical =
    map.height < MAX_DUNGEON_DIM &&
    map.width * (map.height + 1) <= MAX_DUNGEON_AREA;
  const canExpandHorizontal =
    map.width < MAX_DUNGEON_DIM &&
    (map.width + 1) * map.height <= MAX_DUNGEON_AREA;

  const handleQuickExpand = (delta: GridExpansionDelta) => {
    if (!onExpandMap) return;
    const applied = onExpandMap(delta);
    if (!applied) return;
    if (applied.north !== 0 || applied.west !== 0) {
      setPan((prev) => ({
        x:
          applied.west > 0
            ? Math.max(40, prev.x - applied.west * cellSize)
            : prev.x - applied.west * cellSize,
        y:
          applied.north > 0
            ? Math.max(40, prev.y - applied.north * cellSize)
            : prev.y - applied.north * cellSize,
      }));
    }
  };

  const stopCanvasPointer = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const edgeExpandBtnClass =
    "absolute z-20 inline-flex items-center gap-1 rounded-md border bg-card/95 px-2 py-1 text-[11px] font-medium text-foreground shadow-sm backdrop-blur transition hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 cursor-pointer whitespace-nowrap";

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={`Canvas do mapa ${map.name}`}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={() => {
        setHoverPrimary(null);
        setHoverDivider(null);
        setHoverDiagonal(null);
        handlePointerUp();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={handleWheel}
      className="relative flex-1 overflow-hidden bg-muted/60 select-none"
      style={{
        cursor:
          isSpaceDown ||
          isPanningRef.current ||
          (readOnly && tool.category !== "measure")
            ? "grab"
            : "crosshair",
      }}
    >
      <div
        className="absolute shadow-xl ring-1 ring-border"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        }}
      >
        <canvas ref={canvasRef} className="block" />

        {!readOnly && onExpandMap && (
          <>
            <button
              type="button"
              disabled={!canExpandVertical}
              onMouseDown={stopCanvasPointer}
              onMouseMove={stopCanvasPointer}
              onMouseUp={stopCanvasPointer}
              onClick={() => handleQuickExpand({ north: QUICK_EXPAND_STEP })}
              title={
                canExpandVertical
                  ? `Expandir +${QUICK_EXPAND_STEP} quadrados (${QUICK_EXPAND_STEP * map.gridSizeFt}ft) para o Norte`
                  : "Limite máximo do grid atingido"
              }
              aria-label="Expandir grid para o Norte"
              className={`${edgeExpandBtnClass} -top-2 left-1/2 -translate-x-1/2 -translate-y-full`}
            >
              <Plus className="h-3 w-3" />
              Norte
            </button>

            <button
              type="button"
              disabled={!canExpandVertical}
              onMouseDown={stopCanvasPointer}
              onMouseMove={stopCanvasPointer}
              onMouseUp={stopCanvasPointer}
              onClick={() => handleQuickExpand({ south: QUICK_EXPAND_STEP })}
              title={
                canExpandVertical
                  ? `Expandir +${QUICK_EXPAND_STEP} quadrados (${QUICK_EXPAND_STEP * map.gridSizeFt}ft) para o Sul`
                  : "Limite máximo do grid atingido"
              }
              aria-label="Expandir grid para o Sul"
              className={`${edgeExpandBtnClass} -bottom-2 left-1/2 -translate-x-1/2 translate-y-full`}
            >
              <Plus className="h-3 w-3" />
              Sul
            </button>

            <button
              type="button"
              disabled={!canExpandHorizontal}
              onMouseDown={stopCanvasPointer}
              onMouseMove={stopCanvasPointer}
              onMouseUp={stopCanvasPointer}
              onClick={() => handleQuickExpand({ west: QUICK_EXPAND_STEP })}
              title={
                canExpandHorizontal
                  ? `Expandir +${QUICK_EXPAND_STEP} quadrados (${QUICK_EXPAND_STEP * map.gridSizeFt}ft) para o Oeste`
                  : "Limite máximo do grid atingido"
              }
              aria-label="Expandir grid para o Oeste"
              className={`${edgeExpandBtnClass} top-1/2 -left-2 -translate-x-full -translate-y-1/2`}
            >
              <Plus className="h-3 w-3" />
              Oeste
            </button>

            <button
              type="button"
              disabled={!canExpandHorizontal}
              onMouseDown={stopCanvasPointer}
              onMouseMove={stopCanvasPointer}
              onMouseUp={stopCanvasPointer}
              onClick={() => handleQuickExpand({ east: QUICK_EXPAND_STEP })}
              title={
                canExpandHorizontal
                  ? `Expandir +${QUICK_EXPAND_STEP} quadrados (${QUICK_EXPAND_STEP * map.gridSizeFt}ft) para o Leste`
                  : "Limite máximo do grid atingido"
              }
              aria-label="Expandir grid para o Leste"
              className={`${edgeExpandBtnClass} top-1/2 -right-2 translate-x-full -translate-y-1/2`}
            >
              <Plus className="h-3 w-3" />
              Leste
            </button>
          </>
        )}
      </div>

      {/* Input inline para ferramenta de Texto */}
      {textPrompt && (
        <div
          className="absolute z-30 rounded-md border bg-popover p-2 shadow-lg flex items-center gap-1.5"
          style={{
            left: Math.max(12, textPrompt.screenX - 80),
            top: Math.max(12, textPrompt.screenY - 24),
          }}
        >
          <Input
            autoFocus
            value={textPrompt.value}
            onChange={(e) =>
              setTextPrompt({ ...textPrompt, value: e.target.value })
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitTextPrompt();
              } else if (e.key === "Escape") {
                setTextPrompt(null);
              }
            }}
            onBlur={commitTextPrompt}
            placeholder="Ex: 1, Entrada, Armadilha..."
            className="h-8 w-44 text-xs"
          />
        </div>
      )}
    </div>
  );
}
