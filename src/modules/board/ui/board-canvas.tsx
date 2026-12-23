"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  BookMarked,
  BookSearch,
  Check,
  Circle,
  CloudUpload,
  Copy,
  Download,
  Eraser,
  Eye,
  FileSpreadsheet,
  Frame,
  Grid2x2,
  Hand,
  HelpCircle,
  Link2,
  Loader2,
  Maximize2,
  Minus,
  MousePointer2,
  Pen,
  Plus,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import {
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { syncBoardsToFirebase, useBoardStore } from "../data/board-store";
import {
  buildSmoothStrokePath,
  computeConnectorGeometry,
  isItemInsideFrame,
  isPointNearStroke,
  simplifyStrokePoints,
} from "../domain/geometry";
import {
  BOARD_COLOR_PRESETS,
  type BoardConnector,
  type BoardItem,
  type BoardSnapshot,
  type BoardStroke,
  type BoardTool,
  type BoardViewport,
  generateBoardId,
  getColorPreset,
  normalizeBoardStrokes,
  PEN_COLORS,
  PEN_WIDTHS,
} from "../domain/types";
import {
  EntityPickerModal,
  type SelectedBoardEntityPayload,
} from "./entity-picker-modal";
import { EntityQuickViewModal } from "./entity-quick-view-modal";

interface BoardCanvasProps {
  boardId: string;
}

type ResizeCorner = "nw" | "ne" | "sw" | "se";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const GRID_STEP = 20;
const MAX_HISTORY = 40;

const TOOL_BUTTONS: Array<{
  id: BoardTool;
  label: string;
  shortcut: string;
  icon: typeof MousePointer2;
}> = [
  { id: "select", label: "Selecionar", shortcut: "V", icon: MousePointer2 },
  { id: "pan", label: "Mover tela", shortcut: "H", icon: Hand },
  { id: "pen", label: "Desenhar", shortcut: "P", icon: Pen },
  { id: "eraser", label: "Borracha", shortcut: "E", icon: Eraser },
  { id: "sticky", label: "Post-it", shortcut: "N", icon: StickyNote },
  { id: "text", label: "Texto", shortcut: "T", icon: Type },
  { id: "rect", label: "Retângulo", shortcut: "R", icon: Square },
  { id: "circle", label: "Círculo", shortcut: "O", icon: Circle },
  { id: "frame", label: "Moldura / Grupo", shortcut: "F", icon: Frame },
  {
    id: "connector",
    label: "Conectar (Seta)",
    shortcut: "C",
    icon: ArrowUpRight,
  },
];

export function BoardCanvas({ boardId }: BoardCanvasProps) {
  const board = useBoardStore((s) => s.boards[boardId]);
  const updateBoardMeta = useBoardStore((s) => s.updateBoardMeta);
  const saveBoardContent = useBoardStore((s) => s.saveBoardContent);

  const stageRef = useRef<HTMLDivElement>(null);

  const [items, setItems] = useState<BoardItem[]>([]);
  const [connectors, setConnectors] = useState<BoardConnector[]>([]);
  const [strokes, setStrokes] = useState<BoardStroke[]>([]);
  const [viewport, setViewport] = useState<BoardViewport>({
    x: 0,
    y: 0,
    zoom: 1,
  });
  const [titleDraft, setTitleDraft] = useState("");
  const [loadedBoardId, setLoadedBoardId] = useState<string | null>(null);
  const [hasUnsynced, setHasUnsynced] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);

  const latestContentRef = useRef<{
    items: BoardItem[];
    connectors: BoardConnector[];
    strokes: BoardStroke[];
    viewport: BoardViewport;
    title: string;
  }>({
    items: [],
    connectors: [],
    strokes: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    title: "",
  });
  const dirtyRef = useRef(false);
  const skipFirstContentEffectRef = useRef(true);

  // Histórico Undo/Redo
  const [past, setPast] = useState<BoardSnapshot[]>([]);
  const [future, setFuture] = useState<BoardSnapshot[]>([]);

  // Ferramentas e estado de interação
  const [tool, setTool] = useState<BoardTool>("select");
  const [spacePressed, setSpacePressed] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0]);
  const [penWidth, setPenWidth] = useState<number>(4);
  const [defaultColor, setDefaultColor] = useState<string>("amber");

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(
    null,
  );
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [pointerWorld, setPointerWorld] = useState<[number, number] | null>(
    null,
  );
  const [activeStroke, setActiveStroke] = useState<BoardStroke | null>(null);

  // Modais
  const [entityPickerOpen, setEntityPickerOpen] = useState(false);
  const [quickViewItem, setQuickViewItem] = useState<BoardItem | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  // Refs de interação para 60fps sem closures antigas
  const panStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const dragItemRef = useRef<{
    itemId: string;
    startWorldX: number;
    startWorldY: number;
    initialPositions: Map<string, { x: number; y: number }>;
    didMove: boolean;
    beforeSnapshot: BoardSnapshot;
  } | null>(null);

  const resizeRef = useRef<{
    itemId: string;
    corner: ResizeCorner;
    startWorldX: number;
    startWorldY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    beforeSnapshot: BoardSnapshot;
  } | null>(null);

  const erasingRef = useRef<{
    active: boolean;
    didErase: boolean;
    beforeSnapshot: BoardSnapshot;
  } | null>(null);

  // Carregar estado inicial do board quando disponível
  useEffect(() => {
    if (!board || loadedBoardId === board.id) return;
    const normalizedStrokes = normalizeBoardStrokes(board.strokes);
    setItems(board.items ?? []);
    setConnectors(board.connectors ?? []);
    setStrokes(normalizedStrokes);
    setViewport(board.viewport ?? { x: 0, y: 0, zoom: 1 });
    setTitleDraft(board.title);
    setPast([]);
    setFuture([]);
    skipFirstContentEffectRef.current = true;
    dirtyRef.current = false;
    setHasUnsynced(false);
    setLoadedBoardId(board.id);
  }, [board, loadedBoardId]);

  // Mantém snapshot mais recente em ref para flush síncrono ao sair da página
  useEffect(() => {
    latestContentRef.current = {
      items,
      connectors,
      strokes,
      viewport,
      title: titleDraft,
    };
  }, [items, connectors, strokes, viewport, titleDraft]);

  // Salva alterações de conteúdo APENAS localmente (offline-first, 0 escritas no Firebase)
  useEffect(() => {
    if (!loadedBoardId || loadedBoardId !== boardId) return;
    if (skipFirstContentEffectRef.current) {
      skipFirstContentEffectRef.current = false;
      return;
    }
    dirtyRef.current = true;
    setHasUnsynced(true);
    const timer = window.setTimeout(() => {
      saveBoardContent(boardId, {
        items,
        connectors,
        strokes,
        viewport: latestContentRef.current.viewport,
        markDirty: true,
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [boardId, loadedBoardId, items, connectors, strokes, saveBoardContent]);

  // Salva viewport (pan/zoom) apenas localmente sem marcar alteração pendente de nuvem
  useEffect(() => {
    if (!loadedBoardId || loadedBoardId !== boardId) return;
    const timer = window.setTimeout(() => {
      saveBoardContent(boardId, {
        items: latestContentRef.current.items,
        connectors: latestContentRef.current.connectors,
        strokes: latestContentRef.current.strokes,
        viewport,
        markDirty: false,
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [boardId, loadedBoardId, viewport, saveBoardContent]);

  const flushAndSyncToFirebase = useCallback(
    async (showToast = false) => {
      if (!loadedBoardId || loadedBoardId !== boardId) return;
      const latest = latestContentRef.current;
      saveBoardContent(boardId, {
        items: latest.items,
        connectors: latest.connectors,
        strokes: latest.strokes,
        viewport: latest.viewport,
        markDirty: dirtyRef.current,
      });
      setIsSyncingCloud(true);
      try {
        await syncBoardsToFirebase();
        dirtyRef.current = false;
        setHasUnsynced(false);
        if (showToast) {
          toast.success("Quadro sincronizado com a nuvem!");
        }
      } catch (error) {
        console.error("[BoardCanvas] Erro ao sincronizar quadro:", error);
        if (showToast) {
          toast.error(
            "Não foi possível sincronizar agora. Dados salvos localmente.",
          );
        }
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [boardId, loadedBoardId, saveBoardContent],
  );

  // Envia para o Firebase apenas ao sair da página / ocultar aba (se houver alterações)
  useEffect(() => {
    if (!loadedBoardId || loadedBoardId !== boardId) return;

    const flushIfDirty = () => {
      if (!dirtyRef.current) return;
      const latest = latestContentRef.current;
      saveBoardContent(boardId, {
        items: latest.items,
        connectors: latest.connectors,
        strokes: latest.strokes,
        viewport: latest.viewport,
        markDirty: true,
      });
      dirtyRef.current = false;
      void syncBoardsToFirebase();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushIfDirty();
      }
    };

    window.addEventListener("pagehide", flushIfDirty);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flushIfDirty);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushIfDirty();
    };
  }, [boardId, loadedBoardId, saveBoardContent]);

  const currentSnapshot = useCallback(
    (): BoardSnapshot => ({
      items: items.map((i) => ({ ...i })),
      connectors: connectors.map((c) => ({ ...c })),
      strokes: strokes.map((s) => ({ ...s, points: [...s.points] })),
    }),
    [items, connectors, strokes],
  );

  const pushHistory = useCallback((snapshot: BoardSnapshot) => {
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snapshot]);
    setFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [currentSnapshot(), ...f.slice(0, MAX_HISTORY - 1)]);
      setItems(previous.items);
      setConnectors(previous.connectors);
      setStrokes(previous.strokes);
      setSelectedItemId(null);
      setSelectedConnectorId(null);
      return prev.slice(0, -1);
    });
  }, [currentSnapshot]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), currentSnapshot()]);
      setItems(next.items);
      setConnectors(next.connectors);
      setStrokes(next.strokes);
      setSelectedItemId(null);
      setSelectedConnectorId(null);
      return prev.slice(1);
    });
  }, [currentSnapshot]);

  const snap = useCallback(
    (v: number) => (snapToGrid ? Math.round(v / GRID_STEP) * GRID_STEP : v),
    [snapToGrid],
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): [number, number] => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return [0, 0];
      return [
        (clientX - rect.left - viewport.x) / viewport.zoom,
        (clientY - rect.top - viewport.y) / viewport.zoom,
      ];
    },
    [viewport],
  );

  const getViewportCenterWorld = useCallback((): [number, number] => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return [300, 200];
    return [
      (rect.width / 2 - viewport.x) / viewport.zoom,
      (rect.height / 2 - viewport.y) / viewport.zoom,
    ];
  }, [viewport]);

  const deleteSelected = useCallback(() => {
    if (selectedItemId) {
      pushHistory(currentSnapshot());
      setItems((prev) => prev.filter((i) => i.id !== selectedItemId));
      setConnectors((prev) =>
        prev.filter(
          (c) => c.fromId !== selectedItemId && c.toId !== selectedItemId,
        ),
      );
      setSelectedItemId(null);
      setEditingItemId(null);
    } else if (selectedConnectorId) {
      pushHistory(currentSnapshot());
      setConnectors((prev) => prev.filter((c) => c.id !== selectedConnectorId));
      setSelectedConnectorId(null);
    }
  }, [selectedItemId, selectedConnectorId, pushHistory, currentSnapshot]);

  const duplicateSelected = useCallback(() => {
    if (!selectedItemId) return;
    const orig = items.find((i) => i.id === selectedItemId);
    if (!orig) return;
    pushHistory(currentSnapshot());
    const copy: BoardItem = {
      ...orig,
      id: generateBoardId("item"),
      x: orig.x + 30,
      y: orig.y + 30,
    };
    setItems((prev) => [...prev, copy]);
    setSelectedItemId(copy.id);
  }, [selectedItemId, items, pushHistory, currentSnapshot]);

  // Atalhos de teclado estilo Miro
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) {
        if (e.key === "Escape") {
          setEditingItemId(null);
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedItemId || selectedConnectorId) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }

      if (e.key === "Escape") {
        setTool("select");
        setConnectingFromId(null);
        setSelectedItemId(null);
        setSelectedConnectorId(null);
        setEditingItemId(null);
        return;
      }

      if (mod) return;

      switch (e.key.toLowerCase()) {
        case "v":
          setTool("select");
          setConnectingFromId(null);
          break;
        case "h":
          setTool("pan");
          break;
        case "p":
          setTool("pen");
          break;
        case "e":
          setTool("eraser");
          break;
        case "n":
          setTool("sticky");
          break;
        case "t":
          setTool("text");
          break;
        case "r":
          setTool("rect");
          break;
        case "o":
          setTool("circle");
          break;
        case "f":
          setTool("frame");
          break;
        case "c":
          setTool("connector");
          break;
        case "l":
          setEntityPickerOpen(true);
          break;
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
  }, [
    handleUndo,
    handleRedo,
    duplicateSelected,
    deleteSelected,
    selectedItemId,
    selectedConnectorId,
  ]);

  const effectiveTool: BoardTool = spacePressed ? "pan" : tool;

  const createElementAt = (
    kind: "sticky" | "text" | "rect" | "circle" | "frame",
    wx: number,
    wy: number,
  ) => {
    pushHistory(currentSnapshot());
    const defaults: Record<
      typeof kind,
      { w: number; h: number; text: string; fontSize?: number }
    > = {
      sticky: { w: 200, h: 170, text: "" },
      text: { w: 220, h: 52, text: "Texto livre", fontSize: 16 },
      rect: { w: 180, h: 110, text: "Bloco" },
      circle: { w: 140, h: 140, text: "Nó" },
      frame: { w: 420, h: 300, text: "Nova Área / Cena" },
    };
    const cfg = defaults[kind];
    const item: BoardItem = {
      id: generateBoardId("item"),
      kind,
      x: snap(wx - cfg.w / 2),
      y: snap(wy - cfg.h / 2),
      w: cfg.w,
      h: cfg.h,
      text: cfg.text,
      color: defaultColor,
      fontSize: cfg.fontSize,
    };

    setItems((prev) => (kind === "frame" ? [item, ...prev] : [...prev, item]));
    setSelectedItemId(item.id);
    setSelectedConnectorId(null);
    setTool("select");
    if (kind === "sticky" || kind === "text") {
      setEditingItemId(item.id);
    }
  };

  const handleAddEntityCard = (payload: SelectedBoardEntityPayload) => {
    pushHistory(currentSnapshot());
    const [cx, cy] = getViewportCenterWorld();
    const jitter = (items.length % 5) * 18;
    const card: BoardItem = {
      id: generateBoardId("entity"),
      kind: "entity",
      x: snap(cx - 125 + jitter),
      y: snap(cy - 60 + jitter),
      w: 250,
      h: 112,
      text: payload.title,
      subtitle: payload.subtitle,
      badge: payload.badge,
      thumbnail: payload.thumbnail,
      entityKind: payload.entityKind,
      entityId: payload.entityId,
      wikiId: payload.wikiId,
      color: payload.color,
    };
    setItems((prev) => [...prev, card]);
    setSelectedItemId(card.id);
    setSelectedConnectorId(null);
    setTool("select");
    toast.success(`Card "${payload.title}" adicionado ao quadro!`);
  };

  // Zoom no cursor via wheel
  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Se pinch ou ctrl/scroll vertical -> zoom centrado no cursor
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.91;
    setViewport((prev) => {
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number((prev.zoom * zoomFactor).toFixed(3))),
      );
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const worldX = (mouseX - prev.x) / prev.zoom;
      const worldY = (mouseY - prev.y) / prev.zoom;
      return {
        zoom: nextZoom,
        x: mouseX - worldX * nextZoom,
        y: mouseY - worldY * nextZoom,
      };
    });
  };

  const zoomBy = (factor: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setViewport((prev) => {
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number((prev.zoom * factor).toFixed(3))),
      );
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const worldX = (cx - prev.x) / prev.zoom;
      const worldY = (cy - prev.y) / prev.zoom;
      return {
        zoom: nextZoom,
        x: cx - worldX * nextZoom,
        y: cy - worldY * nextZoom,
      };
    });
  };

  const fitToScreen = () => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (items.length === 0 && strokes.length === 0) {
      setViewport({ x: 0, y: 0, zoom: 1 });
      return;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const item of items) {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.w);
      maxY = Math.max(maxY, item.y + item.h);
    }
    for (const stroke of strokes) {
      for (const pt of stroke.points) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }

    const pad = 90;
    const width = Math.max(100, maxX - minX + pad * 2);
    const height = Math.max(100, maxY - minY + pad * 2);
    const zoom = Math.min(
      1.2,
      Math.max(MIN_ZOOM, Math.min(rect.width / width, rect.height / height)),
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    setViewport({
      zoom,
      x: rect.width / 2 - cx * zoom,
      y: rect.height / 2 - cy * zoom,
    });
  };

  // Pointer no fundo do canvas
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Botão do meio sempre faz pan
    if (e.button === 1 || effectiveTool === "pan") {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: viewport.x,
        origY: viewport.y,
      };
      return;
    }

    if (e.button !== 0) return;
    const [wx, wy] = clientToWorld(e.clientX, e.clientY);

    if (effectiveTool === "pen") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedItemId(null);
      setSelectedConnectorId(null);
      setEditingItemId(null);
      setActiveStroke({
        id: generateBoardId("stroke"),
        points: [{ x: wx, y: wy }],
        color: penColor,
        width: penWidth,
      });
      return;
    }

    if (effectiveTool === "eraser") {
      e.currentTarget.setPointerCapture(e.pointerId);
      const before = currentSnapshot();
      const hitAny = strokes.some((s) => isPointNearStroke(wx, wy, s));
      erasingRef.current = {
        active: true,
        didErase: hitAny,
        beforeSnapshot: before,
      };
      if (hitAny) {
        setStrokes((prev) => prev.filter((s) => !isPointNearStroke(wx, wy, s)));
      }
      return;
    }

    if (
      effectiveTool === "sticky" ||
      effectiveTool === "text" ||
      effectiveTool === "rect" ||
      effectiveTool === "circle" ||
      effectiveTool === "frame"
    ) {
      createElementAt(effectiveTool, wx, wy);
      return;
    }

    if (effectiveTool === "connector") {
      setConnectingFromId(null);
      return;
    }

    // Select clicando no vazio
    setSelectedItemId(null);
    setSelectedConnectorId(null);
    setEditingItemId(null);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    if (connectingFromId) {
      setPointerWorld([wx, wy]);
    }

    if (panStateRef.current) {
      const dx = e.clientX - panStateRef.current.startClientX;
      const dy = e.clientY - panStateRef.current.startClientY;
      setViewport((prev) => ({
        ...prev,
        x: panStateRef.current ? panStateRef.current.origX + dx : prev.x,
        y: panStateRef.current ? panStateRef.current.origY + dy : prev.y,
      }));
      return;
    }

    if (activeStroke) {
      setActiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, { x: wx, y: wy }] } : null,
      );
      return;
    }

    if (erasingRef.current?.active) {
      setStrokes((prev) => {
        const next = prev.filter((s) => !isPointNearStroke(wx, wy, s));
        if (next.length !== prev.length && erasingRef.current) {
          erasingRef.current.didErase = true;
        }
        return next;
      });
      return;
    }

    if (dragItemRef.current) {
      const drag = dragItemRef.current;
      const dx = wx - drag.startWorldX;
      const dy = wy - drag.startWorldY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        drag.didMove = true;
      }
      setItems((prev) =>
        prev.map((item) => {
          const init = drag.initialPositions.get(item.id);
          if (!init) return item;
          return {
            ...item,
            x: snap(init.x + dx),
            y: snap(init.y + dy),
          };
        }),
      );
      return;
    }

    if (resizeRef.current) {
      const r = resizeRef.current;
      const dx = wx - r.startWorldX;
      const dy = wy - r.startWorldY;
      const minW = 90;
      const minH = 44;

      let nextX = r.origX;
      let nextY = r.origY;
      let nextW = r.origW;
      let nextH = r.origH;

      if (r.corner === "se" || r.corner === "ne") {
        nextW = Math.max(minW, snap(r.origW + dx));
      } else {
        const proposedW = Math.max(minW, snap(r.origW - dx));
        nextX = r.origX + (r.origW - proposedW);
        nextW = proposedW;
      }

      if (r.corner === "se" || r.corner === "sw") {
        nextH = Math.max(minH, snap(r.origH + dy));
      } else {
        const proposedH = Math.max(minH, snap(r.origH - dy));
        nextY = r.origY + (r.origH - proposedH);
        nextH = proposedH;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === r.itemId
            ? { ...item, x: nextX, y: nextY, w: nextW, h: nextH }
            : item,
        ),
      );
    }
  };

  const handleStagePointerUp = () => {
    if (panStateRef.current) {
      panStateRef.current = null;
    }

    if (activeStroke) {
      const simplified = simplifyStrokePoints(activeStroke.points, 2.5);
      if (simplified.length > 0) {
        pushHistory(currentSnapshot());
        setStrokes((prev) => [
          ...prev,
          { ...activeStroke, points: simplified },
        ]);
      }
      setActiveStroke(null);
    }

    if (erasingRef.current) {
      if (erasingRef.current.didErase) {
        pushHistory(erasingRef.current.beforeSnapshot);
      }
      erasingRef.current = null;
    }

    if (dragItemRef.current) {
      if (dragItemRef.current.didMove) {
        pushHistory(dragItemRef.current.beforeSnapshot);
      }
      dragItemRef.current = null;
    }

    if (resizeRef.current) {
      pushHistory(resizeRef.current.beforeSnapshot);
      resizeRef.current = null;
    }
  };

  // Pointer em um item do quadro
  const handleItemPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    item: BoardItem,
  ) => {
    if (effectiveTool === "pan" || e.button === 1) return;
    if (effectiveTool === "pen" || effectiveTool === "eraser") return;

    e.stopPropagation();

    if (effectiveTool === "connector") {
      if (!connectingFromId) {
        setConnectingFromId(item.id);
        setSelectedItemId(item.id);
        setSelectedConnectorId(null);
        return;
      }
      if (connectingFromId !== item.id) {
        const exists = connectors.some(
          (c) => c.fromId === connectingFromId && c.toId === item.id,
        );
        if (!exists) {
          pushHistory(currentSnapshot());
          const conn: BoardConnector = {
            id: generateBoardId("conn"),
            fromId: connectingFromId,
            toId: item.id,
            label: "",
            color: "#f59e0b",
            style: "solid",
            arrowEnd: true,
          };
          setConnectors((prev) => [...prev, conn]);
          setSelectedConnectorId(conn.id);
          setSelectedItemId(null);
        }
      }
      setConnectingFromId(null);
      setPointerWorld(null);
      setTool("select");
      return;
    }

    if (editingItemId === item.id) return;

    setSelectedItemId(item.id);
    setSelectedConnectorId(null);
    setEditingItemId(null);

    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    const initialPositions = new Map<string, { x: number; y: number }>();
    initialPositions.set(item.id, { x: item.x, y: item.y });

    // Se for um Frame, arrasta também todos os elementos contidos dentro dele!
    if (item.kind === "frame") {
      for (const candidate of items) {
        if (candidate.id === item.id || candidate.kind === "frame") continue;
        if (isItemInsideFrame(candidate, item)) {
          initialPositions.set(candidate.id, {
            x: candidate.x,
            y: candidate.y,
          });
        }
      }
    }

    dragItemRef.current = {
      itemId: item.id,
      startWorldX: wx,
      startWorldY: wy,
      initialPositions,
      didMove: false,
      beforeSnapshot: currentSnapshot(),
    };
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    item: BoardItem,
    corner: ResizeCorner,
  ) => {
    e.stopPropagation();
    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    resizeRef.current = {
      itemId: item.id,
      corner,
      startWorldX: wx,
      startWorldY: wy,
      origX: item.x,
      origY: item.y,
      origW: item.w,
      origH: item.h,
      beforeSnapshot: currentSnapshot(),
    };
  };

  const handleExportJson = () => {
    if (!board) return;
    const payload = {
      ...board,
      title: titleDraft || board.title,
      items,
      connectors,
      strokes,
      viewport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(titleDraft || "board").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Quadro exportado em JSON.");
  };

  const itemById = useMemo(() => {
    const map = new Map<string, BoardItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const selectedItem = selectedItemId
    ? (itemById.get(selectedItemId) ?? null)
    : null;
  const selectedConnector = selectedConnectorId
    ? (connectors.find((c) => c.id === selectedConnectorId) ?? null)
    : null;

  // Ordenar: frames sempre atrás, demais elementos na frente
  const orderedItems = useMemo(() => {
    const frames = items.filter((i) => i.kind === "frame");
    const others = items.filter((i) => i.kind !== "frame");
    return [...frames, ...others];
  }, [items]);

  if (!board) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Quadro não encontrado ou ainda carregando.
        </p>
        <Button asChild variant="outline">
          <Link href="/board">Voltar para Meus Quadros</Link>
        </Button>
      </div>
    );
  }

  const connectingFromItem = connectingFromId
    ? (itemById.get(connectingFromId) ?? null)
    : null;

  const gridSizePx = GRID_STEP * viewport.zoom;

  return (
    <div className="relative w-full h-[calc(100vh-2rem)] sm:h-[calc(100vh-3.5rem)] rounded-2xl border border-border/80 bg-background overflow-hidden select-none shadow-sm">
      {/* BARRA SUPERIOR FLUTUANTE */}
      <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-border/80 bg-card/90 backdrop-blur-md px-2 py-1.5 shadow-sm max-w-full">
          <SidebarTrigger
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
          />
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            title="Voltar para lista de quadros"
          >
            <Link href="/board">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Input
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              if (titleDraft.trim() && titleDraft.trim() !== board.title) {
                updateBoardMeta(board.id, { title: titleDraft });
                dirtyRef.current = true;
                setHasUnsynced(true);
              }
            }}
            className="h-8 w-40 sm:w-56 border-transparent bg-transparent px-2 text-xs sm:text-sm font-semibold focus-visible:border-input"
            aria-label="Nome do quadro"
          />
        </div>

        {/* Barra contextual (Caneta, Item ou Conector selecionado) */}
        {(tool === "pen" || selectedItem || selectedConnector) && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-500/35 bg-card/95 backdrop-blur-md px-2.5 py-1.5 shadow-md">
            {tool === "pen" && (
              <>
                <span className="text-[11px] font-medium text-muted-foreground mr-1">
                  Caneta:
                </span>
                {PEN_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPenColor(hex)}
                    className={cn(
                      "h-5 w-5 rounded-full border cursor-pointer transition-transform",
                      penColor === hex
                        ? "scale-115 ring-2 ring-primary ring-offset-1 ring-offset-card"
                        : "border-border",
                    )}
                    style={{ backgroundColor: hex }}
                    title={`Cor ${hex}`}
                  />
                ))}
                <div className="h-4 w-px bg-border mx-1" />
                {PEN_WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPenWidth(w)}
                    className={cn(
                      "h-6 w-6 rounded flex items-center justify-center cursor-pointer",
                      penWidth === w
                        ? "bg-primary/20 text-primary"
                        : "hover:bg-muted",
                    )}
                    title={`Espessura ${w}px`}
                  >
                    <span
                      className="rounded-full bg-current"
                      style={{ width: w + 3, height: w + 3 }}
                    />
                  </button>
                ))}
              </>
            )}

            {selectedItem && tool !== "pen" && (
              <>
                {selectedItem.kind === "entity" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 gap-1 text-xs cursor-pointer"
                    onClick={() => setQuickViewItem(selectedItem)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Consultar
                  </Button>
                )}

                <div className="flex items-center gap-1">
                  {BOARD_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        pushHistory(currentSnapshot());
                        setDefaultColor(preset.id);
                        setItems((prev) =>
                          prev.map((i) =>
                            i.id === selectedItem.id
                              ? { ...i, color: preset.id }
                              : i,
                          ),
                        );
                      }}
                      className={cn(
                        "h-4.5 w-4.5 rounded-full border cursor-pointer",
                        selectedItem.color === preset.id
                          ? "ring-2 ring-primary ring-offset-1 ring-offset-card"
                          : "border-border",
                      )}
                      style={{ backgroundColor: preset.swatch }}
                      title={preset.label}
                    />
                  ))}
                </div>

                <div className="h-4 w-px bg-border mx-0.5" />

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 gap-1 text-xs cursor-pointer"
                  onClick={() => {
                    setTool("connector");
                    setConnectingFromId(selectedItem.id);
                    toast.info("Clique no elemento de destino para conectar.");
                  }}
                  title="Conectar a outro elemento"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Conectar</span>
                </Button>

                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 cursor-pointer"
                  onClick={duplicateSelected}
                  title="Duplicar (Ctrl+D)"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>

                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                  onClick={deleteSelected}
                  title="Excluir (Del)"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}

            {selectedConnector && tool !== "pen" && (
              <>
                <Input
                  value={selectedConnector.label ?? ""}
                  onChange={(e) => {
                    const nextLabel = e.target.value;
                    setConnectors((prev) =>
                      prev.map((c) =>
                        c.id === selectedConnector.id
                          ? { ...c, label: nextLabel }
                          : c,
                      ),
                    );
                  }}
                  placeholder="Rótulo da conexão..."
                  className="h-7 w-36 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs px-2 cursor-pointer"
                  onClick={() => {
                    pushHistory(currentSnapshot());
                    setConnectors((prev) =>
                      prev.map((c) =>
                        c.id === selectedConnector.id
                          ? {
                              ...c,
                              style: c.style === "solid" ? "dashed" : "solid",
                            }
                          : c,
                      ),
                    );
                  }}
                >
                  {selectedConnector.style === "solid" ? "Sólida" : "Tracejada"}
                </Button>
                <div className="flex items-center gap-1">
                  {PEN_COLORS.slice(0, 5).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        pushHistory(currentSnapshot());
                        setConnectors((prev) =>
                          prev.map((c) =>
                            c.id === selectedConnector.id
                              ? { ...c, color: hex }
                              : c,
                          ),
                        );
                      }}
                      className={cn(
                        "h-4.5 w-4.5 rounded-full border cursor-pointer",
                        selectedConnector.color === hex
                          ? "ring-2 ring-primary ring-offset-1 ring-offset-card"
                          : "border-border",
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                  onClick={deleteSelected}
                  title="Excluir seta"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        )}

        {/* Controles Sync/Undo/Redo/Grid/Export */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-border/80 bg-card/90 backdrop-blur-md px-1.5 py-1.5 shadow-sm">
          <Button
            type="button"
            variant={hasUnsynced ? "default" : "ghost"}
            size="sm"
            disabled={isSyncingCloud}
            onClick={() => void flushAndSyncToFirebase(true)}
            className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
            title="Enviar alterações do quadro para o Firebase (também envia automaticamente ao sair)"
          >
            {isSyncingCloud ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasUnsynced ? (
              <CloudUpload className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            )}
            <span className="hidden sm:inline">
              {isSyncingCloud
                ? "Sincronizando..."
                : hasUnsynced
                  ? "Sincronizar"
                  : "Salvo"}
            </span>
          </Button>
          <div className="h-4 w-px bg-border mx-0.5" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Desfazer (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Refazer (Ctrl+Y)"
          >
            <Redo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant={snapToGrid ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8 cursor-pointer"
            onClick={() => setSnapToGrid((v) => !v)}
            title={
              snapToGrid
                ? "Alinhar à grade: Ligado"
                : "Alinhar à grade: Desligado"
            }
          >
            <Grid2x2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            onClick={handleExportJson}
            title="Exportar quadro em JSON"
          >
            <Download className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer"
            onClick={() => setHelpOpen(true)}
            title="Atalhos e ajuda"
          >
            <HelpCircle className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* BARRA DE FERRAMENTAS VERTICAL ESTILO MIRO (ESQUERDA) */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-1 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md p-1.5 shadow-lg">
        {TOOL_BUTTONS.map((btn) => {
          const Icon = btn.icon;
          const active = effectiveTool === btn.id;
          return (
            <Button
              key={btn.id}
              type="button"
              size="icon"
              variant={active ? "default" : "ghost"}
              className="h-9 w-9 rounded-xl cursor-pointer relative"
              onClick={() => {
                setTool(btn.id);
                if (btn.id !== "connector") setConnectingFromId(null);
              }}
              title={`${btn.label} (${btn.shortcut})`}
            >
              <Icon className="h-4 w-4" />
            </Button>
          );
        })}

        <div className="my-0.5 h-px bg-border" />

        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="h-9 w-9 rounded-xl cursor-pointer text-amber-700 dark:text-amber-300"
          onClick={() => setEntityPickerOpen(true)}
          title="Adicionar Card Linkado: Ficha, Compendium ou Wiki (L)"
        >
          <Link2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Dica de status quando conectando ou criando */}
      {(connectingFromId ||
        tool === "sticky" ||
        tool === "text" ||
        tool === "rect" ||
        tool === "circle" ||
        tool === "frame" ||
        tool === "connector") && (
        <div className="pointer-events-none absolute bottom-16 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-full border border-amber-500/40 bg-card/95 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium shadow-md">
          {connectingFromId
            ? "Clique no elemento de destino para ligar a seta (Esc cancela)"
            : tool === "connector"
              ? "Clique no elemento de origem da conexão"
              : "Clique em qualquer ponto do quadro para posicionar o elemento"}
        </div>
      )}

      {/* CONTROLES DE ZOOM (CANTO INFERIOR ESQUERDO PARA NÃO COLIDIR COM BOTÃO DE DADOS) */}
      <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1 rounded-xl border border-border/80 bg-card/90 backdrop-blur-md px-1.5 py-1 shadow-sm">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 cursor-pointer"
          onClick={() => zoomBy(0.85)}
          title="Diminuir zoom"
        >
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <button
          type="button"
          onClick={() => setViewport((v) => ({ ...v, zoom: 1 }))}
          className="px-1.5 text-xs font-mono font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          title="Resetar zoom para 100%"
        >
          {Math.round(viewport.zoom * 100)}%
        </button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 cursor-pointer"
          onClick={() => zoomBy(1.15)}
          title="Aumentar zoom"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
        <div className="h-4 w-px bg-border mx-0.5" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 cursor-pointer"
          onClick={fitToScreen}
          title="Enquadrar todo o conteúdo"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* ÁREA INFINITA DO CANVAS */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onWheel={handleWheel}
        className={cn(
          "relative w-full h-full touch-none",
          effectiveTool === "pan" && "cursor-grab active:cursor-grabbing",
          effectiveTool === "pen" && "cursor-crosshair",
          effectiveTool === "eraser" && "cursor-cell",
          (effectiveTool === "sticky" ||
            effectiveTool === "text" ||
            effectiveTool === "rect" ||
            effectiveTool === "circle" ||
            effectiveTool === "frame") &&
            "cursor-copy",
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in oklab, var(--foreground) 18%, transparent) 1.25px, transparent 1.25px)",
          backgroundSize: `${gridSizePx}px ${gridSizePx}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
      >
        {/* CAMADA DO MUNDO TRANSFORMADO (PAN + ZOOM) */}
        <div
          className="absolute inset-0 origin-top-left"
          style={{
            transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          }}
        >
          {/* SVG DE CONECTORES & TRAÇOS LIVRES */}
          <svg
            aria-hidden="true"
            className="absolute overflow-visible pointer-events-none"
            style={{ left: 0, top: 0, width: 1, height: 1 }}
          >
            <defs>
              {PEN_COLORS.map((hex) => (
                <marker
                  key={`arrow-${hex}`}
                  id={`arrow-${hex.replace("#", "")}`}
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 9 3.5, 0 7" fill={hex} />
                </marker>
              ))}
            </defs>

            {/* Conectores salvos */}
            {connectors.map((conn) => {
              const from = itemById.get(conn.fromId);
              const to = itemById.get(conn.toId);
              if (!from || !to) return null;
              const geom = computeConnectorGeometry(from, to);
              const isSelected = selectedConnectorId === conn.id;
              const markerId = `arrow-${conn.color.replace("#", "")}`;

              return (
                <g key={conn.id} className="pointer-events-auto">
                  {/* Área de clique invisível mais larga */}
                  <path
                    d={geom.path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedConnectorId(conn.id);
                      setSelectedItemId(null);
                      setEditingItemId(null);
                    }}
                  />
                  <path
                    d={geom.path}
                    fill="none"
                    stroke={conn.color}
                    strokeWidth={isSelected ? 3.5 : 2.25}
                    strokeDasharray={
                      conn.style === "dashed" ? "7 6" : undefined
                    }
                    markerEnd={conn.arrowEnd ? `url(#${markerId})` : undefined}
                    className="pointer-events-none"
                  />
                </g>
              );
            })}

            {/* Preview de conexão em andamento */}
            {connectingFromItem && pointerWorld && (
              <line
                x1={connectingFromItem.x + connectingFromItem.w / 2}
                y1={connectingFromItem.y + connectingFromItem.h / 2}
                x2={pointerWorld[0]}
                y2={pointerWorld[1]}
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
            )}

            {/* Traços de caneta salvos */}
            {strokes.map((stroke) => (
              <path
                key={stroke.id}
                d={buildSmoothStrokePath(stroke.points)}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Traço sendo desenhado agora */}
            {activeStroke && (
              <path
                d={buildSmoothStrokePath(activeStroke.points)}
                fill="none"
                stroke={activeStroke.color}
                strokeWidth={activeStroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* RÓTULOS DOS CONECTORES */}
          {connectors.map((conn) => {
            if (!conn.label?.trim()) return null;
            const from = itemById.get(conn.fromId);
            const to = itemById.get(conn.toId);
            if (!from || !to) return null;
            const geom = computeConnectorGeometry(from, to);

            return (
              <button
                key={`label-${conn.id}`}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedConnectorId(conn.id);
                  setSelectedItemId(null);
                }}
                style={{
                  left: geom.midX,
                  top: geom.midY,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-card/95 px-2 py-0.5 text-[11px] font-medium shadow-xs cursor-pointer hover:border-primary"
              >
                {conn.label}
              </button>
            );
          })}

          {/* ELEMENTOS (FRAMES, POST-ITS, TEXTOS, FORMAS E CARDS LINKADOS) */}
          {orderedItems.map((item) => {
            const preset = getColorPreset(item.color);
            const isSelected = selectedItemId === item.id;
            const isEditing = editingItemId === item.id;
            const isConnectSource = connectingFromId === item.id;

            return (
              <div
                key={item.id}
                role="application"
                aria-label={item.text || `Elemento ${item.kind}`}
                onPointerDown={(e) => handleItemPointerDown(e, item)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (item.kind === "entity") {
                    setQuickViewItem(item);
                  } else {
                    setEditingItemId(item.id);
                  }
                }}
                style={{
                  left: item.x,
                  top: item.y,
                  width: item.w,
                  height: item.h,
                  ...(item.kind === "sticky"
                    ? {
                        backgroundColor: preset.stickyBg,
                        borderColor: preset.stickyBorder,
                        color: preset.stickyText,
                      }
                    : item.kind === "rect" ||
                        item.kind === "circle" ||
                        item.kind === "frame"
                      ? {
                          backgroundColor: preset.shapeBg,
                          borderColor: preset.shapeBorder,
                        }
                      : {}),
                }}
                className={cn(
                  "absolute transition-shadow",
                  item.kind === "sticky" &&
                    "rounded-md border shadow-md p-3 flex flex-col",
                  item.kind === "text" &&
                    "rounded-md px-2 py-1 flex items-start",
                  item.kind === "rect" &&
                    "rounded-xl border-2 p-3 flex items-center justify-center text-center",
                  item.kind === "circle" &&
                    "rounded-full border-2 p-4 flex items-center justify-center text-center",
                  item.kind === "frame" &&
                    "rounded-2xl border-2 border-dashed p-3 flex flex-col",
                  item.kind === "entity" &&
                    "rounded-xl border-2 bg-card/95 shadow-md p-3 flex flex-col justify-between",
                  isSelected &&
                    "ring-2 ring-primary ring-offset-2 ring-offset-background",
                  isConnectSource && "ring-2 ring-amber-500 animate-pulse",
                  effectiveTool === "select" && "cursor-move",
                  effectiveTool === "connector" && "cursor-crosshair",
                )}
              >
                {/* Frame header */}
                {item.kind === "frame" && (
                  <div className="-mt-8 mb-2 inline-flex w-fit items-center gap-1.5 rounded-md border bg-card/95 px-2 py-0.5 text-xs font-bold shadow-xs">
                    {isEditing ? (
                      <input
                        ref={(el) => el?.focus()}
                        value={item.text}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, text: e.target.value }
                                : x,
                            ),
                          )
                        }
                        onBlur={() => setEditingItemId(null)}
                        className="bg-transparent outline-none w-44 text-xs font-bold"
                      />
                    ) : (
                      <span>{item.text || "Moldura"}</span>
                    )}
                  </div>
                )}

                {/* Sticky / Text / Rect / Circle */}
                {(item.kind === "sticky" ||
                  item.kind === "text" ||
                  item.kind === "rect" ||
                  item.kind === "circle") &&
                  (isEditing ? (
                    <textarea
                      ref={(el) => el?.focus()}
                      value={item.text}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, text: e.target.value }
                              : x,
                          ),
                        )
                      }
                      onBlur={() => setEditingItemId(null)}
                      placeholder="Escreva aqui..."
                      className={cn(
                        "w-full h-full resize-none bg-transparent outline-none text-xs leading-relaxed",
                        (item.kind === "rect" || item.kind === "circle") &&
                          "text-center font-medium",
                        item.kind === "text" && "text-base font-semibold",
                      )}
                    />
                  ) : (
                    <div
                      className={cn(
                        "w-full h-full overflow-hidden whitespace-pre-wrap break-words text-xs leading-relaxed",
                        (item.kind === "rect" || item.kind === "circle") &&
                          "flex items-center justify-center text-center font-medium",
                        item.kind === "text" && "text-base font-semibold",
                      )}
                    >
                      {item.text || (
                        <span className="opacity-50 italic">
                          Duplo clique para editar
                        </span>
                      )}
                    </div>
                  ))}

                {/* Card Linkado RPG (Ficha / Compendium / Wiki) */}
                {item.kind === "entity" && (
                  <>
                    <div
                      className="absolute inset-x-0 top-0 h-1 rounded-t-xl"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {item.entityKind === "sheet" && (
                          <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" />
                        )}
                        {item.entityKind === "compendium" && (
                          <BookSearch className="h-4 w-4 text-primary shrink-0" />
                        )}
                        {item.entityKind === "wiki" && (
                          <BookMarked className="h-4 w-4 text-primary shrink-0" />
                        )}
                        <span className="text-xs font-bold truncate">
                          {item.text}
                        </span>
                      </div>
                      {item.badge && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] shrink-0"
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>

                    {item.subtitle && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2 my-1">
                        {item.subtitle}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                      <span className="text-[10px] text-muted-foreground">
                        Duplo clique p/ consultar
                      </span>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setQuickViewItem(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Abrir
                      </button>
                    </div>
                  </>
                )}

                {/* Alças de Redimensionamento (4 cantos quando selecionado) */}
                {isSelected &&
                  !isEditing &&
                  (["nw", "ne", "sw", "se"] as const).map((corner) => (
                    <div
                      key={corner}
                      onPointerDown={(e) =>
                        handleResizePointerDown(e, item, corner)
                      }
                      className={cn(
                        "absolute h-3 w-3 rounded-full border-2 border-primary bg-background shadow-xs",
                        corner === "nw" &&
                          "-top-1.5 -left-1.5 cursor-nwse-resize",
                        corner === "ne" &&
                          "-top-1.5 -right-1.5 cursor-nesw-resize",
                        corner === "sw" &&
                          "-bottom-1.5 -left-1.5 cursor-nesw-resize",
                        corner === "se" &&
                          "-bottom-1.5 -right-1.5 cursor-nwse-resize",
                      )}
                    />
                  ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modais */}
      <EntityPickerModal
        open={entityPickerOpen}
        onOpenChange={setEntityPickerOpen}
        onSelectEntity={handleAddEntityCard}
      />

      <EntityQuickViewModal
        item={quickViewItem}
        onClose={() => setQuickViewItem(null)}
      />

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              Atalhos & Dicas do Board
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border p-2">
              <strong>V</strong> — Selecionar / Mover
            </div>
            <div className="rounded-lg border p-2">
              <strong>H</strong> ou <strong>Espaço</strong> — Arrastar tela
            </div>
            <div className="rounded-lg border p-2">
              <strong>P / E</strong> — Caneta / Borracha
            </div>
            <div className="rounded-lg border p-2">
              <strong>N / T</strong> — Post-it / Texto
            </div>
            <div className="rounded-lg border p-2">
              <strong>R / O / F</strong> — Retângulo / Círculo / Frame
            </div>
            <div className="rounded-lg border p-2">
              <strong>C</strong> — Conectar com seta
            </div>
            <div className="rounded-lg border p-2">
              <strong>L</strong> — Card de Ficha / Compendium / Wiki
            </div>
            <div className="rounded-lg border p-2">
              <strong>Ctrl+Z / Ctrl+Y</strong> — Desfazer / Refazer
            </div>
            <div className="rounded-lg border p-2">
              <strong>Ctrl+D / Del</strong> — Duplicar / Excluir
            </div>
            <div className="rounded-lg border p-2">
              <strong>Roda do mouse</strong> — Zoom no cursor
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Dica: arrastar uma <strong>Moldura (Frame)</strong> move
            automaticamente todos os cards e post-its dentro dela!
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
