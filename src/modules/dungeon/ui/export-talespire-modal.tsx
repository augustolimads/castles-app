"use client";

import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  RotateCcw,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DungeonMap } from "../domain/types";
import {
  type DungeonToTaleSpireResult,
  exportDungeonToTaleSpireSlab,
  type SecretDoorExportMode,
  type TaleSpireGridScale,
} from "../talespire/dungeon-to-talespire";
import {
  loadSavedAssetOverrides,
  saveAssetOverrides,
  TALESPIRE_ASSET_SLOTS,
  TALESPIRE_BUILTIN_PRESETS,
  type TaleSpireAssetRole,
  type TaleSpireTileSetAssets,
} from "../talespire/talespire-presets";
import {
  type ExtractedSlabAssetSummary,
  extractAssetUuidsFromSlab,
  isValidUuid,
  normalizeUuid,
  TALESPIRE_SLAB_MAX_BYTES,
} from "../talespire/talespire-slab-codec";

interface ExportTaleSpireModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  map: DungeonMap;
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ExportTaleSpireModal({
  open,
  onOpenChange,
  map,
}: ExportTaleSpireModalProps) {
  const [presetId, setPresetId] = useState(TALESPIRE_BUILTIN_PRESETS[0].id);
  const [scale, setScale] = useState<TaleSpireGridScale>(2);
  const [includeGmOnly, setIncludeGmOnly] = useState(false);
  const [flipForTaleSpire, setFlipForTaleSpire] = useState(true);
  const [secretDoorMode, setSecretDoorMode] =
    useState<SecretDoorExportMode>("wall");
  const [assetOverrides, setAssetOverrides] = useState<
    Partial<TaleSpireTileSetAssets>
  >({});

  const [result, setResult] = useState<DungeonToTaleSpireResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Seção avançada: extrair/trocar UUIDs de um Slab de referência
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [refSlabInput, setRefSlabInput] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractedAssets, setExtractedAssets] = useState<
    ExtractedSlabAssetSummary[]
  >([]);
  const [extractError, setExtractError] = useState<string | null>(null);

  // Carrega sobrescritas salvas localmente ao abrir
  useEffect(() => {
    if (!open) return;
    setAssetOverrides(loadSavedAssetOverrides());
    setCopied(false);
  }, [open]);

  const activePreset = useMemo(
    () =>
      TALESPIRE_BUILTIN_PRESETS.find((p) => p.id === presetId) ??
      TALESPIRE_BUILTIN_PRESETS[0],
    [presetId],
  );

  const customOverrideCount = useMemo(
    () =>
      Object.values(assetOverrides).filter((v) => v && isValidUuid(v)).length,
    [assetOverrides],
  );

  // Gera o Slab reativamente sempre que o modal está aberto e opções mudam
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGenerating(true);
    setGenError(null);
    setCopied(false);

    exportDungeonToTaleSpireSlab(map, {
      preset: activePreset,
      assetOverrides,
      scale,
      includeGmOnly,
      secretDoorMode,
      flipForTaleSpire,
    })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult(null);
          setGenError(
            err instanceof Error
              ? err.message
              : "Falha ao gerar o Slab do TaleSpire.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    map,
    activePreset,
    assetOverrides,
    scale,
    includeGmOnly,
    secretDoorMode,
    flipForTaleSpire,
  ]);

  const handleUpdateOverride = (role: TaleSpireAssetRole, value: string) => {
    const trimmed = value.trim();
    const next = { ...assetOverrides };
    if (!trimmed || normalizeUuid(trimmed) === activePreset.assets[role]) {
      delete next[role];
    } else {
      next[role] = trimmed;
    }
    setAssetOverrides(next);
    saveAssetOverrides(next);
  };

  const handleResetOverrides = () => {
    setAssetOverrides({});
    saveAssetOverrides({});
    toast.success("Peças restauradas para o tileset padrão.");
  };

  const handleExtractReferenceSlab = async () => {
    if (!refSlabInput.trim()) return;
    setExtracting(true);
    setExtractError(null);
    try {
      const items = await extractAssetUuidsFromSlab(refSlabInput);
      setExtractedAssets(items);
      if (items.length === 0) {
        setExtractError("Nenhuma peça encontrada nesse Slab.");
      }
    } catch (err) {
      setExtractedAssets([]);
      setExtractError(
        err instanceof Error ? err.message : "Não foi possível ler esse Slab.",
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleCopySlab = async () => {
    if (!result?.slab) return;
    try {
      await navigator.clipboard.writeText(result.slab);
      setCopied(true);
      toast.success(
        result.exceedsLimit
          ? "Slab copiado (atenção: acima de 30 KB, o TaleSpire pode recusar ao colar)."
          : "Slab copiado! No TaleSpire, pressione Ctrl+V para colar a masmorra.",
      );
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Não foi possível acessar a área de transferência.");
    }
  };

  const sizePct = result
    ? Math.min(100, Math.round((result.slabBytes / result.maxBytes) * 100))
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Boxes className="h-5 w-5 text-primary" />
            Enviar para TaleSpire
          </DialogTitle>
          <DialogDescription>
            Converte <strong>{map.name}</strong> em um código Slab v2 pronto
            para colar no TaleSpire (
            <kbd className="font-mono text-xs">Ctrl+V</kbd>).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Opções principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ts-scale" className="text-xs">
                Escala por quadrado
              </Label>
              <Select
                value={String(scale)}
                onValueChange={(v) => setScale(Number(v) as TaleSpireGridScale)}
              >
                <SelectTrigger id="ts-scale" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">10ft — 2×2 tiles (Padrão)</SelectItem>
                  <SelectItem value="1">5ft — 1×1 tile (Compacto)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ts-secret-doors" className="text-xs">
                Portas secretas
              </Label>
              <Select
                value={secretDoorMode}
                onValueChange={(v) =>
                  setSecretDoorMode(v as SecretDoorExportMode)
                }
              >
                <SelectTrigger id="ts-secret-doors" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wall">
                    Parede sólida (ocultar segredo)
                  </SelectItem>
                  <SelectItem value="door">Porta normal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-1.5">
              <Label
                htmlFor="ts-preset"
                className="text-xs flex items-center gap-1.5"
              >
                Tileset / Preset
                {customOverrideCount > 0 && (
                  <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                    {customOverrideCount} custom
                  </Badge>
                )}
              </Label>
              <Select value={presetId} onValueChange={setPresetId}>
                <SelectTrigger id="ts-preset" className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TALESPIRE_BUILTIN_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 h-9">
              <Checkbox
                id="ts-include-gm"
                checked={includeGmOnly}
                onCheckedChange={(checked) =>
                  setIncludeGmOnly(Boolean(checked))
                }
              />
              <Label
                htmlFor="ts-include-gm"
                className="text-xs font-normal cursor-pointer leading-tight"
              >
                Incluir salas &ldquo;Só Mestre&rdquo;
              </Label>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
            <Checkbox
              id="ts-flip-orientation"
              checked={flipForTaleSpire}
              onCheckedChange={(checked) =>
                setFlipForTaleSpire(Boolean(checked))
              }
            />
            <Label
              htmlFor="ts-flip-orientation"
              className="text-xs font-normal cursor-pointer leading-tight"
            >
              Orientação do TaleSpire (desmarque se sair espelhado)
            </Label>
          </div>

          {/* Resumo e validação de tamanho */}
          <div className="rounded-lg border bg-card p-3 space-y-2.5 text-xs">
            {generating ? (
              <div className="flex items-center gap-2 text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Gerando geometria 3D e compactando Slab...
              </div>
            ) : genError ? (
              <div className="flex items-start gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{genError}</span>
              </div>
            ) : !result || result.pieceCount === 0 ? (
              <p className="text-muted-foreground">
                Nenhum piso ou parede desenhado neste mapa ainda. Desenhe salas
                no editor antes de exportar para o TaleSpire.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="tabular-nums">
                      {result.pieceCount.toLocaleString("pt-BR")} peças
                    </Badge>
                    <Badge variant="outline" className="tabular-nums">
                      {result.widthTiles} × {result.heightTiles} tiles
                    </Badge>
                  </div>
                  <span
                    className={`font-semibold tabular-nums ${
                      result.exceedsLimit
                        ? "text-destructive"
                        : sizePct >= 80
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {formatKb(result.slabBytes)} /{" "}
                    {formatKb(TALESPIRE_SLAB_MAX_BYTES)} ({sizePct}%)
                  </span>
                </div>

                {/* Barra de uso do limite de 30 KB */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full transition-all ${
                      result.exceedsLimit
                        ? "bg-destructive"
                        : sizePct >= 80
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, sizePct)}%` }}
                  />
                </div>

                {/* Contagem por tipo de peça */}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground pt-0.5">
                  {result.countsByRole.floor2x2 > 0 && (
                    <span>Pisos 2×2: {result.countsByRole.floor2x2}</span>
                  )}
                  <span>Pisos 1×1: {result.countsByRole.floor}</span>
                  {result.countsByRole.wall2x1 > 0 && (
                    <span>Paredes 2×1: {result.countsByRole.wall2x1}</span>
                  )}
                  <span>Paredes 1×1: {result.countsByRole.wall}</span>
                  <span>Cantos: {result.countsByRole.corner}</span>
                  <span>Portas: {result.countsByRole.door}</span>
                  {result.countsByRole.doorJamb > 0 && (
                    <span>Batentes: {result.countsByRole.doorJamb}</span>
                  )}
                  {result.countsByRole.pillar > 0 && (
                    <span>Pilares: {result.countsByRole.pillar}</span>
                  )}
                </div>

                {result.exceedsLimit && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-destructive flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium">
                        Este mapa ultrapassou o limite de ~30 KB por Slab do
                        TaleSpire.
                      </p>
                      <p className="text-[11px] opacity-90">
                        {scale === 2
                          ? "Sugestão: troque a escala acima para 5ft (1×1 tile — Compacto) ou reduza/recorte a área do mapa antes de colar no TaleSpire."
                          : "Sugestão: reduza a área do mapa ou exporte por setores menores no editor."}
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Seção avançada: extrair UUIDs de um Slab de referência / customizar peças */}
          <div className="rounded-lg border bg-muted/20">
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium hover:bg-muted/40 transition cursor-pointer rounded-lg"
            >
              <span className="flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                Personalizar peças / Ler UUIDs de um Slab de referência
              </span>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            {advancedOpen && (
              <div className="border-t px-3 py-3 space-y-3 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="ts-ref-slab" className="text-[11px]">
                    Colar Slab do TaleSpire para inspecionar UUIDs
                  </Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Textarea
                      id="ts-ref-slab"
                      value={refSlabInput}
                      onChange={(e) => setRefSlabInput(e.target.value)}
                      placeholder="Cole aqui um código H4sI... copiado no TaleSpire"
                      rows={2}
                      className="text-[11px] font-mono bg-background"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={extracting || !refSlabInput.trim()}
                      onClick={() => void handleExtractReferenceSlab()}
                      className="sm:self-start shrink-0 cursor-pointer"
                    >
                      {extracting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 mr-1" />
                      )}
                      Extrair
                    </Button>
                  </div>
                  {extractError && (
                    <p className="text-[11px] text-destructive">
                      {extractError}
                    </p>
                  )}
                </div>

                {extractedAssets.length > 0 && (
                  <div className="space-y-1.5 rounded-md border bg-background p-2 max-h-44 overflow-y-auto">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {extractedAssets.length} peça(s) encontrada(s) no Slab:
                    </p>
                    {extractedAssets.map((item) => (
                      <div
                        key={item.uuid}
                        className="flex flex-wrap items-center justify-between gap-2 border-t pt-1.5 first:border-t-0 first:pt-0"
                      >
                        <div className="min-w-0">
                          <code className="text-[10px] font-mono break-all">
                            {item.uuid}
                          </code>
                          <p className="text-[10px] text-muted-foreground">
                            {item.count}× • y={item.minY}
                            {item.maxY !== item.minY ? `..${item.maxY}` : ""} •
                            rot: {item.rotations.join("°, ")}°
                          </p>
                        </div>
                        <Select
                          onValueChange={(role) => {
                            handleUpdateOverride(
                              role as TaleSpireAssetRole,
                              item.uuid,
                            );
                            toast.success("UUID aplicado ao slot!");
                          }}
                        >
                          <SelectTrigger className="h-7 w-32 text-[11px]">
                            <SelectValue placeholder="Usar como..." />
                          </SelectTrigger>
                          <SelectContent>
                            {TALESPIRE_ASSET_SLOTS.map((slot) => (
                              <SelectItem key={slot.role} value={slot.role}>
                                {slot.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                )}

                {/* Slots de UUID atuais */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      UUIDs ativos do tileset
                    </span>
                    {customOverrideCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleResetOverrides}
                        className="h-6 px-2 text-[11px] cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Restaurar padrão
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TALESPIRE_ASSET_SLOTS.map((slot) => {
                      const currentVal =
                        assetOverrides[slot.role] ??
                        activePreset.assets[slot.role] ??
                        "";
                      const invalid =
                        Boolean(assetOverrides[slot.role]) &&
                        !isValidUuid(assetOverrides[slot.role] ?? "");
                      return (
                        <div key={slot.role} className="space-y-0.5">
                          <Label
                            htmlFor={`ts-slot-${slot.role}`}
                            className="text-[11px]"
                          >
                            {slot.label}
                          </Label>
                          <Input
                            id={`ts-slot-${slot.role}`}
                            value={currentVal}
                            placeholder={
                              slot.optional ? "Opcional (usa 1×1)" : undefined
                            }
                            onChange={(e) =>
                              handleUpdateOverride(slot.role, e.target.value)
                            }
                            className={`h-7 text-[11px] font-mono bg-background ${
                              invalid ? "border-destructive" : ""
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 sm:items-center sm:justify-between pt-2">
          <p className="text-[11px] text-muted-foreground">
            Cole diretamente no tabuleiro do TaleSpire com{" "}
            <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
              Ctrl+V
            </kbd>
            .
          </p>
          <div className="flex items-center gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Fechar
            </Button>
            <Button
              type="button"
              disabled={generating || !result?.slab}
              onClick={() => void handleCopySlab()}
              className="gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Slab Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Slab
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
