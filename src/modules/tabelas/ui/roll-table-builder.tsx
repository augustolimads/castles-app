"use client";

import {
  ArrowLeft,
  Copy,
  Dices,
  Lock,
  LockOpen,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { IconPickerButton } from "@/components/icon-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useConfig } from "@/hooks/use-config";
import { cn } from "@/lib/utils";
import { useRollLogStore } from "@/modules/rolagens/data/roll-log-store";
import {
  formatRollGroupBreakdown,
  parseRollFormula,
} from "@/modules/rolagens/domain/dice-engine";
import {
  sendRollToTaleSpire,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";
import { useRollTablesStore } from "../data/roll-tables-store";
import {
  balanceRowRanges,
  type DrawnTableResult,
  getFormulaMaxTotal,
  getFormulaMinTotal,
  resolveTableWithExternalTotal,
  rollOnTable,
} from "../domain/table-engine";
import {
  generateRollTableRowId,
  parseTableTagsInput,
  type RollTable,
  type RollTableRow,
  type RollTableRowType,
} from "../domain/types";

interface RollTableBuilderProps {
  mode: "create" | "edit";
  initialTable?: RollTable;
}

function createInitialRows(): RollTableRow[] {
  return [
    {
      id: generateRollTableRowId(),
      type: "text",
      text: "",
      weight: 1,
      rangeMin: 1,
      rangeMax: 1,
      drawn: false,
    },
    {
      id: generateRollTableRowId(),
      type: "text",
      text: "",
      weight: 1,
      rangeMin: 2,
      rangeMax: 2,
      drawn: false,
    },
  ];
}

function DrawnResultCard({
  result,
  depth = 0,
}: {
  result: DrawnTableResult;
  depth?: number;
}) {
  const firstGroup = result.rollEntry.groups[0];
  const breakdown = firstGroup ? formatRollGroupBreakdown(firstGroup) : "";

  return (
    <div
      className={cn(
        "rounded-lg border p-3.5 space-y-2",
        depth === 0
          ? "border-primary/40 bg-primary/5"
          : "border-border bg-card ml-3 mt-2",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Dices className="h-4 w-4 text-primary shrink-0" />
          <span className="text-xs font-semibold truncate">
            {depth === 0
              ? "Resultado da Rolagem"
              : `Sub-tabela: ${result.tableName}`}
          </span>
          <Badge variant="secondary" className="font-mono text-[11px]">
            {result.formula}
          </Badge>
          {breakdown && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {breakdown}
            </span>
          )}
        </div>
        <Badge className="font-mono text-sm font-bold tabular-nums px-2.5">
          {result.total}
        </Badge>
      </div>

      {result.matchedRows.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Nenhuma linha corresponde ao resultado{" "}
          <strong className="text-foreground">{result.total}</strong>. Verifique
          os intervalos da tabela.
        </p>
      ) : (
        <div className="space-y-1.5">
          {result.matchedRows.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"
            >
              <Badge
                variant="outline"
                className="font-mono text-[11px] tabular-nums shrink-0"
              >
                {row.rangeMin === row.rangeMax
                  ? row.rangeMin
                  : `${row.rangeMin}–${row.rangeMax}`}
              </Badge>
              <span className="font-medium">
                {row.text.trim() || "(Resultado sem texto)"}
              </span>
            </div>
          ))}
        </div>
      )}

      {result.nestedResults.map((nested) => (
        <DrawnResultCard
          key={`${nested.tableId}-${nested.rollEntry.id}`}
          result={nested}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

export function RollTableBuilder({
  mode,
  initialTable,
}: RollTableBuilderProps) {
  const router = useRouter();
  const tablesMap = useRollTablesStore((state) => state.tables);
  const createTable = useRollTablesStore((state) => state.createTable);
  const updateTable = useRollTablesStore((state) => state.updateTable);
  const duplicateTable = useRollTablesStore((state) => state.duplicateTable);
  const deleteTable = useRollTablesStore((state) => state.deleteTable);
  const markRowsDrawn = useRollTablesStore((state) => state.markRowsDrawn);
  const resetDrawnRows = useRollTablesStore((state) => state.resetDrawnRows);
  const addRollLogEntry = useRollLogStore((state) => state.addEntry);

  const [name, setName] = useState(initialTable?.name ?? "");
  const [description, setDescription] = useState(
    initialTable?.description ?? "",
  );
  const [thumbnail, setThumbnail] = useState(initialTable?.thumbnail ?? "");
  const [tagsInput, setTagsInput] = useState(
    initialTable?.tags.join(", ") ?? "",
  );
  const [formula, setFormula] = useState(initialTable?.formula ?? "1d6");
  const [drawWithReplacement, setDrawWithReplacement] = useState(
    initialTable?.drawWithReplacement ?? true,
  );
  const [displayRollToLog, setDisplayRollToLog] = useState(
    initialTable?.displayRollToLog ?? true,
  );
  const [rows, setRows] = useState<RollTableRow[]>(
    initialTable?.rows.length ? initialTable.rows : createInitialRows(),
  );
  const [lastDrawn, setLastDrawn] = useState<DrawnTableResult | null>(null);

  const parsedTags = useMemo(() => parseTableTagsInput(tagsInput), [tagsInput]);
  const formulaValidation = useMemo(() => parseRollFormula(formula), [formula]);
  const formulaMin = useMemo(() => getFormulaMinTotal(formula), [formula]);
  const formulaMax = useMemo(() => getFormulaMaxTotal(formula), [formula]);

  const otherTables = useMemo(
    () =>
      Object.values(tablesMap)
        .filter((t) => t.id !== initialTable?.id)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [tablesMap, initialTable?.id],
  );

  const matchedRowIdSet = useMemo(
    () => new Set(lastDrawn?.matchedRows.map((r) => r.id) ?? []),
    [lastDrawn],
  );

  const drawnCount = useMemo(() => rows.filter((r) => r.drawn).length, [rows]);

  const handleAddRow = () => {
    const lastRow = rows[rows.length - 1];
    const nextStart = lastRow ? lastRow.rangeMax + 1 : (formulaMin ?? 1);
    setRows((prev) => [
      ...prev,
      {
        id: generateRollTableRowId(),
        type: "text",
        text: "",
        weight: 1,
        rangeMin: nextStart,
        rangeMax: nextStart,
        drawn: false,
      },
    ]);
  };

  const handleUpdateRow = (rowId: string, patch: Partial<RollTableRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row)),
    );
  };

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleBalanceRanges = () => {
    if (rows.length === 0) return;
    const { rows: balanced } = balanceRowRanges(rows, formula);
    setRows(balanced);
    const minVal = balanced[0]?.rangeMin ?? 1;
    const maxVal = balanced[balanced.length - 1]?.rangeMax ?? 1;
    toast.success(
      `Intervalos recalculados pelos pesos (${minVal} a ${maxVal}).`,
    );
  };

  const buildDraftTable = (): RollTable => {
    const now = new Date().toISOString();
    return {
      id: initialTable?.id ?? "draft-table",
      name: name.trim() || "Nova Tabela",
      description: description.trim(),
      thumbnail: thumbnail.trim(),
      tags: parsedTags,
      formula: formula.trim() || "1d6",
      drawWithReplacement,
      displayRollToLog,
      rows,
      createdAt: initialTable?.createdAt ?? now,
      updatedAt: now,
    };
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Informe um nome para a tabela.");
      return;
    }
    if (!formulaValidation.ok) {
      toast.error(`Fórmula inválida: ${formulaValidation.error}`);
      return;
    }
    if (rows.length === 0) {
      toast.error("Adicione pelo menos uma linha na tabela.");
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      thumbnail: thumbnail.trim(),
      tags: parsedTags,
      formula: formula.trim(),
      drawWithReplacement,
      displayRollToLog,
      rows,
    };

    if (mode === "create") {
      const created = createTable(payload);
      toast.success("Tabela criada com sucesso!");
      router.push(`/tabelas/${created.id}`);
    } else if (initialTable) {
      updateTable(initialTable.id, payload);
      toast.success("Tabela atualizada!");
    }
  };

  const handleReset = () => {
    setRows((prev) => prev.map((row) => ({ ...row, drawn: false })));
    setLastDrawn(null);
    if (mode === "edit" && initialTable) {
      resetDrawnRows(initialTable.id);
    }
    toast.success("Resultados sorteados resetados!");
  };

  const handleRoll = () => {
    const draft = buildDraftTable();
    const { enableTaleSpireSymbiote } = useConfig.getState();
    const { hasDiceApi } = useTaleSpireRuntimeStore.getState();
    const formulaToRoll =
      draft.formula.trim() || `1d${Math.max(2, draft.rows.length)}`;

    const applyExecution = (
      execution: ReturnType<typeof rollOnTable>,
      addToLog: boolean,
    ) => {
      if (!execution.ok) {
        toast.error(execution.error);
        return;
      }

      setLastDrawn(execution.result);

      if (execution.drawnRowIds.length > 0) {
        const drawnSet = new Set(execution.drawnRowIds);
        setRows((prev) =>
          prev.map((row) =>
            drawnSet.has(row.id) ? { ...row, drawn: true } : row,
          ),
        );
        if (mode === "edit" && initialTable) {
          markRowsDrawn(initialTable.id, execution.drawnRowIds, true);
        }
      }

      if (addToLog && displayRollToLog) {
        addRollLogEntry(execution.result.rollEntry);
      }
    };

    if (enableTaleSpireSymbiote) {
      if (hasDiceApi) {
        void sendRollToTaleSpire({
          formula: formulaToRoll,
          label: draft.name,
          onResolved: (total) => {
            const resolved = resolveTableWithExternalTotal(
              draft,
              total,
              tablesMap,
            );
            applyExecution(resolved, false);
          },
        }).then((res) => {
          if (res.dispatched) {
            toast.info(`Role os dados no TaleSpire para "${draft.name}"`, {
              description: formulaToRoll,
            });
          } else {
            toast.warning(`Rolagem local em "${draft.name}"`, {
              description: res.error,
            });
            applyExecution(rollOnTable(draft, tablesMap), true);
          }
        });
        return;
      }

      void sendRollToTaleSpire({
        formula: formulaToRoll,
        label: draft.name,
      }).then((res) => {
        if (res.dispatched) {
          toast.success(`Rolagem enviada ao TaleSpire (${draft.name})`, {
            description: res.deeplink,
          });
        }
      });
    }

    applyExecution(rollOnTable(draft, tablesMap), true);
  };

  const handleDuplicate = () => {
    if (!initialTable) return;
    const copy = duplicateTable(initialTable.id);
    if (copy) {
      toast.success("Tabela duplicada!");
      router.push(`/tabelas/${copy.id}`);
    }
  };

  const handleDelete = () => {
    if (!initialTable) return;
    if (
      !window.confirm(
        `Deseja excluir permanentemente a tabela "${initialTable.name}"?`,
      )
    ) {
      return;
    }
    deleteTable(initialTable.id);
    toast.success("Tabela excluída.");
    router.push("/tabelas");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pt-3 md:pt-5 pb-12">
      {/* Topo com voltar e ações da tabela */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="lg:hidden" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.push("/tabelas")}
            className="gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para Tabelas
          </Button>
        </div>

        {mode === "edit" && initialTable && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDuplicate}
              className="gap-1.5 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDelete}
              className="gap-1.5 text-destructive hover:text-destructive cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </Button>
          </div>
        )}
      </div>

      {/* Container principal estilo Table Configuration */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        {/* Barra superior de título */}
        <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Dices className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
              {mode === "create"
                ? "Nova Tabela de Rolagem"
                : `Configuração da Tabela: ${name || initialTable?.name || ""}`}
            </span>
          </div>
          {drawnCount > 0 && (
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {drawnCount}/{rows.length} sorteados
            </Badge>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {/* Ícone + Nome + Tags */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative h-16 w-16 rounded-lg border bg-muted/60 flex items-center justify-center overflow-hidden">
                {thumbnail ? (
                  <>
                    <Image
                      src={thumbnail}
                      alt={`Ícone de ${name || "tabela"}`}
                      width={64}
                      height={64}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setThumbnail("")}
                      className="absolute right-0.5 top-0.5 rounded-full bg-background/85 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Remover ícone"
                      title="Remover ícone"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                ) : (
                  <Dices className="h-7 w-7 text-muted-foreground/70" />
                )}
              </div>
              <IconPickerButton
                value={thumbnail}
                onSelect={setThumbnail}
                modalTitle="Escolher ícone da tabela"
                size="icon"
              />
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="space-y-1">
                <Label
                  htmlFor="table-name"
                  className="text-xs text-muted-foreground"
                >
                  Nome da Tabela
                </Label>
                <Input
                  id="table-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Teste de Reação, Encontros na Floresta..."
                  className="h-11 text-base font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="table-tags"
                  className="text-xs text-muted-foreground"
                >
                  Tags (separadas por vírgula)
                </Label>
                <Input
                  id="table-tags"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Ex.: reação, encontro, masmorra, tesouro"
                  className="h-9 text-sm"
                />
                {parsedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {parsedTags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="text-[11px]"
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Descrição da tabela */}
          <div className="space-y-1.5">
            <Label htmlFor="table-description" className="text-xs font-medium">
              Descrição da Tabela
            </Label>
            <Textarea
              id="table-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notas de uso, modificadores aplicáveis ou contexto para o Mestre..."
              rows={3}
              className="resize-y text-sm"
            />
          </div>

          {/* Configurações da fórmula e checkboxes */}
          <div className="rounded-lg border bg-muted/25 p-3.5 space-y-3">
            <div className="grid sm:grid-cols-[200px_minmax(0,1fr)] items-center gap-2">
              <Label htmlFor="table-formula" className="text-sm font-medium">
                Fórmula da Tabela
              </Label>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Input
                    id="table-formula"
                    value={formula}
                    onChange={(e) => setFormula(e.target.value)}
                    placeholder="Ex.: 2d6, 1d20, 1d100"
                    className="font-mono h-9 bg-background"
                  />
                  {formulaValidation.ok &&
                    formulaMin !== null &&
                    formulaMax !== null && (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs tabular-nums shrink-0"
                        title="Intervalo possível da fórmula"
                      >
                        {formulaMin}–{formulaMax}
                      </Badge>
                    )}
                </div>
                {!formulaValidation.ok && (
                  <p className="text-xs text-destructive">
                    {formulaValidation.error}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t pt-2.5">
              <Label
                htmlFor="table-draw-replacement"
                className="text-sm font-normal cursor-pointer"
              >
                Rolar com reposição{" "}
                <span className="text-xs text-muted-foreground">
                  (desmarque para não repetir itens já sorteados)
                </span>
              </Label>
              <Checkbox
                id="table-draw-replacement"
                checked={drawWithReplacement}
                onCheckedChange={(checked) =>
                  setDrawWithReplacement(checked === true)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t pt-2.5">
              <Label
                htmlFor="table-display-log"
                className="text-sm font-normal cursor-pointer"
              >
                Registrar rolagem no Log de Rolagens{" "}
                <span className="text-xs text-muted-foreground">
                  (exibe no histórico da sessão)
                </span>
              </Label>
              <Checkbox
                id="table-display-log"
                checked={displayRollToLog}
                onCheckedChange={(checked) =>
                  setDisplayRollToLog(checked === true)
                }
              />
            </div>
          </div>

          {/* Resultado da última rolagem */}
          {lastDrawn && <DrawnResultCard result={lastDrawn} />}

          {/* Grade de Resultados (estilo Foundry RollTable) */}
          <div className="rounded-lg border overflow-hidden">
            {/* Cabeçalho da grade */}
            <div className="grid grid-cols-[auto_1fr_auto] md:grid-cols-[40px_116px_minmax(0,1fr)_76px_142px_68px] items-center gap-2 bg-muted px-3 py-2 text-xs font-semibold border-b">
              <div className="flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleAddRow}
                  className="h-7 w-7 cursor-pointer"
                  title="Adicionar nova linha"
                  aria-label="Adicionar nova linha"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <span className="hidden md:block">Tipo</span>
              <span>Detalhes do Resultado</span>
              <span className="hidden md:block text-center">Peso</span>
              <span className="hidden md:block text-center">Intervalo</span>
              <div className="flex items-center justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleBalanceRanges}
                  className="h-7 w-7 cursor-pointer"
                  title="Recalcular intervalos automaticamente a partir dos pesos"
                  aria-label="Recalcular intervalos pelos pesos"
                >
                  <Scale className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Linhas da tabela */}
            {rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground space-y-2">
                <p>Nenhuma linha cadastrada nesta tabela.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddRow}
                  className="gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar primeira linha
                </Button>
              </div>
            ) : (
              <div className="divide-y max-h-[460px] overflow-y-auto">
                {rows.map((row) => {
                  const isHighlighted = matchedRowIdSet.has(row.id);
                  return (
                    <div
                      key={row.id}
                      className={cn(
                        "p-2.5 md:px-3 md:py-2 transition-colors",
                        "flex flex-col gap-2 md:grid md:grid-cols-[40px_116px_minmax(0,1fr)_76px_142px_68px] md:items-center",
                        isHighlighted &&
                          "bg-primary/10 ring-1 ring-inset ring-primary/40",
                        row.drawn && !isHighlighted && "opacity-55 bg-muted/30",
                      )}
                    >
                      {/* Ícone da linha + tipo (mobile agrupa em linha) */}
                      <div className="flex items-center gap-2 md:contents">
                        <div className="flex h-8 w-8 items-center justify-center rounded border bg-muted/50 text-muted-foreground shrink-0">
                          <Dices className="h-4 w-4" />
                        </div>

                        <Select
                          value={row.type}
                          onValueChange={(value) => {
                            const nextType = value as RollTableRowType;
                            if (nextType === "table") {
                              const firstOther = otherTables[0];
                              handleUpdateRow(row.id, {
                                type: "table",
                                targetTableId:
                                  row.targetTableId ?? firstOther?.id,
                                text:
                                  row.text ||
                                  (firstOther
                                    ? `Rolar em ${firstOther.name}`
                                    : ""),
                              });
                            } else {
                              handleUpdateRow(row.id, {
                                type: "text",
                                targetTableId: undefined,
                              });
                            }
                          }}
                        >
                          <SelectTrigger className="h-9 text-xs bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="text">Texto</SelectItem>
                            <SelectItem value="table">Tabela</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Detalhes do resultado */}
                      <div className="min-w-0">
                        {row.type === "table" ? (
                          <div className="flex flex-col sm:flex-row gap-1.5">
                            <Select
                              value={row.targetTableId ?? ""}
                              onValueChange={(tableId) => {
                                const target = tablesMap[tableId];
                                handleUpdateRow(row.id, {
                                  targetTableId: tableId,
                                  text: target
                                    ? `Rolar em ${target.name}`
                                    : row.text,
                                });
                              }}
                            >
                              <SelectTrigger className="h-9 text-xs bg-background">
                                <SelectValue placeholder="Selecione uma tabela..." />
                              </SelectTrigger>
                              <SelectContent>
                                {otherTables.length === 0 ? (
                                  <SelectItem value="__none__" disabled>
                                    Nenhuma outra tabela salva
                                  </SelectItem>
                                ) : (
                                  otherTables.map((t) => (
                                    <SelectItem key={t.id} value={t.id}>
                                      {t.name} ({t.formula})
                                    </SelectItem>
                                  ))
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                        ) : (
                          <Input
                            value={row.text}
                            onChange={(e) =>
                              handleUpdateRow(row.id, { text: e.target.value })
                            }
                            placeholder="Descrição do resultado..."
                            aria-label="Detalhes do resultado"
                            className="h-9 text-sm bg-background"
                          />
                        )}
                      </div>

                      {/* Peso, Intervalo e Ações (agrupados em mobile) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 md:contents">
                        <div className="flex items-center gap-1.5 md:block">
                          <span className="text-[11px] text-muted-foreground md:hidden">
                            Peso:
                          </span>
                          <Input
                            type="number"
                            min={1}
                            value={row.weight}
                            onChange={(e) => {
                              const parsed = Number.parseInt(
                                e.target.value,
                                10,
                              );
                              handleUpdateRow(row.id, {
                                weight:
                                  Number.isNaN(parsed) || parsed < 1
                                    ? 1
                                    : parsed,
                              });
                            }}
                            aria-label="Peso da linha"
                            className="h-9 w-16 md:w-full text-center font-mono text-xs tabular-nums bg-background"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-muted-foreground md:hidden mr-0.5">
                            Faixa:
                          </span>
                          <Input
                            type="number"
                            value={row.rangeMin}
                            onChange={(e) => {
                              const parsed = Number.parseInt(
                                e.target.value,
                                10,
                              );
                              handleUpdateRow(row.id, {
                                rangeMin: Number.isNaN(parsed) ? 0 : parsed,
                              });
                            }}
                            aria-label="Intervalo mínimo"
                            className="h-9 w-16 text-center font-mono text-xs tabular-nums bg-background px-1.5"
                          />
                          <span className="text-muted-foreground text-xs">
                            -
                          </span>
                          <Input
                            type="number"
                            value={row.rangeMax}
                            onChange={(e) => {
                              const parsed = Number.parseInt(
                                e.target.value,
                                10,
                              );
                              handleUpdateRow(row.id, {
                                rangeMax: Number.isNaN(parsed) ? 0 : parsed,
                              });
                            }}
                            aria-label="Intervalo máximo"
                            className="h-9 w-16 text-center font-mono text-xs tabular-nums bg-background px-1.5"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              handleUpdateRow(row.id, { drawn: !row.drawn })
                            }
                            className={cn(
                              "h-8 w-8 cursor-pointer",
                              row.drawn
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground",
                            )}
                            title={
                              row.drawn
                                ? "Linha travada/sorteada (clique para liberar)"
                                : "Travar/marcar como já sorteada"
                            }
                            aria-label={
                              row.drawn ? "Liberar linha" : "Travar linha"
                            }
                          >
                            {row.drawn ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <LockOpen className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteRow(row.id)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive cursor-pointer"
                            title="Remover linha"
                            aria-label="Remover linha"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Barra de adicionar linha no rodapé da grade */}
            <div className="border-t bg-muted/25 px-3 py-2 flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddRow}
                className="h-7 gap-1.5 text-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar linha
              </Button>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {rows.length} {rows.length === 1 ? "linha" : "linhas"}
              </span>
            </div>
          </div>
        </div>

        {/* Rodapé com os 3 botões principais: Salvar | Resetar | Rolar */}
        <div className="grid grid-cols-3 gap-2 border-t bg-muted/40 p-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleSave}
            className="gap-1.5 font-semibold cursor-pointer bg-background"
          >
            <Save className="h-4 w-4" />
            <span>{mode === "create" ? "Criar" : "Salvar"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="gap-1.5 font-semibold cursor-pointer bg-background"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Resetar</span>
          </Button>
          <Button
            type="button"
            onClick={handleRoll}
            className="gap-1.5 font-semibold cursor-pointer"
          >
            <Dices className="h-4 w-4" />
            <span>Rolar</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
