"use client";

import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Boxes,
  Check,
  CloudOff,
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Grid3x3,
  Loader2,
  Maximize2,
  MoreVertical,
  Redo2,
  Ruler,
  Share2,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/modules/auth/use-auth";
import { fetchRemoteDungeonById, useDungeonStore } from "../data/dungeon-store";
import {
  computeAutoRoomNumbersPatch,
  copySelectionCells,
  deleteSelectionCells,
  pasteSelectionCells,
  previewGridExpansion,
} from "../domain/grid-ops";
import { DUNGEON_THEME_LIST, DUNGEON_THEMES } from "../domain/themes";
import {
  type CellData,
  type DungeonMap,
  type DungeonThemeId,
  type GridExpansionDelta,
  MAX_DUNGEON_AREA,
  MAX_DUNGEON_DIM,
  MIN_DUNGEON_DIM,
  type RectSelection,
  type Rotation,
} from "../domain/types";
import { exportDungeonToPngDataUrl } from "../engine/renderer";
import { DungeonCanvas } from "./dungeon-canvas";
import { DungeonToolbar, type EditorToolState } from "./dungeon-toolbar";
import { ExportTaleSpireModal } from "./export-talespire-modal";

interface DungeonEditorProps {
  id: string;
}

const DEFAULT_TOOL_STATE: EditorToolState = {
  category: "walls",
  wallMode: "auto-brush",
  wallDiagonalOnly: false,
  doorKind: "door",
  terrainMode: "brush",
  floorColor: "#d6d3d1",
  floorPattern: "solid",
  structureKind: "stairs-straight",
  tokenCategory: "monstros",
  tokenId: "skull",
  inkColor: "#1c1917",
  rotation: 0,
  textSize: "md",
  gmToolMode: "fog-add",
  gmOnlyNew: false,
};

export function DungeonEditor({ id }: DungeonEditorProps) {
  const router = useRouter();
  const { user, initialized } = useAuth();

  const localMap = useDungeonStore((state) => state.maps[id]);
  const syncStatus = useDungeonStore((state) => state.syncStatus);
  const pendingUpserts = useDungeonStore((state) => state.pendingUpsertIds);
  const lastError = useDungeonStore((state) => state.lastError);
  const ensureSyncedForUser = useDungeonStore(
    (state) => state.ensureSyncedForUser,
  );
  const syncNow = useDungeonStore((state) => state.syncNow);
  const updateMapMeta = useDungeonStore((state) => state.updateMapMeta);
  const applyPatch = useDungeonStore((state) => state.applyPatch);
  const undo = useDungeonStore((state) => state.undo);
  const redo = useDungeonStore((state) => state.redo);
  const expandMap = useDungeonStore((state) => state.expandMap);
  const clearMap = useDungeonStore((state) => state.clearMap);
  const deleteMap = useDungeonStore((state) => state.deleteMap);
  const refreshThumbnail = useDungeonStore((state) => state.refreshThumbnail);

  const [remoteResult, setRemoteResult] = useState<{
    map: DungeonMap;
    isOwner: boolean;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [tool, setTool] = useState<EditorToolState>(DEFAULT_TOOL_STATE);
  const [viewMode, setViewMode] = useState<"gm" | "player">("gm");
  const [zoom, setZoom] = useState(1);
  const [selection, setSelection] = useState<RectSelection | null>(null);
  const [clipboard, setClipboard] = useState<Record<string, CellData> | null>(
    null,
  );
  const [flashKeys, setFlashKeys] = useState<Set<string>>(new Set());
  const [hoverCoord, setHoverCoord] = useState<{
    col: number;
    row: number;
  } | null>(null);

  const [isResizeOpen, setIsResizeOpen] = useState(false);
  const [isTaleSpireOpen, setIsTaleSpireOpen] = useState(false);
  const [expandDelta, setExpandDelta] = useState({
    north: 0,
    south: 0,
    east: 0,
    west: 0,
  });

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  // Se o mapa não existe localmente, tenta buscar como link público do Firestore
  useEffect(() => {
    if (!initialized) return;
    if (localMap) {
      setNotFound(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    setNotFound(false);

    fetchRemoteDungeonById(id)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setNotFound(true);
          setRemoteResult(null);
        } else {
          setRemoteResult(res);
          if (res.isOwner) {
            // Hidrata no store local para edição offline-first
            useDungeonStore.setState((state) => ({
              maps: { ...state.maps, [res.map.id]: res.map },
            }));
          }
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, initialized, localMap]);

  const activeMap = localMap ?? remoteResult?.map ?? null;
  const isOwner = Boolean(
    localMap
      ? !localMap.ownerId || (user && localMap.ownerId === user.uid)
      : remoteResult?.isOwner,
  );
  const effectiveViewMode: "gm" | "player" = isOwner ? viewMode : "player";

  // Atualiza miniatura ao sair do editor
  useEffect(() => {
    return () => {
      if (useDungeonStore.getState().maps[id]) {
        useDungeonStore.getState().refreshThumbnail(id);
      }
    };
  }, [id]);

  const usedTokenIds = useMemo(() => {
    if (!activeMap) return [];
    const set = new Set<string>();
    for (const cell of Object.values(activeMap.cells)) {
      if (cell.token?.iconId) set.add(cell.token.iconId);
    }
    return Array.from(set);
  }, [activeMap]);

  const triggerFlash = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    setFlashKeys(new Set(keys));
    setTimeout(() => setFlashKeys(new Set()), 260);
  }, []);

  const handleUndo = useCallback(() => {
    if (!isOwner || !activeMap) return;
    const keys = undo(activeMap.id);
    triggerFlash(keys);
  }, [activeMap, isOwner, triggerFlash, undo]);

  const handleRedo = useCallback(() => {
    if (!isOwner || !activeMap) return;
    const keys = redo(activeMap.id);
    triggerFlash(keys);
  }, [activeMap, isOwner, redo, triggerFlash]);

  const handleCopySelection = useCallback(() => {
    if (!activeMap || !selection) return;
    const copied = copySelectionCells(activeMap, selection);
    setClipboard(copied);
    toast.success("Área copiada! Selecione o destino e clique em Colar.");
  }, [activeMap, selection]);

  const handlePasteSelection = useCallback(() => {
    if (!activeMap || !clipboard || !isOwner) return;
    const targetRow = selection?.minRow ?? 0;
    const targetCol = selection?.minCol ?? 0;
    const patch = pasteSelectionCells(
      activeMap,
      clipboard,
      targetRow,
      targetCol,
    );
    if (patch) {
      applyPatch(activeMap.id, patch);
      triggerFlash(Object.keys(patch.after));
    }
  }, [activeMap, applyPatch, clipboard, isOwner, selection, triggerFlash]);

  const handleDeleteSelection = useCallback(() => {
    if (!activeMap || !selection || !isOwner) return;
    const patch = deleteSelectionCells(activeMap, selection);
    if (patch) {
      applyPatch(activeMap.id, patch);
      setSelection(null);
    }
  }, [activeMap, applyPatch, isOwner, selection]);

  // Atalhos globais do editor estilo Mipui
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (mod && e.key.toLowerCase() === "y") ||
        (mod && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if (!mod && e.key.toLowerCase() === "r" && isOwner) {
        e.preventDefault();
        setTool((prev) => ({
          ...prev,
          rotation: ((prev.rotation + 90) % 360) as Rotation,
        }));
      } else if (!mod && e.key.toLowerCase() === "e" && isOwner) {
        setTool((prev) => ({ ...prev, category: "walls", wallMode: "eraser" }));
      } else if (mod && e.key.toLowerCase() === "c" && selection) {
        e.preventDefault();
        handleCopySelection();
      } else if (mod && e.key.toLowerCase() === "v" && clipboard && isOwner) {
        e.preventDefault();
        handlePasteSelection();
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selection &&
        isOwner
      ) {
        e.preventDefault();
        handleDeleteSelection();
      } else if (e.key === "Escape") {
        setSelection(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    clipboard,
    handleCopySelection,
    handleDeleteSelection,
    handlePasteSelection,
    handleRedo,
    handleUndo,
    isOwner,
    selection,
  ]);

  const handleShareLink = async () => {
    if (!activeMap) return;
    if (!user) {
      toast.info(
        "Faça login para sincronizar este mapa na nuvem e compartilhar o link público.",
      );
      return;
    }

    // Garante que alterações pendentes sejam enviadas antes de compartilhar
    if (pendingUpserts.includes(activeMap.id)) {
      await syncNow();
    }

    const url = `${window.location.origin}/dungeon/${activeMap.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(
        "Link público copiado! Jogadores verão o mapa em modo somente leitura (sem segredos do Mestre).",
      );
    } catch {
      toast.info(`Link do mapa: ${url}`);
    }
  };

  const handleExportPng = (mode: "gm" | "player") => {
    if (!activeMap) return;
    const dataUrl = exportDungeonToPngDataUrl(activeMap, {
      cellSize: 48,
      viewMode: mode,
    });
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    const suffix = mode === "player" ? "-jogadores" : "-mestre";
    link.download = `${activeMap.name.toLowerCase().replace(/\s+/g, "-")}${suffix}.png`;
    link.click();
    toast.success("Imagem PNG exportada!");
  };

  const handleExportJson = () => {
    if (!activeMap) return;
    const blob = new Blob([JSON.stringify(activeMap, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeMap.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAutoNumberRooms = () => {
    if (!activeMap || !isOwner) return;
    const theme = DUNGEON_THEMES[activeMap.theme] ?? DUNGEON_THEMES.crosshatch;
    const patch = computeAutoRoomNumbersPatch(activeMap, theme.defaultInk);
    if (!patch) {
      toast.info("Desenhe salas fechadas com piso antes de numerá-las.");
      return;
    }
    applyPatch(activeMap.id, patch);
    triggerFlash(Object.keys(patch.after));
    toast.success("Salas numeradas automaticamente!");
  };

  const handleDeleteMap = () => {
    if (!activeMap || !isOwner) return;
    const confirmed = window.confirm(
      `Deseja excluir permanentemente o mapa "${activeMap.name}"?`,
    );
    if (!confirmed) return;
    deleteMap(activeMap.id);
    toast.success("Mapa excluído.");
    router.push("/dungeon");
  };

  if (loadingRemote) {
    return (
      <div className="flex h-[70vh] items-center justify-center text-sm text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando mapa...
      </div>
    );
  }

  if (notFound || !activeMap) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center gap-3 text-center p-6">
        <p className="text-base font-medium">Mapa não encontrado.</p>
        <p className="text-sm text-muted-foreground max-w-md">
          Este link pode ter sido excluído ou o mapa ainda não foi sincronizado
          pelo autor.
        </p>
        <Button variant="outline" onClick={() => router.push("/dungeon")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar para Mapas
        </Button>
      </div>
    );
  }

  const isDirty = pendingUpserts.includes(activeMap.id);

  return (
    <div className="flex h-[calc(100vh-1rem)] md:h-screen flex-col overflow-hidden bg-background">
      {/* Barra superior do editor */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-secondary/70 px-2.5 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger variant="outline" size="icon" className="h-8 w-8" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (isOwner) refreshThumbnail(activeMap.id);
              router.push("/dungeon");
            }}
            className="h-8 gap-1 px-2 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Mapas</span>
          </Button>

          {isOwner ? (
            <Input
              value={activeMap.name}
              onChange={(e) =>
                updateMapMeta(activeMap.id, { name: e.target.value })
              }
              className="h-8 w-44 sm:w-56 bg-background text-sm font-semibold"
              aria-label="Nome do mapa"
            />
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm font-semibold truncate">
                {activeMap.name}
              </h1>
              <Badge variant="outline" className="text-[11px] shrink-0">
                Somente leitura
              </Badge>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Status de sincronização para o autor */}
          {isOwner && user && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void syncNow()}
              title={
                lastError
                  ? `Erro: ${lastError}. Clique para tentar novamente.`
                  : "Clique para sincronizar com a nuvem"
              }
              className="h-8 gap-1 px-2 text-xs cursor-pointer"
            >
              {syncStatus === "syncing" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                  <span className="hidden md:inline text-blue-600">
                    Salvando...
                  </span>
                </>
              ) : syncStatus === "offline" ? (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="hidden md:inline text-muted-foreground">
                    Offline
                  </span>
                </>
              ) : syncStatus === "error" ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                  <span className="hidden md:inline text-destructive">
                    Tentar sync
                  </span>
                </>
              ) : isDirty ? (
                <>
                  <CloudUpload className="h-3.5 w-3.5 text-amber-500" />
                  <span className="hidden md:inline text-amber-600">
                    Alterado
                  </span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden md:inline text-emerald-700">
                    Salvo
                  </span>
                </>
              )}
            </Button>
          )}

          {isOwner && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleUndo}
                title="Desfazer (Ctrl+Z)"
                className="h-8 w-8 cursor-pointer"
              >
                <Undo2 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleRedo}
                title="Refazer (Ctrl+Y)"
                className="h-8 w-8 cursor-pointer"
              >
                <Redo2 className="h-4 w-4" />
              </Button>

              <Select
                value={activeMap.theme}
                onValueChange={(value) =>
                  updateMapMeta(activeMap.id, {
                    theme: value as DungeonThemeId,
                  })
                }
              >
                <SelectTrigger className="h-8 w-36 bg-background text-xs">
                  <SelectValue placeholder="Tema" />
                </SelectTrigger>
                <SelectContent>
                  {DUNGEON_THEME_LIST.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                type="button"
                variant={activeMap.showGrid ? "secondary" : "outline"}
                size="icon"
                onClick={() =>
                  updateMapMeta(activeMap.id, { showGrid: !activeMap.showGrid })
                }
                title="Mostrar / ocultar grade (5ft e destaque 10ft)"
                className="h-8 w-8 cursor-pointer"
              >
                <Grid3x3 className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  setExpandDelta({ north: 0, south: 0, east: 0, west: 0 });
                  setIsResizeOpen(true);
                }}
                title="Expandir ou redimensionar o grid (N/S/L/O)"
                className="h-8 w-8 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                variant={viewMode === "gm" ? "outline" : "default"}
                size="sm"
                onClick={() =>
                  setViewMode((prev) => (prev === "gm" ? "player" : "gm"))
                }
                title="Alternar entre visão do Mestre e visão dos Jogadores"
                className="h-8 gap-1 px-2.5 text-xs cursor-pointer"
              >
                {viewMode === "gm" ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Mestre</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Jogador</span>
                  </>
                )}
              </Button>
            </>
          )}

          {!isOwner && (
            <Button
              type="button"
              variant={tool.category === "measure" ? "default" : "outline"}
              size="sm"
              onClick={() =>
                setTool((prev) => ({
                  ...prev,
                  category: prev.category === "measure" ? "walls" : "measure",
                }))
              }
              className="h-8 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <Ruler className="h-3.5 w-3.5" />
              Medir
            </Button>
          )}

          {/* Controles de Zoom */}
          <div className="flex items-center rounded-md border bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))
              }
              className="h-7 w-7 cursor-pointer"
              title="Diminuir zoom"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-[11px] font-medium tabular-nums cursor-pointer"
              title="Resetar zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))
              }
              className="h-7 w-7 cursor-pointer"
              title="Aumentar zoom"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>

          {isOwner && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTaleSpireOpen(true)}
              title="Converter e copiar mapa para o TaleSpire"
              className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Boxes className="h-3.5 w-3.5" />
              <span className="hidden md:inline">TaleSpire</span>
            </Button>
          )}

          {isOwner && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleShareLink()}
              className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Compartilhar</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 cursor-pointer"
                aria-label="Mais opções do mapa"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => handleExportPng("player")}
                className="cursor-pointer"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar PNG (Jogadores)
              </DropdownMenuItem>
              {isOwner && (
                <>
                  <DropdownMenuItem
                    onClick={() => handleExportPng("gm")}
                    className="cursor-pointer"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Exportar PNG (Mestre)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setIsTaleSpireOpen(true)}
                    className="cursor-pointer"
                  >
                    <Boxes className="h-4 w-4 mr-2" />
                    Enviar para TaleSpire
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleExportJson}
                    className="cursor-pointer"
                  >
                    <FileJson className="h-4 w-4 mr-2" />
                    Exportar JSON
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setExpandDelta({ north: 0, south: 0, east: 0, west: 0 });
                      setIsResizeOpen(true);
                    }}
                    className="cursor-pointer"
                  >
                    <Maximize2 className="h-4 w-4 mr-2" />
                    Expandir / Redimensionar ({activeMap.width}×
                    {activeMap.height})
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      if (
                        window.confirm(
                          "Deseja limpar todo o desenho deste mapa? (Você pode desfazer com Ctrl+Z)",
                        )
                      ) {
                        clearMap(activeMap.id);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    Limpar desenho
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleDeleteMap}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir mapa
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Toolbar estilo Mipui (somente para o autor) */}
      {isOwner ? (
        <DungeonToolbar
          state={tool}
          usedTokenIds={usedTokenIds}
          hasSelection={Boolean(selection)}
          hasClipboard={Boolean(clipboard)}
          onChange={(patch) => setTool((prev) => ({ ...prev, ...patch }))}
          onAutoNumberRooms={handleAutoNumberRooms}
          onCopySelection={handleCopySelection}
          onPasteSelection={handlePasteSelection}
          onDeleteSelection={handleDeleteSelection}
        />
      ) : (
        <div className="border-b bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground flex items-center justify-between gap-2">
          <span>
            Visualizando mapa público
            {activeMap.ownerName ? ` criado por ${activeMap.ownerName}` : ""} em
            modo <strong>Jogador (somente leitura)</strong>. Arraste para mover
            o mapa ou use a régua para medir distâncias.
          </span>
        </div>
      )}

      {/* Canvas Interativo */}
      <DungeonCanvas
        map={activeMap}
        readOnly={!isOwner}
        viewMode={effectiveViewMode}
        tool={tool}
        zoom={zoom}
        selection={selection}
        flashKeys={flashKeys}
        onZoomChange={setZoom}
        onSelectionChange={setSelection}
        onApplyPatch={(patch) => applyPatch(activeMap.id, patch)}
        onExpandMap={
          isOwner
            ? (delta: GridExpansionDelta) => {
                const preview = previewGridExpansion(
                  activeMap.width,
                  activeMap.height,
                  delta,
                );
                const applied = expandMap(activeMap.id, delta);
                if (!applied) return null;
                if (
                  applied.north === 0 &&
                  applied.south === 0 &&
                  applied.east === 0 &&
                  applied.west === 0
                ) {
                  toast.info(
                    `Limite máximo do grid atingido (${MAX_DUNGEON_DIM} por lado / ${MAX_DUNGEON_AREA.toLocaleString("pt-BR")} quadrados).`,
                  );
                  return applied;
                }
                setSelection(null);
                if (preview.clamped) {
                  toast.info(
                    `Grid expandido para ${preview.width}×${preview.height} (limite máximo seguro atingido).`,
                  );
                } else {
                  toast.success(
                    `Grid atualizado para ${preview.width}×${preview.height} quadrados!`,
                  );
                }
                return applied;
              }
            : undefined
        }
        onHoverCoordChange={setHoverCoord}
      />

      {/* Barra de status inferior */}
      <footer className="flex items-center justify-between border-t bg-card px-3 py-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          {isOwner ? (
            <button
              type="button"
              onClick={() => {
                setExpandDelta({ north: 0, south: 0, east: 0, west: 0 });
                setIsResizeOpen(true);
              }}
              className="hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
              title="Clique para expandir ou redimensionar o grid"
            >
              Tamanho: {activeMap.width} × {activeMap.height} quadrados (
              {activeMap.gridSizeFt === 5
                ? "5ft • destaque 10ft"
                : `${activeMap.gridSizeFt}ft`}
              )
            </button>
          ) : (
            <span>
              Tamanho: {activeMap.width} × {activeMap.height} quadrados (
              {activeMap.gridSizeFt === 5
                ? "5ft • destaque 10ft"
                : `${activeMap.gridSizeFt}ft`}
              )
            </span>
          )}
          {hoverCoord && (
            <span className="tabular-nums">
              Cursor: ({hoverCoord.col}, {hoverCoord.row})
            </span>
          )}
        </div>
        <div className="hidden sm:flex items-center gap-3">
          <span>Espaço + arrastar: mover</span>
          <span>Scroll: zoom</span>
          {isOwner && <span>Botão direito: apagar</span>}
          {isOwner && <span>R: girar</span>}
        </div>
      </footer>

      {/* Modal de expansão e redimensionamento direcional */}
      {(() => {
        const preview = previewGridExpansion(
          activeMap.width,
          activeMap.height,
          expandDelta,
        );
        const nextArea = preview.width * preview.height;
        const areaPct = Math.min(
          100,
          Math.round((nextArea / MAX_DUNGEON_AREA) * 100),
        );
        const hasEffectiveChange =
          preview.applied.north !== 0 ||
          preview.applied.south !== 0 ||
          preview.applied.east !== 0 ||
          preview.applied.west !== 0;
        const hasRequestedTrim =
          expandDelta.north < 0 ||
          expandDelta.south < 0 ||
          expandDelta.east < 0 ||
          expandDelta.west < 0;
        const hasAnyInput =
          expandDelta.north !== 0 ||
          expandDelta.south !== 0 ||
          expandDelta.east !== 0 ||
          expandDelta.west !== 0;

        const directionConfig = [
          {
            key: "north" as const,
            label: "Norte",
            icon: ArrowUp,
          },
          {
            key: "south" as const,
            label: "Sul",
            icon: ArrowDown,
          },
          {
            key: "west" as const,
            label: "Oeste",
            icon: ArrowLeft,
          },
          {
            key: "east" as const,
            label: "Leste",
            icon: ArrowRight,
          },
        ];

        const bumpDir = (
          key: "north" | "south" | "east" | "west",
          amount: number,
        ) => {
          setExpandDelta((prev) => ({
            ...prev,
            [key]: prev[key] + amount,
          }));
        };

        return (
          <Dialog open={isResizeOpen} onOpenChange={setIsResizeOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Expandir / Redimensionar Grid</DialogTitle>
                <DialogDescription>
                  Adicione ou remova quadrados em qualquer direção sem perder o
                  desenho existente. Limite seguro: {MIN_DUNGEON_DIM} a{" "}
                  {MAX_DUNGEON_DIM} por lado (máx.{" "}
                  {MAX_DUNGEON_AREA.toLocaleString("pt-BR")} quadrados).
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-2.5 py-1">
                {directionConfig.map(({ key, label, icon: Icon }) => {
                  const val = expandDelta[key];
                  return (
                    <div
                      key={key}
                      className="rounded-lg border bg-muted/30 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor={`expand-${key}`}
                          className="flex items-center gap-1.5 text-xs font-semibold"
                        >
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          {label}
                        </Label>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {val > 0 ? `+${val}` : val} qd
                        </span>
                      </div>
                      <Input
                        id={`expand-${key}`}
                        type="number"
                        step={2}
                        value={val}
                        onChange={(e) => {
                          const parsed = Number.parseInt(e.target.value, 10);
                          setExpandDelta((prev) => ({
                            ...prev,
                            [key]: Number.isNaN(parsed) ? 0 : parsed,
                          }));
                        }}
                        className="h-8 text-xs tabular-nums bg-background"
                      />
                      <div className="flex items-center gap-1">
                        {[-2, 2, 4, 10].map((step) => (
                          <Button
                            key={step}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => bumpDir(key, step)}
                            className="h-6 flex-1 px-1 text-[11px] tabular-nums cursor-pointer"
                          >
                            {step > 0 ? `+${step}` : step}
                          </Button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg border bg-card p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Novo tamanho</span>
                  <span className="font-semibold tabular-nums">
                    {preview.width} × {preview.height} qd (
                    {preview.width * activeMap.gridSizeFt}ft ×{" "}
                    {preview.height * activeMap.gridSizeFt}ft)
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Uso do limite de área</span>
                    <span className="tabular-nums">
                      {nextArea.toLocaleString("pt-BR")} /{" "}
                      {MAX_DUNGEON_AREA.toLocaleString("pt-BR")} ({areaPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full transition-all ${
                        areaPct >= 95
                          ? "bg-destructive"
                          : areaPct >= 75
                            ? "bg-amber-500"
                            : "bg-primary"
                      }`}
                      style={{ width: `${areaPct}%` }}
                    />
                  </div>
                </div>
                {preview.clamped && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Ajustado automaticamente para respeitar o limite seguro de{" "}
                    {MAX_DUNGEON_DIM} por lado e{" "}
                    {MAX_DUNGEON_AREA.toLocaleString("pt-BR")} quadrados.
                  </p>
                )}
                {hasRequestedTrim && (
                  <p className="text-[11px] text-muted-foreground">
                    Valores negativos recortam células fora das novas bordas.
                  </p>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                {hasAnyInput && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setExpandDelta({ north: 0, south: 0, east: 0, west: 0 })
                    }
                    className="sm:mr-auto cursor-pointer"
                  >
                    Zerar
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsResizeOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={!hasEffectiveChange}
                  onClick={() => {
                    const applied = expandMap(activeMap.id, expandDelta);
                    setIsResizeOpen(false);
                    if (!applied) return;
                    setSelection(null);
                    toast.success(
                      `Grid atualizado para ${preview.width} × ${preview.height} quadrados!`,
                    );
                  }}
                >
                  Aplicar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        );
      })()}
      <ExportTaleSpireModal
        open={isTaleSpireOpen}
        onOpenChange={setIsTaleSpireOpen}
        map={activeMap}
      />
    </div>
  );
}
