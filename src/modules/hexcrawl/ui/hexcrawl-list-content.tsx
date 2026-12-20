"use client";

import {
  Compass,
  Copy,
  Hexagon,
  MapPin,
  Pentagon,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useHexcrawlStore } from "../data/hexcrawl-store";
import {
  HEX_TERRAINS,
  HEXCRAWL_SIZE_PRESETS,
  type HexcrawlMap,
  type HexTerrainId,
  hasHexCellContent,
  MAX_HEX_COLS,
  MAX_HEX_ROWS,
  MIN_HEX_COLS,
  MIN_HEX_ROWS,
} from "../domain/types";

export function HexcrawlListContent() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mapsMap = useHexcrawlStore((s) => s.maps);
  const createMap = useHexcrawlStore((s) => s.createMap);
  const duplicateMap = useHexcrawlStore((s) => s.duplicateMap);
  const importMapJson = useHexcrawlStore((s) => s.importMapJson);
  const deleteMap = useHexcrawlStore((s) => s.deleteMap);

  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  // Estado do formulário de criação
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [presetId, setPresetId] = useState<string>("medio");
  const [cols, setCols] = useState(20);
  const [rows, setRows] = useState(15);
  const [defaultTerrain, setDefaultTerrain] = useState<HexTerrainId>("grama");
  const [hexScaleLabel, setHexScaleLabel] = useState("6 milhas");
  const [startFogCovered, setStartFogCovered] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const maps = useMemo(() => {
    if (!mounted) return [];
    const term = search.trim().toLowerCase();
    return Object.values(mapsMap)
      .filter((m) => {
        if (!term) return true;
        return (
          m.name.toLowerCase().includes(term) ||
          m.description.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [mounted, mapsMap, search]);

  const openCreateModal = () => {
    setName("");
    setDescription("");
    setPresetId("medio");
    setCols(20);
    setRows(15);
    setDefaultTerrain("grama");
    setHexScaleLabel("6 milhas");
    setStartFogCovered(true);
    setCreateOpen(true);
  };

  const applyPreset = (id: string) => {
    setPresetId(id);
    const preset = HEXCRAWL_SIZE_PRESETS.find((p) => p.id === id);
    if (preset) {
      setCols(preset.cols);
      setRows(preset.rows);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createMap({
      name: name.trim() || "Novo Mapa Regional",
      description,
      cols,
      rows,
      defaultTerrain,
      hexScaleLabel,
      startFogCovered,
    });
    setCreateOpen(false);
    toast.success(`Mapa "${created.name}" criado!`);
    router.push(`/editor-hexcrawl/${created.id}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<HexcrawlMap>;
      const imported = importMapJson(parsed);
      toast.success(`Mapa "${imported.name}" importado!`);
      router.push(`/editor-hexcrawl/${imported.id}`);
    } catch {
      toast.error("Arquivo JSON inválido para mapa hexcrawl.");
    }
  };

  const handleDelete = (map: HexcrawlMap) => {
    if (
      !window.confirm(
        `Excluir o mapa regional "${map.name}"? Essa ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    deleteMap(map.id);
    toast.success(`Mapa "${map.name}" excluído.`);
  };

  return (
    <div className="space-y-5 pt-2 pb-12 max-w-6xl mx-auto min-w-0">
      {/* Barra superior */}
      <header className="sticky top-2 z-10 page-header-bar p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-52">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar mapas regionais..."
              className="pl-8 pr-8 bg-background/90"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Importar JSON</span>
          </Button>
          <Button
            type="button"
            onClick={openCreateModal}
            className="gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Mapa</span>
          </Button>
        </div>
      </header>

      {/* Título da página */}
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Compass className="h-6 w-6 text-primary" />
            Editor Hexcrawl
          </h1>
          <p className="text-sm text-muted-foreground">
            Crie mapas regionais hexagonais com terrenos, estradas, rios, pontos
            de referência, zonas personalizadas, Fog of War e notas em Markdown.
          </p>
        </div>
        {mounted && maps.length > 0 && (
          <Badge variant="secondary" className="tabular-nums text-xs">
            {maps.length} {maps.length === 1 ? "mapa" : "mapas"}
          </Badge>
        )}
      </div>

      {/* Lista de mapas */}
      {!mounted ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["h1", "h2", "h3"].map((k) => (
            <div
              key={k}
              className="h-44 rounded-xl border bg-muted/50 animate-pulse"
            />
          ))}
        </div>
      ) : maps.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-primary">
              <Compass className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="font-semibold text-base">
                {search.trim()
                  ? "Nenhum mapa regional encontrado"
                  : "Nenhum mapa hexcrawl criado ainda"}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {search.trim()
                  ? "Tente buscar por outro termo ou limpe o filtro."
                  : "Escolha um tamanho predefinido para começar a pintar terrenos, traçar rios e estradas, e explorar hexágono por hexágono."}
              </p>
            </div>
            {!search.trim() && (
              <Button
                type="button"
                onClick={openCreateModal}
                className="gap-1.5 cursor-pointer mt-1"
              >
                <Plus className="h-4 w-4" />
                Criar primeiro Mapa Hexcrawl
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {maps.map((map) => {
            const populatedHexCount = Object.values(map.cells).filter((c) =>
              hasHexCellContent(c),
            ).length;
            const updatedLabel = new Date(map.updatedAt).toLocaleDateString(
              "pt-BR",
              { day: "2-digit", month: "short", year: "numeric" },
            );

            return (
              <Card
                key={map.id}
                className="group flex flex-col overflow-hidden transition-all duration-200 hover:border-amber-500/50 hover:shadow-md bg-card/90"
              >
                <Link
                  href={`/editor-hexcrawl/${map.id}`}
                  className="flex-1 flex flex-col"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors line-clamp-1">
                        {map.name}
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px] shrink-0"
                      >
                        {map.cols}×{map.rows}
                      </Badge>
                    </div>
                    {map.description && (
                      <CardDescription className="text-xs line-clamp-2">
                        {map.description}
                      </CardDescription>
                    )}
                  </CardHeader>

                  <CardContent className="pt-0 pb-3 mt-auto">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Badge variant="secondary" className="text-[10px] gap-1">
                        <Hexagon className="h-2.5 w-2.5" />
                        {populatedHexCount} notas
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] gap-1">
                        <MapPin className="h-2.5 w-2.5" />
                        {map.markers.length} pontos
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] gap-1">
                        <Pentagon className="h-2.5 w-2.5" />
                        {map.zones.length} zonas
                      </Badge>
                    </div>
                  </CardContent>
                </Link>

                <div className="flex items-center justify-between border-t px-4 py-2 text-[11px] text-muted-foreground bg-muted/20">
                  <span>Atualizado em {updatedLabel}</span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        const copy = duplicateMap(map.id);
                        if (copy)
                          toast.success(`Mapa duplicado como "${copy.name}".`);
                      }}
                      title="Duplicar mapa"
                      className="h-7 w-7 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(map)}
                      title="Excluir mapa"
                      className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal de criação com presets de tamanho */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" />
              Novo Mapa Hexcrawl
            </DialogTitle>
            <DialogDescription>
              Escolha um modo predefinido de tamanho ou personalize a quantidade
              de hexágonos do seu mapa regional.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="hexmap-name">Nome do Mapa *</Label>
              <Input
                id="hexmap-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Terras da Fronteira, Reino de Aihrde..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hexmap-desc">Descrição (opcional)</Label>
              <Textarea
                id="hexmap-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contexto da região, escala de viagem ou campanha..."
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tamanho Predefinido</Label>
              <div className="grid grid-cols-2 gap-2">
                {HEXCRAWL_SIZE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-colors cursor-pointer",
                      presetId === preset.id
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                        : "hover:border-amber-500/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-xs">
                        {preset.label}
                      </span>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px]"
                      >
                        {preset.cols}×{preset.rows}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="hexmap-cols" className="text-xs">
                  Colunas
                </Label>
                <Input
                  id="hexmap-cols"
                  type="number"
                  min={MIN_HEX_COLS}
                  max={MAX_HEX_COLS}
                  value={cols}
                  onChange={(e) => {
                    setPresetId("custom");
                    setCols(
                      Number.parseInt(e.target.value, 10) || MIN_HEX_COLS,
                    );
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hexmap-rows" className="text-xs">
                  Linhas
                </Label>
                <Input
                  id="hexmap-rows"
                  type="number"
                  min={MIN_HEX_ROWS}
                  max={MAX_HEX_ROWS}
                  value={rows}
                  onChange={(e) => {
                    setPresetId("custom");
                    setRows(
                      Number.parseInt(e.target.value, 10) || MIN_HEX_ROWS,
                    );
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hexmap-scale" className="text-xs">
                  Escala/hex
                </Label>
                <Input
                  id="hexmap-scale"
                  value={hexScaleLabel}
                  onChange={(e) => setHexScaleLabel(e.target.value)}
                  placeholder="6 milhas"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="hexmap-terrain" className="text-xs">
                  Terreno Base
                </Label>
                <Select
                  value={defaultTerrain}
                  onValueChange={(v) => setDefaultTerrain(v as HexTerrainId)}
                >
                  <SelectTrigger id="hexmap-terrain">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HEX_TERRAINS.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Fog of War inicial</Label>
                <button
                  type="button"
                  onClick={() => setStartFogCovered((prev) => !prev)}
                  className={cn(
                    "w-full h-9 rounded-md border px-3 text-xs font-medium text-left transition-colors cursor-pointer",
                    startFogCovered
                      ? "border-primary bg-primary/10 text-foreground"
                      : "bg-background text-muted-foreground",
                  )}
                >
                  {startFogCovered
                    ? "Coberto (inicia todo com Fog)"
                    : "Revelado (sem Fog inicial)"}
                </button>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer"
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
    </div>
  );
}
