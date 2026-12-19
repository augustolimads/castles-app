"use client";

import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Skull,
  Upload,
} from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fetchCompendiumApi } from "../data/client-fetch";
import { useCompendiumStore } from "../data/compendium-store";
import { useIsAdmin } from "../data/use-compendium-catalog";
import {
  chunkMonsterImportItems,
  MONSTER_IMPORT_BATCH_SIZE,
  MONSTER_IMPORT_TEMPLATE_JSON,
  normalizeMonsterLookupKey,
  parseMonsterImportJson,
} from "../domain/monster-import";

interface ImportMonstersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface BatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdTraitsCount: number;
  totalProcessed: number;
  error?: string;
}

export function ImportMonstersModal({
  open,
  onOpenChange,
}: ImportMonstersModalProps) {
  const { isAdmin } = useIsAdmin();
  const entities = useCompendiumStore((state) => state.entities);
  const syncNow = useCompendiumStore((state) => state.syncNow);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [jsonText, setJsonText] = useState("");
  const [selectedScope, setSelectedScope] = useState<"global" | "user">(
    "global",
  );
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<{
    currentBatch: number;
    totalBatches: number;
    processedMonsters: number;
    totalMonsters: number;
  } | null>(null);

  const effectiveScope: "global" | "user" = isAdmin ? selectedScope : "user";

  const parsedResult = useMemo(() => {
    if (!jsonText.trim()) return null;
    return parseMonsterImportJson(jsonText);
  }, [jsonText]);

  const previewStats = useMemo(() => {
    if (!parsedResult || !parsedResult.ok) return null;

    const existingMonstersById = new Set<string>();
    const existingMonstersByName = new Set<string>();
    const existingAbilitiesById = new Set<string>();
    const existingAbilitiesByName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "monstros" && entity.scope === effectiveScope) {
        existingMonstersById.add(entity.id);
        const key = normalizeMonsterLookupKey(entity.name);
        if (key) existingMonstersByName.add(key);
      } else if (entity.category === "habilidades") {
        existingAbilitiesById.add(entity.id);
        const key = normalizeMonsterLookupKey(entity.name);
        if (key) existingAbilitiesByName.add(key);
      }
    }

    let newCount = 0;
    let updateCount = 0;
    const newTraitKeys = new Set<string>();
    const seenNewMonsterNames = new Set<string>();

    for (const item of parsedResult.monsters) {
      const nameKey = normalizeMonsterLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingMonstersById.has(item.id) : false) ||
        (nameKey ? existingMonstersByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewMonsterNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewMonsterNames.add(nameKey);
      }

      for (const trait of item.traits) {
        if (existingAbilitiesById.has(trait)) continue;
        const traitKey = normalizeMonsterLookupKey(trait);
        if (traitKey && !existingAbilitiesByName.has(traitKey)) {
          newTraitKeys.add(traitKey);
        }
      }
    }

    const batches = chunkMonsterImportItems(
      parsedResult.monsters,
      MONSTER_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedResult.monsters.length +
      newTraitKeys.size +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedResult.monsters.length,
      newCount,
      updateCount,
      newTraitsCount: newTraitKeys.size,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedResult, entities, effectiveScope]);

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target?.result ?? "");
      setJsonText(content);
      toast.success(`Arquivo "${file.name}" carregado.`);
    };
    reader.onerror = () => {
      toast.error("Não foi possível ler o arquivo selecionado.");
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(MONSTER_IMPORT_TEMPLATE_JSON);
      toast.success("Modelo JSON de monstros copiado!");
    } catch {
      toast.error("Não foi possível copiar o modelo JSON.");
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([MONSTER_IMPORT_TEMPLATE_JSON], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modelo-monstros-compendium.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!parsedResult || !parsedResult.ok) return;

    const batches = chunkMonsterImportItems(
      parsedResult.monsters,
      MONSTER_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedMonsters: 0,
      totalMonsters: parsedResult.monsters.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalTraitsCreated = 0;
    let processedMonsters = 0;

    try {
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedMonsters,
          totalMonsters: parsedResult.monsters.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-monsters",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              monsters: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as BatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        totalTraitsCreated += data.createdTraitsCount;
        processedMonsters += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedMonsters,
          totalMonsters: parsedResult.monsters.length,
        });
      }

      await syncNow({ forcePull: true });

      toast.success("Importação de monstros concluída!", {
        description: `${totalCreated} criados, ${totalUpdated} atualizados e ${totalTraitsCreated} novas habilidades criadas.`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportMonstersModal] Erro na importação:", error);
      if (processedMonsters > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação dos monstros.",
        {
          description:
            processedMonsters > 0
              ? `${processedMonsters} de ${parsedResult.monsters.length} monstros já haviam sido salvos antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const progressPercent =
    progress && progress.totalMonsters > 0
      ? Math.round((progress.processedMonsters / progress.totalMonsters) * 100)
      : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isImporting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-primary" />
            Importar Monstros (JSON)
          </DialogTitle>
          <DialogDescription>
            Importe monstros em lote no formato estrito do Compendium. Monstros
            com mesmo <code className="font-mono text-xs">id</code> ou{" "}
            <code className="font-mono text-xs">name</code> são atualizados
            (upsert) e habilidades novas em{" "}
            <code className="font-mono text-xs">traits</code> são criadas
            automaticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Ações de arquivo e modelo */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Carregar arquivo .json
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isImporting}
                onClick={() => void handleCopyTemplate()}
                className="gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar modelo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isImporting}
                onClick={handleDownloadTemplate}
                className="gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar modelo
              </Button>
            </div>

            {isAdmin ? (
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="import-monster-scope"
                  className="text-xs text-muted-foreground"
                >
                  Destino:
                </Label>
                <Select
                  value={selectedScope}
                  disabled={isImporting}
                  onValueChange={(value) =>
                    setSelectedScope(value as "global" | "user")
                  }
                >
                  <SelectTrigger
                    id="import-monster-scope"
                    className="h-8 w-36 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="global">Global (todos)</SelectItem>
                    <SelectItem value="user">Pessoal (conta)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <Badge variant="secondary" className="text-xs">
                Destino: Pessoal
              </Badge>
            )}
          </div>

          {/* Textarea JSON */}
          <div className="space-y-1.5">
            <Label htmlFor="monster-import-json" className="text-xs">
              Conteúdo JSON (array de monstros{" "}
              <code className="font-mono">[...]</code> ou{" "}
              <code className="font-mono">{`{ "monsters": [...] }`}</code>)
            </Label>
            <Textarea
              id="monster-import-json"
              value={jsonText}
              disabled={isImporting}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder='[{"name": "Ciclope", "level": 9, "ac": 15, "hp": 45, "savingThrow": "físico", ...}]'
              className="min-h-44 font-mono text-xs"
              spellCheck={false}
            />
          </div>

          {/* Erros de validação */}
          {parsedResult && !parsedResult.ok && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 space-y-1.5 text-xs text-destructive">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {parsedResult.errors.length}{" "}
                  {parsedResult.errors.length === 1
                    ? "erro encontrado"
                    : "erros encontrados"}{" "}
                  na validação
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 max-h-36 overflow-y-auto">
                {parsedResult.errors.slice(0, 12).map((err) => (
                  <li key={`${err.index}-${err.message}`}>{err.message}</li>
                ))}
                {parsedResult.errors.length > 12 && (
                  <li>
                    ... e mais {parsedResult.errors.length - 12} erros. Corrija
                    os itens acima para importar.
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Preview de importação válida */}
          {parsedResult?.ok && previewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {previewStats.total}{" "}
                    {previewStats.total === 1
                      ? "monstro pronto"
                      : "monstros prontos"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {previewStats.batchCount}{" "}
                  {previewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {previewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {previewStats.newCount} novos
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {previewStats.updateCount} atualizações (upsert)
                </Badge>
                {previewStats.newTraitsCount > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    +{previewStats.newTraitsCount} novas habilidades
                  </Badge>
                )}
              </div>

              {parsedResult.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedResult.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedResult.monsters.slice(0, 8).map((m, idx) => (
                  <Badge
                    key={`${m.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Skull className="h-3 w-3 text-muted-foreground" />
                    <span>{m.name}</span>
                    <span className="text-muted-foreground font-mono">
                      DV {m.level} · CA {m.ac} · PV {m.hp}
                    </span>
                  </Badge>
                ))}
                {parsedResult.monsters.length > 8 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedResult.monsters.length - 8} monstros
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Barra de progresso por lote */}
          {isImporting && progress && (
            <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium tabular-nums">
                <span>
                  Enviando lote {progress.currentBatch} de{" "}
                  {progress.totalBatches}...
                </span>
                <span>
                  {progress.processedMonsters}/{progress.totalMonsters} (
                  {progressPercent}%)
                </span>
              </div>
              <Progress value={progressPercent} />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isImporting}
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={isImporting || !parsedResult?.ok}
            onClick={() => void handleImport()}
            className="gap-1.5 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {isImporting
              ? "Importando..."
              : previewStats
                ? `Importar ${previewStats.total} ${previewStats.total === 1 ? "monstro" : "monstros"}`
                : "Importar Monstros"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
