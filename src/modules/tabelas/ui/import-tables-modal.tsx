"use client";

import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Table2,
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
import { Textarea } from "@/components/ui/textarea";
import { useRollTablesStore } from "../data/roll-tables-store";
import {
  normalizeTableLookupKey,
  parseTableImportJson,
  TABLE_IMPORT_TEMPLATE_JSON,
} from "../domain/table-import";

interface ImportTablesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ImportTablesModal({
  open,
  onOpenChange,
}: ImportTablesModalProps) {
  const tablesMap = useRollTablesStore((state) => state.tables);
  const importTablesBatch = useRollTablesStore(
    (state) => state.importTablesBatch,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [jsonText, setJsonText] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  const parsedResult = useMemo(() => {
    if (!jsonText.trim()) return null;
    return parseTableImportJson(jsonText);
  }, [jsonText]);

  const previewStats = useMemo(() => {
    if (!parsedResult || !parsedResult.ok) return null;

    const existingIds = new Set<string>();
    const existingNames = new Set<string>();

    for (const table of Object.values(tablesMap)) {
      existingIds.add(table.id);
      const key = normalizeTableLookupKey(table.name);
      if (key) existingNames.add(key);
    }

    const batchIds = new Set<string>();
    const batchNames = new Set<string>();
    for (const item of parsedResult.tables) {
      if (item.id) batchIds.add(item.id);
      const key = normalizeTableLookupKey(item.name);
      if (key) batchNames.add(key);
    }

    let newCount = 0;
    let updateCount = 0;
    let totalRows = 0;
    let linkedSubTables = 0;
    let unresolvedLinks = 0;
    const seenNewNames = new Set<string>();

    for (const item of parsedResult.tables) {
      const nameKey = normalizeTableLookupKey(item.name);
      const exists =
        (item.id ? existingIds.has(item.id) : false) ||
        (nameKey ? existingNames.has(nameKey) : false);

      if (exists) {
        updateCount += 1;
      } else if (!nameKey || !seenNewNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewNames.add(nameKey);
      }

      totalRows += item.rows.length;

      for (const row of item.rows) {
        if (row.type === "table") {
          const hasIdTarget = Boolean(
            row.targetTableId &&
              (existingIds.has(row.targetTableId) ||
                batchIds.has(row.targetTableId)),
          );
          const targetKey = row.targetTableName
            ? normalizeTableLookupKey(row.targetTableName)
            : "";
          const hasNameTarget = Boolean(
            targetKey &&
              (existingNames.has(targetKey) || batchNames.has(targetKey)),
          );

          if (hasIdTarget || hasNameTarget) {
            linkedSubTables += 1;
          } else {
            unresolvedLinks += 1;
          }
        }
      }
    }

    return {
      total: parsedResult.tables.length,
      newCount,
      updateCount,
      totalRows,
      linkedSubTables,
      unresolvedLinks,
    };
  }, [parsedResult, tablesMap]);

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
      await navigator.clipboard.writeText(TABLE_IMPORT_TEMPLATE_JSON);
      toast.success("Modelo JSON de tabelas copiado!");
    } catch {
      toast.error("Não foi possível copiar o modelo JSON.");
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([TABLE_IMPORT_TEMPLATE_JSON], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modelo-tabelas-rolagem.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!parsedResult || !parsedResult.ok) return;

    setIsImporting(true);
    try {
      const result = importTablesBatch(parsedResult.tables);
      toast.success("Importação de tabelas concluída!", {
        description: `${result.createdCount} ${result.createdCount === 1 ? "criada" : "criadas"}, ${result.updatedCount} ${result.updatedCount === 1 ? "atualizada" : "atualizadas"}${result.unresolvedLinks > 0 ? ` (${result.unresolvedLinks} sub-tabela(s) sem vínculo encontrado)` : ""}.`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportTablesModal] Erro na importação:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação das tabelas.",
      );
    } finally {
      setIsImporting(false);
    }
  };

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
            Importar Tabelas (JSON)
          </DialogTitle>
          <DialogDescription>
            Importe tabelas de rolagem em lote. Tabelas com mesmo{" "}
            <code className="font-mono text-xs">id</code> ou{" "}
            <code className="font-mono text-xs">name</code> são atualizadas
            (upsert). Linhas do tipo{" "}
            <code className="font-mono text-xs">table</code> podem referenciar
            outra tabela por{" "}
            <code className="font-mono text-xs">targetTableName</code> ou{" "}
            <code className="font-mono text-xs">targetTableId</code>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Ações de arquivo e modelo */}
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

          {/* Textarea JSON */}
          <div className="space-y-1.5">
            <Label htmlFor="table-import-json" className="text-xs">
              Conteúdo JSON (array de tabelas{" "}
              <code className="font-mono">[...]</code> ou{" "}
              <code className="font-mono">{`{ "tables": [...] }`}</code>)
            </Label>
            <Textarea
              id="table-import-json"
              value={jsonText}
              disabled={isImporting}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder='[{"name": "Insanidade", "formula": "1d4", "rows": [{"rangeMin": 1, "rangeMax": 1, "text": "Delírio"}]}]'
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
                      ? "tabela pronta"
                      : "tabelas prontas"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {previewStats.totalRows}{" "}
                  {previewStats.totalRows === 1 ? "linha" : "linhas"} no total
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {previewStats.newCount}{" "}
                  {previewStats.newCount === 1 ? "nova" : "novas"}
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {previewStats.updateCount}{" "}
                  {previewStats.updateCount === 1
                    ? "atualização"
                    : "atualizações"}{" "}
                  (upsert)
                </Badge>
                {previewStats.linkedSubTables > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    {previewStats.linkedSubTables}{" "}
                    {previewStats.linkedSubTables === 1
                      ? "sub-tabela vinculada"
                      : "sub-tabelas vinculadas"}
                  </Badge>
                )}
              </div>

              {(parsedResult.warnings.length > 0 ||
                previewStats.unresolvedLinks > 0) && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedResult.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                  {previewStats.unresolvedLinks > 0 && (
                    <p>
                      {previewStats.unresolvedLinks}{" "}
                      {previewStats.unresolvedLinks === 1
                        ? "linha de sub-tabela aponta"
                        : "linhas de sub-tabela apontam"}{" "}
                      para uma tabela ainda não encontrada (você poderá vincular
                      depois na edição).
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedResult.tables.slice(0, 8).map((tbl, idx) => (
                  <Badge
                    key={`${tbl.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Table2 className="h-3 w-3 text-muted-foreground" />
                    <span>{tbl.name}</span>
                    <span className="text-muted-foreground font-mono">
                      {tbl.formula} · {tbl.rows.length}{" "}
                      {tbl.rows.length === 1 ? "linha" : "linhas"}
                    </span>
                  </Badge>
                ))}
                {parsedResult.tables.length > 8 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedResult.tables.length - 8} tabelas
                  </Badge>
                )}
              </div>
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
            onClick={handleImport}
            className="gap-1.5 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {isImporting
              ? "Importando..."
              : previewStats
                ? `Importar ${previewStats.total} ${previewStats.total === 1 ? "tabela" : "tabelas"}`
                : "Importar Tabelas"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
