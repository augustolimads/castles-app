"use client";

import {
  Check,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  Loader2,
  Map as MapIcon,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/modules/auth/use-auth";
import { useDungeonStore } from "../data/dungeon-store";
import { DUNGEON_THEME_LIST, DUNGEON_THEMES } from "../domain/themes";
import {
  type DungeonMap,
  type DungeonThemeId,
  MAX_DUNGEON_AREA,
  MAX_DUNGEON_DIM,
  MIN_DUNGEON_DIM,
} from "../domain/types";
import { exportDungeonToPngDataUrl } from "../engine/renderer";
import {
  convertWatabouToDungeonMap,
  isWatabouDungeonJson,
} from "../talespire/watabou-importer";
import { ImportWatabouModal } from "./import-watabou-modal";

const SIZE_PRESETS = [
  { label: "Pequeno (20×16)", width: 20, height: 16 },
  { label: "Padrão (32×24)", width: 32, height: 24 },
  { label: "Grande (48×36)", width: 48, height: 36 },
  { label: "Épico (64×48)", width: 64, height: 48 },
];

export function DungeonListContent() {
  const router = useRouter();
  const { user, initialized } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mapsRecord = useDungeonStore((state) => state.maps);
  const syncStatus = useDungeonStore((state) => state.syncStatus);
  const isInitialLoading = useDungeonStore((state) => state.isInitialLoading);
  const ensureSyncedForUser = useDungeonStore(
    (state) => state.ensureSyncedForUser,
  );
  const syncNow = useDungeonStore((state) => state.syncNow);
  const createMap = useDungeonStore((state) => state.createMap);
  const duplicateMap = useDungeonStore((state) => state.duplicateMap);
  const importMapJson = useDungeonStore((state) => state.importMapJson);
  const deleteMap = useDungeonStore((state) => state.deleteMap);

  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isWatabouOpen, setIsWatabouOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newWidth, setNewWidth] = useState(32);
  const [newHeight, setNewHeight] = useState(24);
  const [newTheme, setNewTheme] = useState<DungeonThemeId>("crosshatch");
  const [withSample, setWithSample] = useState(false);

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  const maps = useMemo(() => {
    const term = search.trim().toLowerCase();
    return Object.values(mapsRecord)
      .filter((m) =>
        term
          ? m.name.toLowerCase().includes(term) ||
            m.description.toLowerCase().includes(term)
          : true,
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [mapsRecord, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createMap({
      name: newName.trim() || "Nova Masmorra",
      width: newWidth,
      height: newHeight,
      theme: newTheme,
      ownerId: user?.uid ?? null,
      ownerName: user?.displayName ?? user?.email ?? null,
      withSampleContent: withSample,
    });
    setIsCreateOpen(false);
    setNewName("");
    setWithSample(false);
    router.push(`/dungeon/${created.id}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const mapPayload: Partial<DungeonMap> = isWatabouDungeonJson(parsed)
        ? convertWatabouToDungeonMap(parsed).mapData
        : (parsed as Partial<DungeonMap>);
      const imported = importMapJson(
        mapPayload,
        user?.uid ?? null,
        user?.displayName ?? user?.email ?? null,
      );
      toast.success(
        isWatabouDungeonJson(parsed)
          ? `Masmorra Watabou "${imported.name}" importada!`
          : `Mapa "${imported.name}" importado!`,
      );
      router.push(`/dungeon/${imported.id}`);
    } catch {
      toast.error("Arquivo JSON inválido.");
    } finally {
      e.target.value = "";
    }
  };

  const handleImportWatabou = (mapData: Partial<DungeonMap>) => {
    const imported = importMapJson(
      mapData,
      user?.uid ?? null,
      user?.displayName ?? user?.email ?? null,
    );
    toast.success(`Masmorra Watabou "${imported.name}" importada!`);
    router.push(`/dungeon/${imported.id}`);
  };

  const handleShare = async (map: DungeonMap) => {
    if (!user) {
      toast.info("Faça login para sincronizar e gerar um link público.");
      return;
    }
    const url = `${window.location.origin}/dungeon/${map.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link público copiado!");
    } catch {
      toast.info(url);
    }
  };

  const handleExportPng = (map: DungeonMap) => {
    const url = exportDungeonToPngDataUrl(map, {
      cellSize: 48,
      viewMode: "player",
    });
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `${map.name.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
    toast.success("PNG exportado!");
  };

  const handleDelete = (map: DungeonMap) => {
    const confirmed = window.confirm(
      `Deseja excluir permanentemente o mapa "${map.name}"?`,
    );
    if (!confirmed) return;
    deleteMap(map.id);
    toast.success("Mapa excluído.");
  };

  return (
    <div className="space-y-4">
      <header className="sticky top-2 z-10 page-header-bar p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-52">
          <SidebarTrigger variant="outline" size="lg" className="p-4" />
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar mapa..."
              className="pl-8 bg-background"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void syncNow({ forcePull: true })}
              className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
              title="Sincronizar mapas com a nuvem"
            >
              {syncStatus === "syncing" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                  <span className="hidden sm:inline">Sincronizando...</span>
                </>
              ) : syncStatus === "offline" ? (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Offline</span>
                </>
              ) : syncStatus === "pending" ? (
                <>
                  <CloudUpload className="h-3.5 w-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Pendente</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Salvo na nuvem</span>
                </>
              )}
            </Button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsWatabouOpen(true)}
            className="cursor-pointer"
          >
            <Sparkles className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Importar Watabou</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer"
          >
            <Upload className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Importar</span>
          </Button>

          <Button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="cursor-pointer"
          >
            <Plus className="h-4 w-4 mr-2" />
            Novo Mapa
          </Button>
        </div>
      </header>

      {!user && initialized && (
        <div className="rounded-lg border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          Seus mapas estão sendo salvos localmente neste navegador. Faça login
          para sincronizá-los na nuvem e gerar links públicos para seus
          jogadores.
        </div>
      )}

      {isInitialLoading && maps.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando mapas...
        </div>
      ) : maps.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <MapIcon className="h-6 w-6 text-primary" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">
                {search.trim()
                  ? "Nenhum mapa encontrado"
                  : "Crie seu primeiro mapa de masmorra"}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md">
                Desenhe salas com parede automática, portas, escadas,
                armadilhas, tokens monocromáticos e névoa de guerra no estilo
                Mipui.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                onClick={() => {
                  setWithSample(false);
                  setIsCreateOpen(true);
                }}
                className="cursor-pointer"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Novo Mapa em Branco
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsWatabouOpen(true)}
                className="cursor-pointer"
              >
                <Sparkles className="h-4 w-4 mr-1.5" />
                Importar Watabou (JSON)
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const sample = createMap({
                    name: "Cripta da Colina (Exemplo)",
                    width: 24,
                    height: 16,
                    theme: "crosshatch",
                    ownerId: user?.uid ?? null,
                    ownerName: user?.displayName ?? user?.email ?? null,
                    withSampleContent: true,
                  });
                  router.push(`/dungeon/${sample.id}`);
                }}
                className="cursor-pointer"
              >
                Abrir Mapa de Exemplo
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {maps.map((map) => {
            const theme =
              DUNGEON_THEMES[map.theme] ?? DUNGEON_THEMES.crosshatch;
            return (
              <Card
                key={map.id}
                className="overflow-hidden flex flex-col hover:border-primary/60 transition"
              >
                <button
                  type="button"
                  onClick={() => router.push(`/dungeon/${map.id}`)}
                  className="relative aspect-[16/10] w-full border-b overflow-hidden bg-muted flex items-center justify-center cursor-pointer group"
                >
                  {map.thumbnail ? (
                    // biome-ignore lint/performance/noImgElement: Data URL gerada dinamicamente pelo canvas
                    <img
                      src={map.thumbnail}
                      alt={`Prévia de ${map.name}`}
                      className="h-full w-full object-contain transition group-hover:scale-[1.02]"
                      style={{ backgroundColor: theme.background }}
                    />
                  ) : (
                    <MapIcon className="h-10 w-10 text-muted-foreground/40" />
                  )}
                  <Badge
                    variant="secondary"
                    className="absolute bottom-2 right-2 text-[11px] opacity-90"
                  >
                    {map.width}×{map.height}
                  </Badge>
                </button>

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/dungeon/${map.id}`)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <CardTitle className="text-base truncate hover:underline">
                        {map.name}
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        {theme.label} • Atualizado em{" "}
                        {new Date(map.updatedAt).toLocaleDateString("pt-BR")}
                      </CardDescription>
                    </button>
                  </div>
                </CardHeader>

                <CardFooter className="mt-auto pt-2 flex items-center justify-between gap-1 border-t bg-muted/20">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => router.push(`/dungeon/${map.id}`)}
                    className="cursor-pointer"
                  >
                    Editar
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Copiar link público"
                      onClick={() => void handleShare(map)}
                      className="h-8 w-8 cursor-pointer"
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Duplicar mapa"
                      onClick={() => {
                        const copy = duplicateMap(
                          map.id,
                          user?.uid ?? null,
                          user?.displayName ?? user?.email ?? null,
                        );
                        if (copy) toast.success(`Mapa "${copy.name}" criado!`);
                      }}
                      className="h-8 w-8 cursor-pointer"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Exportar PNG"
                      onClick={() => handleExportPng(map)}
                      className="h-8 w-8 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Excluir mapa"
                      onClick={() => handleDelete(map)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal de criação de novo mapa */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo Mapa de Masmorra</DialogTitle>
            <DialogDescription>
              Escolha o nome, as dimensões em quadrados e o estilo visual.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dungeon-name">Nome do mapa</Label>
              <Input
                id="dungeon-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Cavernas do Dragão Negro"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Dimensões (quadrados táticos)</Label>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={
                      newWidth === preset.width && newHeight === preset.height
                        ? "default"
                        : "outline"
                    }
                    onClick={() => {
                      setNewWidth(preset.width);
                      setNewHeight(preset.height);
                    }}
                    className="h-7 text-xs cursor-pointer"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label htmlFor="dungeon-width" className="text-xs">
                    Largura
                  </Label>
                  <Input
                    id="dungeon-width"
                    type="number"
                    min={MIN_DUNGEON_DIM}
                    max={MAX_DUNGEON_DIM}
                    value={newWidth}
                    onChange={(e) => setNewWidth(Number(e.target.value) || 32)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dungeon-height" className="text-xs">
                    Altura
                  </Label>
                  <Input
                    id="dungeon-height"
                    type="number"
                    min={MIN_DUNGEON_DIM}
                    max={MAX_DUNGEON_DIM}
                    value={newHeight}
                    onChange={(e) => setNewHeight(Number(e.target.value) || 24)}
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Até {MAX_DUNGEON_DIM} por lado (máx.{" "}
                {MAX_DUNGEON_AREA.toLocaleString("pt-BR")} quadrados). Você
                também pode expandir para N/S/L/O depois no editor.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Tema visual</Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DUNGEON_THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNewTheme(t.id)}
                    className={cn(
                      "rounded-md border p-2 text-left transition cursor-pointer",
                      newTheme === t.id
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border hover:border-primary/50",
                    )}
                  >
                    <div
                      className="h-7 w-full rounded-sm border mb-1.5 flex items-center justify-center"
                      style={{
                        backgroundColor: t.background,
                        borderColor: t.wallColor,
                      }}
                    >
                      <div
                        className="h-4 w-7 border-2"
                        style={{
                          backgroundColor: t.defaultFloor,
                          borderColor: t.wallColor,
                        }}
                      />
                    </div>
                    <p className="text-xs font-medium truncate">{t.label}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="dungeon-sample"
                checked={withSample}
                onCheckedChange={(checked) => setWithSample(Boolean(checked))}
              />
              <Label
                htmlFor="dungeon-sample"
                className="text-xs font-normal cursor-pointer"
              >
                Iniciar com salas e elementos de exemplo
              </Label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="cursor-pointer">
                Criar e Abrir Editor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ImportWatabouModal
        open={isWatabouOpen}
        onOpenChange={setIsWatabouOpen}
        onImport={handleImportWatabou}
      />
    </div>
  );
}
