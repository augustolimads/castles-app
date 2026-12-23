"use client";

import { AlertTriangle, FileJson, FileUp, Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DUNGEON_THEME_LIST } from "../domain/themes";
import type { DungeonMap, DungeonThemeId } from "../domain/types";
import {
  convertWatabouToDungeonMap,
  isWatabouDungeonJson,
  type WatabouImportResult,
} from "../talespire/watabou-importer";

interface ImportWatabouModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (mapData: Partial<DungeonMap>) => void;
}

export function ImportWatabouModal({
  open,
  onOpenChange,
  onImport,
}: ImportWatabouModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawJson, setRawJson] = useState("");
  const [theme, setTheme] = useState<DungeonThemeId>("crosshatch");

  const parsedPreview = useMemo<{
    result: WatabouImportResult | null;
    error: string | null;
  }>(() => {
    const trimmed = rawJson.trim();
    if (!trimmed) return { result: null, error: null };
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!isWatabouDungeonJson(parsed)) {
        return {
          result: null,
          error:
            "Este JSON não parece ser do Watabou One Page Dungeon (campo 'rects' não encontrado).",
        };
      }
      const converted = convertWatabouToDungeonMap(parsed, { theme });
      return { result: converted, error: null };
    } catch (err) {
      return {
        result: null,
        error:
          err instanceof Error
            ? `JSON inválido: ${err.message}`
            : "JSON inválido.",
      };
    }
  }, [rawJson, theme]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJson(text);
    } catch {
      toast.error("Não foi possível ler o arquivo selecionado.");
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirm = () => {
    if (!parsedPreview.result) return;
    onImport(parsedPreview.result.mapData);
    setRawJson("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Importar Watabou One Page Dungeon
          </DialogTitle>
          <DialogDescription>
            Suba ou cole o arquivo <code>.json</code> exportado pelo Watabou
            para convertê-lo em um mapa 2D editável no <code>/dungeon</code> (e
            pronto para exportar ao TaleSpire).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleFileChange(e)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                className="gap-1.5 cursor-pointer"
              >
                <FileUp className="h-4 w-4" />
                Selecionar arquivo .json
              </Button>
              {rawJson.trim() && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRawJson("")}
                  className="text-xs cursor-pointer"
                >
                  Limpar
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Label htmlFor="watabou-theme" className="text-xs">
                Tema:
              </Label>
              <Select
                value={theme}
                onValueChange={(v) => setTheme(v as DungeonThemeId)}
              >
                <SelectTrigger id="watabou-theme" className="h-8 w-36 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DUNGEON_THEME_LIST.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="watabou-json" className="text-xs">
              Ou cole o conteúdo do JSON do Watabou
            </Label>
            <Textarea
              id="watabou-json"
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              placeholder='{"version":"1.2.7","title":"...","rects":[...],"doors":[...]}'
              rows={6}
              className="font-mono text-[11px] bg-background"
            />
          </div>

          {parsedPreview.error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{parsedPreview.error}</span>
            </div>
          )}

          {parsedPreview.result && (
            <div className="rounded-lg border bg-card p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5 truncate">
                  <FileJson className="h-4 w-4 text-primary shrink-0" />
                  <span className="truncate">
                    {parsedPreview.result.summary.title}
                  </span>
                </span>
                <Badge variant="secondary" className="shrink-0 tabular-nums">
                  {parsedPreview.result.summary.width} ×{" "}
                  {parsedPreview.result.summary.height} qd (10ft)
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <Badge variant="outline">
                  {parsedPreview.result.summary.rectCount} salas/trechos
                </Badge>
                <Badge variant="outline">
                  {parsedPreview.result.summary.doorCount} portas/arcos/escadas
                </Badge>
                {parsedPreview.result.summary.columnCount > 0 && (
                  <Badge variant="outline">
                    {parsedPreview.result.summary.columnCount} colunas
                  </Badge>
                )}
                {parsedPreview.result.summary.waterCount > 0 && (
                  <Badge variant="outline">
                    {parsedPreview.result.summary.waterCount} água
                  </Badge>
                )}
                {parsedPreview.result.summary.noteCount > 0 && (
                  <Badge variant="outline">
                    {parsedPreview.result.summary.noteCount} notas (Só Mestre)
                  </Badge>
                )}
              </div>
              {parsedPreview.result.summary.clipped && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Masmorra maior que o limite do grid (
                  {parsedPreview.result.summary.width}×
                  {parsedPreview.result.summary.height}): bordas excedentes
                  foram ajustadas.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!parsedPreview.result}
            onClick={handleConfirm}
            className="cursor-pointer"
          >
            Importar e Abrir Editor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
