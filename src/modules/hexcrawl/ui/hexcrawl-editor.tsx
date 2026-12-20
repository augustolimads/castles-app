"use client";

import {
  ArrowLeft,
  BookOpen,
  CloudFog,
  Crown,
  Download,
  Eraser,
  Expand,
  Eye,
  EyeOff,
  FileJson,
  Grid3X3,
  Hand,
  Hash,
  Layers,
  MapPin,
  Maximize2,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Pencil,
  Pentagon,
  Plus,
  Redo2,
  Route,
  Undo2,
  Users,
  Waves,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useHexcrawlStore } from "../data/hexcrawl-store";
import {
  getMapWorldBounds,
  getZoneAnchorWorld,
  hexToWorld,
} from "../domain/hex-math";
import {
  HEX_LANDMARKS,
  HEX_TERRAINS,
  HEX_TOKENS,
  type HexcrawlTool,
  type HexLandmarkId,
  type HexTerrainId,
  type HexTokenId,
  hasHexCellContent,
} from "../domain/types";
import {
  type CanvasCamera,
  exportHexcrawlMapToPngDataUrl,
  type HexcrawlSelection,
} from "../engine/renderer";
import { HexcrawlCanvas } from "./hexcrawl-canvas";
import { HexcrawlCompendiumModal } from "./hexcrawl-compendium-modal";
import { HexcrawlExpandModal } from "./hexcrawl-expand-modal";
import { HexcrawlInspector } from "./hexcrawl-inspector";
import { HexcrawlZoneModal } from "./hexcrawl-zone-modal";

const TOOL_ITEMS: {
  id: HexcrawlTool;
  label: string;
  shortLabel: string;
  icon: typeof MousePointer2;
}[] = [
  {
    id: "select",
    label: "Selecionar / Mover marcadores",
    shortLabel: "Selecionar",
    icon: MousePointer2,
  },
  {
    id: "brush",
    label: "Pincel de Terreno",
    shortLabel: "Terreno",
    icon: Paintbrush,
  },
  {
    id: "bucket",
    label: "Lata de Tinta (preencher área)",
    shortLabel: "Balde",
    icon: PaintBucket,
  },
  {
    id: "landmark",
    label: "Ponto de Referência",
    shortLabel: "Pontos",
    icon: MapPin,
  },
  {
    id: "token",
    label: "Token de Mapa (móvel)",
    shortLabel: "Tokens",
    icon: Users,
  },
  {
    id: "road",
    label: "Estrada (centro a centro)",
    shortLabel: "Estrada",
    icon: Route,
  },
  {
    id: "river",
    label: "Rio (nas arestas)",
    shortLabel: "Rio",
    icon: Waves,
  },
  {
    id: "zone",
    label: "Zona Personalizada (pincel)",
    shortLabel: "Zona",
    icon: Pentagon,
  },
  {
    id: "fog",
    label: "Fog of War",
    shortLabel: "Fog",
    icon: CloudFog,
  },
  {
    id: "pan",
    label: "Mover Mapa (Pan)",
    shortLabel: "Mover",
    icon: Hand,
  },
];

interface HexcrawlEditorProps {
  mapId: string;
}

export function HexcrawlEditor({ mapId }: HexcrawlEditorProps) {
  const map = useHexcrawlStore((s) => s.maps[mapId]);
  const historyTick = useHexcrawlStore((s) => s.historyTick);
  const updateMapMeta = useHexcrawlStore((s) => s.updateMapMeta);
  const beginStroke = useHexcrawlStore((s) => s.beginStroke);
  const paintTerrainBrush = useHexcrawlStore((s) => s.paintTerrainBrush);
  const floodFillTerrain = useHexcrawlStore((s) => s.floodFillTerrain);
  const updateHexCell = useHexcrawlStore((s) => s.updateHexCell);
  const clearHexContent = useHexcrawlStore((s) => s.clearHexContent);
  const addMarker = useHexcrawlStore((s) => s.addMarker);
  const updateMarker = useHexcrawlStore((s) => s.updateMarker);
  const moveMarker = useHexcrawlStore((s) => s.moveMarker);
  const deleteMarker = useHexcrawlStore((s) => s.deleteMarker);
  const addZone = useHexcrawlStore((s) => s.addZone);
  const paintZoneBrush = useHexcrawlStore((s) => s.paintZoneBrush);
  const updateZone = useHexcrawlStore((s) => s.updateZone);
  const deleteZone = useHexcrawlStore((s) => s.deleteZone);
  const setRoadSegment = useHexcrawlStore((s) => s.setRoadSegment);
  const setRiverSegment = useHexcrawlStore((s) => s.setRiverSegment);
  const paintFogBrush = useHexcrawlStore((s) => s.paintFogBrush);
  const setAllFog = useHexcrawlStore((s) => s.setAllFog);
  const expandMap = useHexcrawlStore((s) => s.expandMap);
  const undo = useHexcrawlStore((s) => s.undo);
  const redo = useHexcrawlStore((s) => s.redo);
  const canUndoFn = useHexcrawlStore((s) => s.canUndo);
  const canRedoFn = useHexcrawlStore((s) => s.canRedo);

  const [mounted, setMounted] = useState(false);
  const [activeTool, setActiveTool] = useState<HexcrawlTool>("brush");
  const [selectedTerrain, setSelectedTerrain] =
    useState<HexTerrainId>("floresta");
  const [selectedLandmark, setSelectedLandmark] =
    useState<HexLandmarkId>("cidade");
  const [selectedToken, setSelectedToken] = useState<HexTokenId>("pin");
  const [brushSize, setBrushSize] = useState<number>(1);
  const [roadMode, setRoadMode] = useState<"draw" | "erase">("draw");
  const [riverMode, setRiverMode] = useState<"draw" | "erase">("draw");
  const [fogMode, setFogMode] = useState<"reveal" | "cover">("reveal");
  const [selection, setSelection] = useState<HexcrawlSelection | null>(null);

  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
  const [zoneMode, setZoneMode] = useState<"paint" | "erase">("paint");
  const [modalZoneId, setModalZoneId] = useState<string | null>(null);
  const [newZoneName, setNewZoneName] = useState("Nova Zona");
  const [newZoneBorderColor, setNewZoneBorderColor] = useState("#f59e0b");
  const [newZoneFillColor, setNewZoneFillColor] = useState("#f59e0b");
  const [newZoneOpacity, setNewZoneOpacity] = useState(0.24);
  const [showNewZoneForm, setShowNewZoneForm] = useState(false);

  const [compendiumOpen, setCompendiumOpen] = useState(false);
  const [expandOpen, setExpandOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [camera, setCamera] = useState<CanvasCamera>({
    x: 40,
    y: 40,
    scale: 0.9,
  });
  const canvasSizeRef = useRef({ width: 900, height: 600 });
  const hasFittedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fitMapToView = useCallback((cols: number, rows: number) => {
    const { width, height } = canvasSizeRef.current;
    const bounds = getMapWorldBounds(cols, rows);
    const pad = 48;
    const scaleX = (width - pad * 2) / Math.max(1, bounds.width);
    const scaleY = (height - pad * 2) / Math.max(1, bounds.height);
    const nextScale = Math.max(0.32, Math.min(1.4, Math.min(scaleX, scaleY)));
    const x = (width - bounds.width * nextScale) / 2;
    const y = (height - bounds.height * nextScale) / 2;
    setCamera({ x, y, scale: nextScale });
  }, []);

  const handleCanvasSizeChange = useCallback(
    (nextSize: { width: number; height: number }) => {
      canvasSizeRef.current = nextSize;
      if (!hasFittedRef.current && map) {
        hasFittedRef.current = true;
        fitMapToView(map.cols, map.rows);
      }
    },
    [map, fitMapToView],
  );

  // Atalhos de teclado Undo / Redo / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo(mapId);
        } else {
          undo(mapId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo(mapId);
      } else if (e.key === "Escape") {
        setSelection(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mapId, undo, redo]);

  const compendiumCounts = useMemo(() => {
    if (!map) return { hexes: 0, markers: 0, zones: 0, total: 0 };
    const hexes = Object.values(map.cells).filter((c) =>
      hasHexCellContent(c),
    ).length;
    const markers = map.markers.length;
    const zones = map.zones.length;
    return { hexes, markers, zones, total: hexes + markers + zones };
  }, [map]);

  // historyTick triggers recompute of canUndo/canRedo
  const canUndo = useMemo(() => {
    void historyTick;
    return canUndoFn(mapId);
  }, [canUndoFn, mapId, historyTick]);

  const canRedo = useMemo(() => {
    void historyTick;
    return canRedoFn(mapId);
  }, [canRedoFn, mapId, historyTick]);

  const resolvedActiveZoneId = useMemo(() => {
    if (!map || map.zones.length === 0) return null;
    if (activeZoneId && map.zones.some((z) => z.id === activeZoneId)) {
      return activeZoneId;
    }
    return map.zones[0].id;
  }, [map, activeZoneId]);

  const modalZone = useMemo(
    () =>
      map && modalZoneId
        ? (map.zones.find((z) => z.id === modalZoneId) ?? null)
        : null,
    [map, modalZoneId],
  );

  const handleCreateZone = useCallback(() => {
    const created = addZone(mapId, {
      name: newZoneName.trim() || `Zona ${(map?.zones.length ?? 0) + 1}`,
      borderColor: newZoneBorderColor,
      fillColor: newZoneFillColor,
      fillOpacity: newZoneOpacity,
      notes: "",
      links: [],
    });
    if (created) {
      setActiveZoneId(created.id);
      setZoneMode("paint");
      setShowNewZoneForm(false);
      setNewZoneName(`Zona ${(map?.zones.length ?? 0) + 2}`);
      toast.success(
        `Zona "${created.name}" criada! Pinte os hexágonos no mapa.`,
      );
    }
    return created;
  }, [
    addZone,
    mapId,
    newZoneName,
    newZoneBorderColor,
    newZoneFillColor,
    newZoneOpacity,
    map?.zones.length,
  ]);

  const handlePaintZone = useCallback(
    (col: number, row: number, recordHistory: boolean) => {
      if (!map) return;
      let targetZoneId = resolvedActiveZoneId;
      if (!targetZoneId) {
        if (zoneMode === "erase") return;
        const created = handleCreateZone();
        if (!created) return;
        targetZoneId = created.id;
      }
      paintZoneBrush(
        map.id,
        targetZoneId,
        col,
        row,
        zoneMode === "paint" ? "add" : "remove",
        brushSize,
        { recordHistory },
      );
    },
    [
      map,
      resolvedActiveZoneId,
      zoneMode,
      handleCreateZone,
      paintZoneBrush,
      brushSize,
    ],
  );

  const handleFocusHex = useCallback(
    (col: number, row: number, sel: HexcrawlSelection) => {
      if (!map) return;
      const world = hexToWorld(col, row, map.colParity);
      const { width, height } = canvasSizeRef.current;
      const nextScale = Math.max(camera.scale, 1.05);
      setCamera({
        scale: nextScale,
        x: width / 2 - world.x * nextScale,
        y: height / 2 - world.y * nextScale,
      });
      setSelection(sel);
      setActiveTool("select");
    },
    [map, camera.scale],
  );

  const handleFocusZone = useCallback(
    (zoneId: string) => {
      if (!map) return;
      const zone = map.zones.find((z) => z.id === zoneId);
      if (!zone) return;
      if (!map.showZones) {
        updateMapMeta(map.id, { showZones: true });
      }
      const anchor = getZoneAnchorWorld(zone.hexKeys ?? [], map.colParity);
      if (anchor) {
        const { width, height } = canvasSizeRef.current;
        const nextScale = Math.max(camera.scale, 0.95);
        setCamera({
          scale: nextScale,
          x: width / 2 - anchor.x * nextScale,
          y: height / 2 - anchor.y * nextScale,
        });
      }
      setModalZoneId(zoneId);
    },
    [map, camera.scale, updateMapMeta],
  );

  const handleExportPng = () => {
    if (!map) return;
    const dataUrl = exportHexcrawlMapToPngDataUrl(map);
    if (!dataUrl) {
      toast.error("Não foi possível exportar PNG.");
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${map.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "hexcrawl"}.png`;
    a.click();
    toast.success("Imagem PNG exportada!");
  };

  const handleExportJson = () => {
    if (!map) return;
    const blob = new Blob([JSON.stringify(map, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${map.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "hexcrawl"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("JSON do mapa exportado!");
  };

  const handleZoomBy = (factor: number) => {
    const { width, height } = canvasSizeRef.current;
    const cx = width / 2;
    const cy = height / 2;
    const nextScale = Math.max(0.28, Math.min(2.8, camera.scale * factor));
    const ratio = nextScale / camera.scale;
    setCamera({
      scale: nextScale,
      x: cx - (cx - camera.x) * ratio,
      y: cy - (cy - camera.y) * ratio,
    });
  };

  if (!mounted) {
    return (
      <div className="h-[calc(100vh-1rem)] flex items-center justify-center text-sm text-muted-foreground">
        Carregando editor hexcrawl...
      </div>
    );
  }

  if (!map) {
    return (
      <div className="max-w-lg mx-auto pt-12">
        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <h1 className="text-xl font-bold">Mapa regional não encontrado</h1>
            <p className="text-sm text-muted-foreground">
              Este mapa pode ter sido excluído ou ainda não foi sincronizado.
            </p>
            <Button asChild className="cursor-pointer">
              <Link href="/editor-hexcrawl">Voltar aos Mapas Hexcrawl</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-1rem)] min-h-0 -mx-2 sm:-mx-4 overflow-hidden rounded-lg border bg-background">
      {/* Header superior do editor */}
      <header className="shrink-0 border-b bg-card/95 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0"
          />
          <Button
            asChild
            variant="outline"
            size="icon"
            title="Voltar para a lista de mapas"
            className="h-8 w-8 shrink-0 cursor-pointer"
          >
            <Link href="/editor-hexcrawl">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>

          <Button
            type="button"
            variant={paletteOpen ? "secondary" : "outline"}
            size="icon"
            onClick={() => setPaletteOpen((p) => !p)}
            title="Mostrar / ocultar paleta de ferramentas"
            className="h-8 w-8 shrink-0 cursor-pointer lg:hidden"
          >
            <Layers className="h-4 w-4" />
          </Button>

          <Input
            value={map.name}
            onChange={(e) => updateMapMeta(map.id, { name: e.target.value })}
            aria-label="Nome do mapa"
            className="h-8 w-40 sm:w-56 text-xs sm:text-sm font-semibold bg-background/80"
          />

          <div className="hidden md:flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => undo(map.id)}
              disabled={!canUndo}
              title="Desfazer (Ctrl+Z)"
              className="h-8 w-8 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => redo(map.id)}
              disabled={!canRedo}
              title="Refazer (Ctrl+Y)"
              className="h-8 w-8 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Controles centrais e à direita */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Compendium do Mapa */}
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => setCompendiumOpen(true)}
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Compendium</span>
            <Badge
              variant="secondary"
              className="h-4 px-1.5 text-[10px] tabular-nums"
            >
              {compendiumCounts.total}
            </Badge>
          </Button>

          {/* Toggle Modo Mestre / Modo Jogador */}
          <Button
            type="button"
            variant={map.masterMode ? "secondary" : "outline"}
            size="sm"
            onClick={() =>
              updateMapMeta(map.id, { masterMode: !map.masterMode })
            }
            title={
              map.masterMode
                ? "Modo Mestre ativo: Fog semitransparente. Clique para alternar para Modo Jogador (opaco)."
                : "Modo Jogador ativo: Fog opaco. Clique para alternar para Modo Mestre."
            }
            className={cn(
              "h-8 px-2.5 text-xs gap-1.5 cursor-pointer",
              map.masterMode &&
                "border border-amber-500/40 text-amber-700 dark:text-amber-300",
            )}
          >
            <Crown className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {map.masterMode ? "Modo Mestre" : "Modo Jogador"}
            </span>
          </Button>

          {/* Toggle exibir/esconder todas as zonas */}
          <Button
            type="button"
            variant={map.showZones ? "secondary" : "outline"}
            size="sm"
            onClick={() => updateMapMeta(map.id, { showZones: !map.showZones })}
            title={
              map.showZones
                ? "Ocultar todas as zonas do mapa"
                : "Exibir todas as zonas do mapa"
            }
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
          >
            {map.showZones ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline">Zonas</span>
          </Button>

          {/* Expandir mapa */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExpandOpen(true)}
            title="Expandir quantidade de hexágonos do mapa"
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
          >
            <Expand className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Expandir</span>
          </Button>

          {/* Zoom */}
          <div className="hidden sm:flex items-center rounded-md border bg-background/70">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleZoomBy(1 / 1.18)}
              title="Diminuir zoom"
              className="h-7 w-7 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-muted-foreground">
              {Math.round(camera.scale * 100)}%
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleZoomBy(1.18)}
              title="Aumentar zoom"
              className="h-7 w-7 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => fitMapToView(map.cols, map.rows)}
              title="Ajustar mapa à tela"
              className="h-7 w-7 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleExportPng}
            title="Exportar imagem PNG"
            className="h-8 w-8 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleExportJson}
            title="Exportar JSON"
            className="h-8 w-8 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      {/* Corpo principal: Paleta esquerda + Canvas + Inspetor direito */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Paleta esquerda */}
        {paletteOpen && (
          <aside className="w-64 shrink-0 border-r bg-card/95 flex flex-col min-h-0 overflow-hidden z-10">
            {/* Grade de ferramentas */}
            <div className="p-2 border-b grid grid-cols-2 gap-1">
              {TOOL_ITEMS.map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(tool.id);
                    }}
                    title={tool.label}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "bg-background/70 text-foreground hover:border-amber-500/40",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tool.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Opções contextuais da ferramenta ativa */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
              {(activeTool === "brush" || activeTool === "bucket") && (
                <>
                  {activeTool === "brush" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">
                        Tamanho do Pincel
                      </Label>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { value: 1, label: "1 hex" },
                          { value: 2, label: "7 hex" },
                          { value: 3, label: "19 hex" },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setBrushSize(opt.value)}
                            className={cn(
                              "rounded-md border py-1 text-[11px] font-medium cursor-pointer transition-colors",
                              brushSize === opt.value
                                ? "border-primary bg-primary/15 text-primary font-semibold"
                                : "bg-background hover:border-amber-500/40",
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTool === "bucket" && (
                    <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
                      Clique em qualquer hexágono para preencher toda a área
                      adjacente de mesmo terreno.
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Terrenos ({HEX_TERRAINS.length})
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {HEX_TERRAINS.map((terrain) => (
                        <button
                          key={terrain.id}
                          type="button"
                          onClick={() => setSelectedTerrain(terrain.id)}
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors cursor-pointer",
                            selectedTerrain === terrain.id
                              ? "border-primary bg-primary/15 ring-1 ring-primary/40"
                              : "bg-background/70 hover:border-amber-500/40",
                          )}
                        >
                          {/* biome-ignore lint/performance/noImgElement: Tile local de terreno */}
                          <img
                            src={terrain.imageSrc}
                            alt={terrain.label}
                            className="h-11 w-11 object-contain"
                          />
                          <span className="text-[10px] leading-tight font-medium line-clamp-1 w-full">
                            {terrain.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTool === "landmark" && (
                <div className="space-y-2">
                  <p className="text-[11px] text-muted-foreground">
                    Clique em um hexágono no mapa para posicionar o ponto de
                    referência.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HEX_LANDMARKS.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => setSelectedLandmark(lm.id)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors cursor-pointer",
                          selectedLandmark === lm.id
                            ? "border-primary bg-primary/15 ring-1 ring-primary/40"
                            : "bg-background/70 hover:border-amber-500/40",
                        )}
                      >
                        {/* biome-ignore lint/performance/noImgElement: Ícone local de ponto de referência */}
                        <img
                          src={lm.imageSrc}
                          alt={lm.label}
                          className="h-10 w-10 rounded object-cover"
                        />
                        <span className="text-[10px] font-medium line-clamp-1 w-full">
                          {lm.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTool === "token" && (
                <div className="space-y-2">
                  <p className="text-[11px] text-muted-foreground">
                    Tokens móveis para marcar o grupo, exércitos ou criaturas.
                    Arraste-os depois com a ferramenta{" "}
                    <strong>Selecionar</strong>.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HEX_TOKENS.map((tok) => (
                      <button
                        key={tok.id}
                        type="button"
                        onClick={() => setSelectedToken(tok.id)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors cursor-pointer",
                          selectedToken === tok.id
                            ? "border-primary bg-primary/15 ring-1 ring-primary/40"
                            : "bg-background/70 hover:border-amber-500/40",
                        )}
                      >
                        {/* biome-ignore lint/performance/noImgElement: Ícone local de token */}
                        <img
                          src={tok.imageSrc}
                          alt={tok.label}
                          className="h-10 w-10 rounded-full object-cover border"
                        />
                        <span className="text-[10px] font-medium line-clamp-1 w-full">
                          {tok.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTool === "road" && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
                    Clique e arraste de um hexágono para o adjacente para traçar
                    estradas alinhadas de centro a centro.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={roadMode === "draw" ? "default" : "outline"}
                      onClick={() => setRoadMode("draw")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Route className="h-3.5 w-3.5" />
                      Traçar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={roadMode === "erase" ? "destructive" : "outline"}
                      onClick={() => setRoadMode("erase")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Apagar
                    </Button>
                  </div>
                </div>
              )}

              {activeTool === "river" && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
                    Clique ou arraste próximo às arestas dos hexágonos para
                    traçar rios encaixados nas bordas.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={riverMode === "draw" ? "default" : "outline"}
                      onClick={() => setRiverMode("draw")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Waves className="h-3.5 w-3.5" />
                      Traçar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        riverMode === "erase" ? "destructive" : "outline"
                      }
                      onClick={() => setRiverMode("erase")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Apagar
                    </Button>
                  </div>
                </div>
              )}

              {activeTool === "zone" && (
                <div className="space-y-3">
                  <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
                    Selecione uma zona abaixo (ou crie uma nova) e pinte os
                    hexágonos no mapa. Clique na <strong>badge do nome</strong>{" "}
                    no mapa para abrir o modal da zona.
                  </p>

                  {/* Modo Pintar / Apagar */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={zoneMode === "paint" ? "default" : "outline"}
                      onClick={() => setZoneMode("paint")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Paintbrush className="h-3.5 w-3.5" />
                      Pintar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={zoneMode === "erase" ? "destructive" : "outline"}
                      onClick={() => setZoneMode("erase")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Apagar
                    </Button>
                  </div>

                  {/* Tamanho do Pincel */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Tamanho do Pincel
                    </Label>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { value: 1, label: "1 hex" },
                        { value: 2, label: "7 hex" },
                        { value: 3, label: "19 hex" },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setBrushSize(opt.value)}
                          className={cn(
                            "rounded-md border py-1 text-[11px] font-medium cursor-pointer transition-colors",
                            brushSize === opt.value
                              ? "border-primary bg-primary/15 text-primary font-semibold"
                              : "bg-background hover:border-amber-500/40",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Lista de Zonas existentes */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Zonas ({map.zones.length})
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowNewZoneForm((v) => !v)}
                        className="h-6 px-2 text-[11px] gap-1 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Nova
                      </Button>
                    </div>

                    {map.zones.length > 0 && (
                      <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                        {map.zones.map((zone) => {
                          const isSelected = resolvedActiveZoneId === zone.id;
                          return (
                            <div
                              key={zone.id}
                              className={cn(
                                "flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-colors",
                                isSelected
                                  ? "border-primary bg-primary/10"
                                  : "bg-background/70 hover:border-amber-500/40",
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => setActiveZoneId(zone.id)}
                                className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <span
                                  className="h-3 w-3 rounded-full border shrink-0"
                                  style={{
                                    borderColor: zone.borderColor,
                                    backgroundColor: zone.fillColor,
                                  }}
                                />
                                <span className="truncate font-medium">
                                  {zone.name}
                                </span>
                                <span className="text-[10px] text-muted-foreground shrink-0">
                                  ({zone.hexKeys?.length ?? 0})
                                </span>
                              </button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setModalZoneId(zone.id)}
                                title="Abrir modal da zona"
                                className="h-6 w-6 shrink-0 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Formulário para criar nova zona */}
                  {(showNewZoneForm || map.zones.length === 0) && (
                    <div className="space-y-2.5 rounded-lg border bg-background/80 p-2.5">
                      <p className="text-[11px] font-semibold">
                        Criar Nova Zona
                      </p>
                      <div className="space-y-1">
                        <Label htmlFor="new-zone-name" className="text-[11px]">
                          Nome
                        </Label>
                        <Input
                          id="new-zone-name"
                          value={newZoneName}
                          onChange={(e) => setNewZoneName(e.target.value)}
                          placeholder="Ex: Reino do Norte..."
                          className="h-7 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor="new-zone-border"
                            className="text-[11px]"
                          >
                            Borda
                          </Label>
                          <input
                            id="new-zone-border"
                            type="color"
                            value={newZoneBorderColor}
                            onChange={(e) =>
                              setNewZoneBorderColor(e.target.value)
                            }
                            className="h-7 w-full rounded border bg-transparent cursor-pointer"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor="new-zone-fill"
                            className="text-[11px]"
                          >
                            Fundo
                          </Label>
                          <input
                            id="new-zone-fill"
                            type="color"
                            value={newZoneFillColor}
                            onChange={(e) =>
                              setNewZoneFillColor(e.target.value)
                            }
                            className="h-7 w-full rounded border bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span>Transparência</span>
                          <span className="font-mono">
                            {Math.round(newZoneOpacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={70}
                          value={Math.round(newZoneOpacity * 100)}
                          onChange={(e) =>
                            setNewZoneOpacity(Number(e.target.value) / 100)
                          }
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        onClick={handleCreateZone}
                        className="w-full h-7 text-xs gap-1 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Criar e Pintar Zona
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {activeTool === "fog" && (
                <div className="space-y-3">
                  <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/40 p-2">
                    Pinte para revelar ou cobrir o Fog of War. No{" "}
                    <strong>Modo Mestre</strong> ele aparece semitransparente;
                    no <strong>Modo Jogador</strong> fica opaco.
                  </p>

                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={fogMode === "reveal" ? "default" : "outline"}
                      onClick={() => setFogMode("reveal")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Revelar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={fogMode === "cover" ? "secondary" : "outline"}
                      onClick={() => setFogMode("cover")}
                      className="text-xs gap-1 cursor-pointer"
                    >
                      <CloudFog className="h-3.5 w-3.5" />
                      Cobrir
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Tamanho do Pincel
                    </Label>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { value: 1, label: "1 hex" },
                        { value: 2, label: "7 hex" },
                        { value: 3, label: "19 hex" },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setBrushSize(opt.value)}
                          className={cn(
                            "rounded-md border py-1 text-[11px] font-medium cursor-pointer transition-colors",
                            brushSize === opt.value
                              ? "border-primary bg-primary/15 text-primary font-semibold"
                              : "bg-background hover:border-amber-500/40",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAllFog(map.id, true);
                        toast.success("Todo o mapa foi coberto pelo Fog.");
                      }}
                      className="text-[11px] cursor-pointer"
                    >
                      Cobrir tudo
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAllFog(map.id, false);
                        toast.success("Todo o mapa foi revelado.");
                      }}
                      className="text-[11px] cursor-pointer"
                    >
                      Revelar tudo
                    </Button>
                  </div>
                </div>
              )}

              {activeTool === "select" && (
                <div className="space-y-2 text-[11px] text-muted-foreground">
                  <div className="rounded-md border bg-muted/40 p-2.5 space-y-1.5">
                    <p className="font-semibold text-foreground">
                      Dicas de seleção
                    </p>
                    <p>
                      • Clique em um hexágono ou marcador para editar notas e
                      links.
                    </p>
                    <p>• Arraste pontos ou tokens para movê-los de hexágono.</p>
                    <p>
                      • Clique na badge com o nome de uma zona para abrir o
                      modal da zona.
                    </p>
                  </div>
                </div>
              )}

              {activeTool === "pan" && (
                <div className="rounded-md border bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                  Clique e arraste para navegar pelo mapa. Você também pode
                  segurar <strong>Espaço</strong> ou o{" "}
                  <strong>botão direito</strong> em qualquer ferramenta.
                </div>
              )}
            </div>

            {/* Rodapé rápido de camadas */}
            <div className="border-t p-2 flex items-center justify-between gap-1 bg-muted/20">
              <Button
                type="button"
                variant={map.showGrid ? "secondary" : "ghost"}
                size="sm"
                onClick={() =>
                  updateMapMeta(map.id, { showGrid: !map.showGrid })
                }
                title="Exibir / ocultar grade hexagonal"
                className="h-7 flex-1 text-[11px] gap-1 cursor-pointer"
              >
                <Grid3X3 className="h-3 w-3" />
                Grade
              </Button>
              <Button
                type="button"
                variant={map.showCoords ? "secondary" : "ghost"}
                size="sm"
                onClick={() =>
                  updateMapMeta(map.id, { showCoords: !map.showCoords })
                }
                title="Exibir / ocultar coordenadas 8px"
                className="h-7 flex-1 text-[11px] gap-1 cursor-pointer"
              >
                <Hash className="h-3 w-3" />
                IDs
              </Button>
            </div>
          </aside>
        )}

        {/* Canvas interativo */}
        <HexcrawlCanvas
          map={map}
          camera={camera}
          onCameraChange={setCamera}
          activeTool={activeTool}
          selectedTerrain={selectedTerrain}
          selectedLandmark={selectedLandmark}
          selectedToken={selectedToken}
          brushSize={brushSize}
          roadMode={roadMode}
          riverMode={riverMode}
          fogMode={fogMode}
          activeZoneId={resolvedActiveZoneId}
          zoneMode={zoneMode}
          selection={selection}
          onSelect={setSelection}
          onOpenZoneModal={(zoneId) => setModalZoneId(zoneId)}
          onBeginStroke={() => beginStroke(map.id)}
          onPaintTerrain={(col, row, recordHistory) =>
            paintTerrainBrush(map.id, col, row, selectedTerrain, brushSize, {
              recordHistory,
            })
          }
          onFloodFill={(col, row) => {
            const count = floodFillTerrain(map.id, col, row, selectedTerrain);
            if (count > 0) {
              toast.success(`${count} hexágonos preenchidos!`);
            }
          }}
          onPaintZone={handlePaintZone}
          onPlaceMarker={(kind, iconId, col, row, defaultName) =>
            addMarker(map.id, { kind, iconId, col, row, name: defaultName })
          }
          onMoveMarker={(markerId, col, row) =>
            moveMarker(map.id, markerId, col, row)
          }
          onSetRoad={(pairKey, mode, recordHistory) =>
            setRoadSegment(map.id, pairKey, mode, { recordHistory })
          }
          onSetRiver={(edgeKey, mode, recordHistory) =>
            setRiverSegment(map.id, edgeKey, mode, { recordHistory })
          }
          onPaintFog={(col, row, covered, recordHistory) =>
            paintFogBrush(map.id, col, row, covered, brushSize, {
              recordHistory,
            })
          }
          onCanvasSizeChange={handleCanvasSizeChange}
        />

        {/* Inspetor lateral direito */}
        <HexcrawlInspector
          map={map}
          selection={selection}
          onClose={() => setSelection(null)}
          onSelect={setSelection}
          onUpdateHex={(col, row, updates) =>
            updateHexCell(map.id, col, row, updates)
          }
          onClearHexContent={(col, row) => clearHexContent(map.id, col, row)}
          onUpdateMarker={(markerId, updates) =>
            updateMarker(map.id, markerId, updates)
          }
          onDeleteMarker={(markerId) => deleteMarker(map.id, markerId)}
          onUpdateZone={(zoneId, updates) =>
            updateZone(map.id, zoneId, updates)
          }
          onDeleteZone={(zoneId) => deleteZone(map.id, zoneId)}
        />
      </div>

      {/* Modal da Zona (aberto ao clicar na badge do nome da zona no mapa) */}
      <HexcrawlZoneModal
        zone={modalZone}
        open={Boolean(modalZone)}
        onOpenChange={(open) => {
          if (!open) setModalZoneId(null);
        }}
        onUpdateZone={(zoneId, updates) => updateZone(map.id, zoneId, updates)}
        onDeleteZone={(zoneId) => {
          deleteZone(map.id, zoneId);
          setModalZoneId(null);
          if (selection?.type === "zone" && selection.zoneId === zoneId) {
            setSelection(null);
          }
        }}
        onEditZoneBrush={(zoneId) => {
          setActiveZoneId(zoneId);
          setZoneMode("paint");
          setActiveTool("zone");
          setPaletteOpen(true);
        }}
      />

      {/* Modal Compendium do Mapa */}
      <HexcrawlCompendiumModal
        open={compendiumOpen}
        onOpenChange={setCompendiumOpen}
        map={map}
        onFocusHex={handleFocusHex}
        onFocusZone={handleFocusZone}
      />

      {/* Modal Expandir Mapa */}
      <HexcrawlExpandModal
        open={expandOpen}
        onOpenChange={setExpandOpen}
        currentCols={map.cols}
        currentRows={map.rows}
        onExpand={(delta) => {
          const applied = expandMap(map.id, delta);
          if (applied) {
            toast.success(
              `Mapa expandido (+${applied.north}N, +${applied.south}S, +${applied.east}L, +${applied.west}O).`,
            );
          } else {
            toast.error("O mapa já atingiu o tamanho máximo permitido.");
          }
        }}
      />
    </div>
  );
}
