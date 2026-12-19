"use client";

import {
  ArrowDownAZ,
  ArrowUpAZ,
  Copy,
  Dices,
  Filter,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Table2,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useConfig } from "@/hooks/use-config";
import { useRollLogStore } from "@/modules/rolagens/data/roll-log-store";
import { formatRollGroupBreakdown } from "@/modules/rolagens/domain/dice-engine";
import {
  sendRollToTaleSpire,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";
import { useRollTablesStore } from "../data/roll-tables-store";
import {
  type DrawnTableResult,
  queryRollTables,
  resolveTableWithExternalTotal,
  rollOnTable,
} from "../domain/table-engine";
import {
  parseTableTagsInput,
  type RollTable,
  type RollTableSort,
} from "../domain/types";
import { ImportTablesModal } from "./import-tables-modal";

export function TablesListContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const tablesMap = useRollTablesStore((state) => state.tables);
  const duplicateTable = useRollTablesStore((state) => state.duplicateTable);
  const deleteTable = useRollTablesStore((state) => state.deleteTable);
  const markRowsDrawn = useRollTablesStore((state) => state.markRowsDrawn);
  const addRollLogEntry = useRollLogStore((state) => state.addEntry);

  const [mounted, setMounted] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [quickRollResult, setQuickRollResult] =
    useState<DrawnTableResult | null>(null);
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );

  const visibleQuickRollResult =
    quickRollResult &&
    (!mounted ||
      !enableTaleSpireSymbiote ||
      quickRollResult.rollEntry.source === "talespire")
      ? quickRollResult
      : null;

  const search = searchParams.get("search") ?? "";
  const tagsParam = searchParams.get("tags") ?? "";
  const sort = (searchParams.get("sort") as RollTableSort | null) ?? "name_asc";

  const [localSearch, setLocalSearch] = useState(search);
  const [pendingTagsInput, setPendingTagsInput] = useState(tagsParam);
  const [pendingSort, setPendingSort] = useState<RollTableSort>(sort);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  useEffect(() => {
    setPendingTagsInput(tagsParam);
    setPendingSort(sort);
  }, [tagsParam, sort]);

  const updateSearchParams = useCallback(
    (updates: { search?: string; tags?: string; sort?: RollTableSort }) => {
      const params = new URLSearchParams(searchParams.toString());

      if (updates.search !== undefined) {
        if (updates.search.trim()) params.set("search", updates.search.trim());
        else params.delete("search");
      }

      if (updates.tags !== undefined) {
        if (updates.tags.trim()) params.set("tags", updates.tags.trim());
        else params.delete("tags");
      }

      if (updates.sort !== undefined) {
        if (updates.sort === "name_asc") params.delete("sort");
        else params.set("sort", updates.sort);
      }

      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (localSearch !== search) {
        updateSearchParams({ search: localSearch });
      }
    }, 250);
    return () => clearTimeout(timeoutId);
  }, [localSearch, search, updateSearchParams]);

  const allTables = useMemo(
    () => (mounted ? Object.values(tablesMap) : []),
    [mounted, tablesMap],
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const table of allTables) {
      for (const tag of table.tags) {
        set.add(tag);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [allTables]);

  const activeTags = useMemo(() => parseTableTagsInput(tagsParam), [tagsParam]);

  const filteredTables = useMemo(
    () =>
      queryRollTables(allTables, {
        search,
        tags: activeTags,
        sort,
      }),
    [allTables, search, activeTags, sort],
  );

  const activeFilterCount = activeTags.length + (sort !== "name_asc" ? 1 : 0);

  const handleApplyFilters = () => {
    updateSearchParams({
      tags: parseTableTagsInput(pendingTagsInput).join(","),
      sort: pendingSort,
    });
    setIsFiltersOpen(false);
  };

  const handleClearFilters = () => {
    setPendingTagsInput("");
    setPendingSort("name_asc");
    updateSearchParams({ tags: "", sort: "name_asc" });
    setIsFiltersOpen(false);
  };

  const togglePendingTag = (tag: string) => {
    const current = parseTableTagsInput(pendingTagsInput);
    const exists = current.includes(tag);
    const next = exists ? current.filter((t) => t !== tag) : [...current, tag];
    setPendingTagsInput(next.join(", "));
  };

  const handleQuickRoll = (table: RollTable) => {
    const { enableTaleSpireSymbiote } = useConfig.getState();
    const { hasDiceApi } = useTaleSpireRuntimeStore.getState();
    const formulaToRoll =
      table.formula.trim() || `1d${Math.max(2, table.rows.length)}`;

    const applyExecution = (
      execution: ReturnType<typeof rollOnTable>,
      addToLog: boolean,
    ) => {
      if (!execution.ok) {
        toast.error(execution.error);
        return;
      }

      setQuickRollResult(execution.result);
      if (execution.drawnRowIds.length > 0) {
        markRowsDrawn(table.id, execution.drawnRowIds, true);
      }
      if (addToLog && table.displayRollToLog) {
        addRollLogEntry(execution.result.rollEntry);
      }
    };

    if (enableTaleSpireSymbiote) {
      if (hasDiceApi) {
        void sendRollToTaleSpire({
          formula: formulaToRoll,
          label: table.name,
          onResolved: (total) => {
            const resolved = resolveTableWithExternalTotal(
              table,
              total,
              tablesMap,
            );
            applyExecution(resolved, false);
          },
        }).then((res) => {
          if (res.dispatched) {
            toast.info(`Role os dados no TaleSpire para "${table.name}"`, {
              description: formulaToRoll,
            });
          } else {
            // Fórmula incompatível com TaleSpire (ex.: d7) -> fallback local
            toast.warning(`Rolagem local em "${table.name}"`, {
              description: res.error,
            });
            applyExecution(rollOnTable(table, tablesMap), true);
          }
        });
        return;
      }

      // Fora da WebView: dispara apenas deeplink talespire://dice/... sem sortear localmente
      setQuickRollResult(null);
      void sendRollToTaleSpire({
        formula: formulaToRoll,
        label: table.name,
      }).then((res) => {
        if (res.dispatched) {
          toast.success(`Rolagem enviada ao TaleSpire (${table.name})`, {
            description: res.deeplink,
          });
        } else {
          toast.warning(`Rolagem local em "${table.name}"`, {
            description: res.error,
          });
          applyExecution(rollOnTable(table, tablesMap), true);
        }
      });
      return;
    }

    applyExecution(rollOnTable(table, tablesMap), true);
  };

  const handleDuplicate = (table: RollTable) => {
    const copy = duplicateTable(table.id);
    if (copy) {
      toast.success(`Tabela "${table.name}" duplicada!`);
    }
  };

  const handleDelete = (table: RollTable) => {
    if (
      !window.confirm(
        `Deseja excluir permanentemente a tabela "${table.name}"?`,
      )
    ) {
      return;
    }
    deleteTable(table.id);
    if (quickRollResult?.tableId === table.id) {
      setQuickRollResult(null);
    }
    toast.success("Tabela excluída.");
  };

  const nextNameSort: RollTableSort =
    sort === "name_asc" ? "name_desc" : "name_asc";

  return (
    <div className="space-y-4 pt-2 pb-10">
      {/* Header fixo no mesmo padrão do Compêndio */}
      <header className="sticky top-2 left-0 right-0 bg-secondary py-2 px-2 border rounded-lg flex flex-col gap-2 z-10 min-w-0">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4 flex-1 min-w-0">
            <SidebarTrigger
              variant="outline"
              size="lg"
              className="p-4 shrink-0"
            />

            <div className="relative flex-1 min-w-0 lg:max-w-md">
              <Search
                className="absolute top-2.5 left-2 pointer-events-none text-muted-foreground"
                size={18}
              />
              <Input
                name="search"
                className="w-full pl-8 bg-white dark:bg-background"
                placeholder="Buscar tabelas..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFiltersOpen(true)}
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Filtros"
              aria-label="Filtros"
            >
              <Filter className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Filtros</span>
              {activeFilterCount > 0 && (
                <Badge
                  variant="secondary"
                  className="h-5 min-w-5 px-1 text-[11px] tabular-nums"
                >
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsImportOpen(true)}
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Importar tabelas em lote via JSON"
              aria-label="Importar JSON"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Importar JSON</span>
            </Button>
            <Button
              type="button"
              onClick={() => router.push("/tabelas/new")}
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Nova Tabela"
              aria-label="Nova Tabela"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Nova Tabela</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Banner de resultado de rolagem rápida */}
      {visibleQuickRollResult && (
        <div className="rounded-lg border border-primary/40 bg-primary/5 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Dices className="h-4 w-4 text-primary shrink-0" />
              <span className="text-sm font-semibold truncate">
                {visibleQuickRollResult.tableName}
              </span>
              <Badge variant="secondary" className="font-mono text-xs">
                {visibleQuickRollResult.formula}
              </Badge>
              {visibleQuickRollResult.rollEntry.groups[0] && (
                <span className="font-mono text-xs text-muted-foreground">
                  {formatRollGroupBreakdown(
                    visibleQuickRollResult.rollEntry.groups[0],
                  )}
                </span>
              )}
              <Badge className="font-mono font-bold tabular-nums">
                {visibleQuickRollResult.total}
              </Badge>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {tablesMap[visibleQuickRollResult.tableId] && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleQuickRoll(tablesMap[visibleQuickRollResult.tableId])
                  }
                  className="h-7 gap-1 px-2 text-xs cursor-pointer"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Rolar de novo
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setQuickRollResult(null)}
                className="h-7 w-7 cursor-pointer"
                aria-label="Fechar resultado"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {visibleQuickRollResult.matchedRows.length === 0 ? (
              <span className="text-xs text-muted-foreground">
                Nenhuma linha corresponde ao valor{" "}
                {visibleQuickRollResult.total}.
              </span>
            ) : (
              visibleQuickRollResult.matchedRows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-md border bg-background px-3 py-1.5 text-sm font-medium flex items-center gap-2"
                >
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {row.rangeMin === row.rangeMax
                      ? row.rangeMin
                      : `${row.rangeMin}–${row.rangeMax}`}
                  </Badge>
                  <span>{row.text || "(Resultado sem texto)"}</span>
                </div>
              ))
            )}
          </div>

          {visibleQuickRollResult.nestedResults.length > 0 && (
            <div className="pl-3 border-l-2 border-primary/30 space-y-1 text-xs">
              {visibleQuickRollResult.nestedResults.map((sub) => (
                <div
                  key={`${sub.tableId}-${sub.rollEntry.id}`}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span className="font-semibold">{sub.tableName}:</span>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {sub.total}
                  </Badge>
                  <span>
                    {sub.matchedRows
                      .map((r) => r.text || "(Sem texto)")
                      .join(", ") || "Sem correspondência"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Barra de resumo + filtros ativos */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-primary" />
          <span className="font-medium text-foreground">Tabelas</span>
          <span>•</span>
          <span>
            {filteredTables.length}{" "}
            {filteredTables.length === 1 ? "tabela" : "tabelas"}
          </span>
        </div>

        {(activeTags.length > 0 || search) && (
          <div className="flex flex-wrap items-center gap-1.5">
            <ListFilter className="h-3.5 w-3.5" />
            {activeTags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="gap-1 text-[11px] cursor-pointer"
                onClick={() => {
                  const remaining = activeTags.filter((t) => t !== tag);
                  updateSearchParams({ tags: remaining.join(",") });
                }}
              >
                <Tag className="h-2.5 w-2.5" />
                {tag}
                <X className="h-2.5 w-2.5" />
              </Badge>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setLocalSearch("");
                updateSearchParams({ search: "", tags: "", sort: "name_asc" });
              }}
              className="h-6 px-2 text-[11px] cursor-pointer"
            >
              Limpar filtros
            </Button>
          </div>
        )}
      </div>

      {/* Lista vazia */}
      {filteredTables.length === 0 ? (
        <Card className="py-12">
          <CardContent className="flex flex-col items-center justify-center text-center gap-3">
            <Table2 className="h-10 w-10 text-muted-foreground/50" />
            <div className="space-y-1">
              <p className="font-semibold">Nenhuma tabela encontrada</p>
              <p className="text-sm text-muted-foreground">
                {allTables.length === 0
                  ? "Crie sua primeira tabela de rolagem para encontros, reações ou tesouros."
                  : "Tente ajustar os termos da busca ou limpar os filtros."}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => router.push("/tabelas/new")}
              className="gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Criar Tabela
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Tabela Desktop (igual ao Compêndio) */}
          <div className="hidden md:block rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Ícone</TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                      onClick={() => updateSearchParams({ sort: nextNameSort })}
                    >
                      Nome
                      {sort === "name_desc" ? (
                        <ArrowDownAZ className="h-4 w-4" />
                      ) : (
                        <ArrowUpAZ className="h-4 w-4" />
                      )}
                    </button>
                  </TableHead>
                  <TableHead className="w-28">Fórmula</TableHead>
                  <TableHead className="w-24 text-center">Linhas</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead className="w-36 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTables.map((table) => (
                  <TableRow key={table.id} className="group">
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => router.push(`/tabelas/${table.id}`)}
                        className="h-10 w-10 rounded border bg-muted flex items-center justify-center overflow-hidden cursor-pointer"
                      >
                        {table.thumbnail ? (
                          <Image
                            src={table.thumbnail}
                            alt={`Ícone de ${table.name}`}
                            width={40}
                            height={40}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Dices className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="font-medium">
                      <button
                        type="button"
                        onClick={() => router.push(`/tabelas/${table.id}`)}
                        className="w-full text-left space-y-0.5 cursor-pointer"
                      >
                        <div className="font-semibold group-hover:text-primary transition-colors">
                          {table.name}
                        </div>
                        {table.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 font-normal">
                            {table.description}
                          </p>
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {table.formula}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-sm text-muted-foreground">
                      {table.rows.length}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {table.tags.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            -
                          </span>
                        ) : (
                          table.tags.map((tag) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="text-[11px] cursor-pointer hover:bg-accent"
                              onClick={() => {
                                if (!activeTags.includes(tag)) {
                                  updateSearchParams({
                                    tags: [...activeTags, tag].join(","),
                                  });
                                }
                              }}
                            >
                              #{tag}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="default"
                          size="icon"
                          onClick={() => handleQuickRoll(table)}
                          className="h-8 w-8 cursor-pointer"
                          title={`Rolar ${table.name} (${table.formula})`}
                          aria-label={`Rolar ${table.name}`}
                        >
                          <Dices className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => router.push(`/tabelas/${table.id}`)}
                          className="h-8 w-8 cursor-pointer"
                          title="Editar tabela"
                          aria-label={`Editar ${table.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDuplicate(table)}
                          className="h-8 w-8 cursor-pointer"
                          title="Duplicar tabela"
                          aria-label={`Duplicar ${table.name}`}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(table)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Excluir tabela"
                          aria-label={`Excluir ${table.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Cards Mobile */}
          <div className="grid gap-3 md:hidden min-w-0">
            {filteredTables.map((table) => (
              <Card key={table.id} className="overflow-hidden min-w-0">
                <CardHeader className="p-3.5 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/tabelas/${table.id}`)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="h-10 w-10 rounded border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                        {table.thumbnail ? (
                          <Image
                            src={table.thumbnail}
                            alt={`Ícone de ${table.name}`}
                            width={40}
                            height={40}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Dices className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-base truncate">
                          {table.name}
                        </CardTitle>
                        <CardDescription className="text-xs flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono font-semibold text-foreground">
                            {table.formula}
                          </span>
                          <span>•</span>
                          <span>{table.rows.length} linhas</span>
                        </CardDescription>
                      </div>
                    </button>

                    <Button
                      type="button"
                      size="icon"
                      onClick={() => handleQuickRoll(table)}
                      className="h-8 w-8 shrink-0 cursor-pointer"
                      aria-label={`Rolar ${table.name}`}
                    >
                      <Dices className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-3.5 pt-1 space-y-2.5">
                  {table.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {table.description}
                    </p>
                  )}
                  {table.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {table.tags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-[11px]"
                        >
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-1 pt-1 border-t">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push(`/tabelas/${table.id}`)}
                      className="h-7 text-xs gap-1 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDuplicate(table)}
                      className="h-7 text-xs gap-1 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(table)}
                      className="h-7 text-xs gap-1 text-destructive hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Modal de Filtros (igual ao Compêndio) */}
      <Dialog open={isFiltersOpen} onOpenChange={setIsFiltersOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Filtros de Tabelas</DialogTitle>
            <DialogDescription>
              Filtre por tags separadas por vírgula e escolha a ordenação da
              lista.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="tables-filter-tags">Tags</Label>
              <Input
                id="tables-filter-tags"
                value={pendingTagsInput}
                onChange={(e) => setPendingTagsInput(e.target.value)}
                placeholder="ex: reação, encontro, tesouro"
              />
              {availableTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {availableTags.map((tag) => {
                    const selected =
                      parseTableTagsInput(pendingTagsInput).includes(tag);
                    return (
                      <Badge
                        key={tag}
                        variant={selected ? "default" : "outline"}
                        className="cursor-pointer text-[11px]"
                        onClick={() => togglePendingTag(tag)}
                      >
                        #{tag}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="tables-filter-sort">Ordenação</Label>
              <Select
                value={pendingSort}
                onValueChange={(v) => setPendingSort(v as RollTableSort)}
              >
                <SelectTrigger id="tables-filter-sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name_asc">Nome (A – Z)</SelectItem>
                  <SelectItem value="name_desc">Nome (Z – A)</SelectItem>
                  <SelectItem value="updated_desc">Mais recentes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={handleClearFilters}
            >
              Limpar
            </Button>
            <Button type="button" onClick={handleApplyFilters}>
              Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportTablesModal open={isImportOpen} onOpenChange={setIsImportOpen} />
    </div>
  );
}
