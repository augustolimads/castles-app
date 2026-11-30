"use client";

import {
  AlertCircle,
  ArrowLeft,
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
} from "../domain/grid-ops";
import { DUNGEON_THEME_LIST, DUNGEON_THEMES } from "../domain/themes";
import type {
  CellData,
  DungeonMap,
  DungeonThemeId,
  RectSelection,
  Rotation,
} from "../domain/types";
import { exportDungeonToPngDataUrl } from "../engine/renderer";
import { DungeonCanvas } from "./dungeon-canvas";
import { DungeonToolbar, type EditorToolState } from "./dungeon-toolbar";

interface DungeonEditorProps {
  id: string;
}

const DEFAULT_TOOL_STATE: EditorToolState = {
  category: "walls",
  wallMode: "auto-brush",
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
  const resizeMap = useDungeonStore((state) => state.resizeMap);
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
  const [resizeW, setResizeW] = useState("32");
  const [resizeH, setResizeH] = useState("24");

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
                title="Mostrar / ocultar grade"
                className="h-8 w-8 cursor-pointer"
              >
                <Grid3x3 className="h-4 w-4" />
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
                    onClick={handleExportJson}
                    className="cursor-pointer"
                  >
                    <FileJson className="h-4 w-4 mr-2" />
                    Exportar JSON
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setResizeW(String(activeMap.width));
                      setResizeH(String(activeMap.height));
                      setIsResizeOpen(true);
                    }}
                    className="cursor-pointer"
                  >
                    <Maximize2 className="h-4 w-4 mr-2" />
                    Redimensionar ({activeMap.width}×{activeMap.height})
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
        onHoverCoordChange={setHoverCoord}
      />

      {/* Barra de status inferior */}
      <footer className="flex items-center justify-between border-t bg-card px-3 py-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>
            Tamanho: {activeMap.width} × {activeMap.height} quadrados (
            {activeMap.gridSizeFt}ft)
          </span>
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

      {/* Modal de redimensionamento */}
      <Dialog open={isResizeOpen} onOpenChange={setIsResizeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Redimensionar Mapa</DialogTitle>
            <DialogDescription>
              Defina a largura e altura em quadrados táticos (mín. 8, máx. 80).
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="resize-width">Largura</Label>
              <Input
                id="resize-width"
                type="number"
                min={8}
                max={80}
                value={resizeW}
                onChange={(e) => setResizeW(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resize-height">Altura</Label>
              <Input
                id="resize-height"
                type="number"
                min={8}
                max={80}
                value={resizeH}
                onChange={(e) => setResizeH(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsResizeOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                resizeMap(
                  activeMap.id,
                  Number(resizeW) || activeMap.width,
                  Number(resizeH) || activeMap.height,
                );
                setIsResizeOpen(false);
                toast.success("Dimensões atualizadas!");
              }}
            >
              Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
