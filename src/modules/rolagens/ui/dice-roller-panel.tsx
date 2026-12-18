"use client";

import {
  ArrowLeft,
  Delete,
  Dices,
  History,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfig } from "@/hooks/use-config";
import { cn } from "@/lib/utils";
import { dispatchAppRoll, useTaleSpireRuntimeStore } from "@/modules/talespire";
import { useRollLogStore } from "../data/roll-log-store";
import { appendCalculatorToken } from "../domain/dice-engine";
import {
  DICE_SIDES_OPTIONS,
  type RollGroupResult,
  type RollLogEntry,
} from "../domain/types";

interface DiceRollerPanelProps {
  variant?: "page" | "floating";
}

const EXAMPLE_FORMULAS = ["1d6", "d8", "d20+5", "4d4+10", "6#3d6"] as const;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function GroupTermsBreakdown({
  group,
  compact = false,
}: {
  group: RollGroupResult;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs">
      {group.terms.map((term, termIdx) => {
        const key = `${group.index}-${termIdx}`;
        const signText =
          termIdx === 0
            ? term.sign < 0
              ? "-"
              : ""
            : term.sign < 0
              ? "-"
              : "+";

        if (term.kind === "constant") {
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1 font-mono text-muted-foreground"
            >
              {signText && <span>{signText}</span>}
              <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
                {term.value}
              </span>
            </span>
          );
        }

        const seenCounts = new Map<number, number>();
        const rollChips = term.rolls.map((val) => {
          const occurrence = (seenCounts.get(val) ?? 0) + 1;
          seenCounts.set(val, occurrence);
          return { val, chipKey: `${key}-v${val}-n${occurrence}` };
        });

        return (
          <span
            key={key}
            className="inline-flex flex-wrap items-center gap-1 font-mono"
          >
            {signText && (
              <span className="text-muted-foreground">{signText}</span>
            )}
            <span className="text-[11px] text-muted-foreground">
              {term.count}d{term.sides}
            </span>
            <span className="inline-flex flex-wrap items-center gap-0.5">
              {rollChips.map(({ val, chipKey }) => {
                const isCritMax = term.sides >= 4 && val === term.sides;
                const isCritMin = term.sides >= 4 && val === 1;
                return (
                  <span
                    key={chipKey}
                    className={cn(
                      "inline-flex min-w-5 items-center justify-center rounded border px-1 py-0.5 text-[11px] font-semibold tabular-nums",
                      compact && "min-w-4 px-1 py-0 text-[10px]",
                      isCritMax &&
                        "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                      isCritMin &&
                        "border-destructive/50 bg-destructive/15 text-destructive",
                      !isCritMax &&
                        !isCritMin &&
                        "border-border bg-background text-foreground",
                    )}
                  >
                    {val}
                  </span>
                );
              })}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function LatestResultCard({
  entry,
  onReroll,
  compact = false,
}: {
  entry: RollLogEntry;
  onReroll: (formula: string) => void;
  compact?: boolean;
}) {
  const isGrouped = entry.groups.length > 1;
  const average =
    entry.groups.length > 0
      ? (entry.grandTotal / entry.groups.length).toFixed(1).replace(".", ",")
      : "0";

  return (
    <div
      className={cn(
        "rounded-lg border bg-muted/40",
        compact ? "p-2.5 space-y-2" : "p-4 space-y-3",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {entry.label && (
            <span className="text-xs font-semibold truncate max-w-40">
              {entry.label}
            </span>
          )}
          <Badge variant="secondary" className="font-mono text-xs shrink-0">
            {entry.formula}
          </Badge>
          {entry.source === "talespire" && (
            <Badge
              variant="outline"
              className="gap-1 text-[10px] border-primary/40 text-primary shrink-0"
            >
              <Sparkles className="h-2.5 w-2.5" />
              TaleSpire
            </Badge>
          )}
          <span className="text-[11px] text-muted-foreground tabular-nums truncate">
            {formatTime(entry.createdAt)}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onReroll(entry.formula)}
          className="h-7 gap-1 px-2 text-xs cursor-pointer shrink-0"
          title="Rolar novamente"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {!compact && <span>Rolar de novo</span>}
        </Button>
      </div>

      {!isGrouped ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <GroupTermsBreakdown group={entry.groups[0]} compact={compact} />
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Total
            </div>
            <div
              className={cn(
                "font-black tabular-nums leading-none text-primary",
                compact ? "text-3xl" : "text-4xl",
              )}
            >
              {entry.groups[0].total}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            className={cn(
              "grid gap-1.5",
              compact
                ? "grid-cols-2 max-h-40 overflow-y-auto pr-0.5"
                : "grid-cols-2 sm:grid-cols-3",
            )}
          >
            {entry.groups.map((group) => (
              <div
                key={group.index}
                className="rounded-md border bg-card px-2.5 py-2 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Grupo #{group.index}
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-primary">
                    {group.total}
                  </span>
                </div>
                <GroupTermsBreakdown group={group} compact />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-1.5 text-[11px] text-muted-foreground tabular-nums">
            <span>{entry.groups.length} grupos rolados</span>
            <span>
              Soma geral:{" "}
              <strong className="text-foreground">{entry.grandTotal}</strong> •
              Média: <strong className="text-foreground">{average}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function RollLogList({
  entries,
  onSelectFormula,
  onReroll,
  onClear,
  compact = false,
}: {
  entries: RollLogEntry[];
  onSelectFormula: (formula: string) => void;
  onReroll: (formula: string) => void;
  onClear: () => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 pb-2 border-b">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <History className="h-4 w-4 text-primary" />
            Log de Rolagens
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Salvo apenas nesta sessão (sessionStorage)
          </p>
        </div>
        {entries.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar
          </Button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
          <Dices className="h-8 w-8 mb-2 opacity-40" />
          <p className="text-xs font-medium">Nenhuma rolagem nesta sessão</p>
          <p className="text-[11px] mt-0.5">
            As últimas rolagens aparecerão aqui automaticamente.
          </p>
        </div>
      ) : (
        <div
          className={cn(
            "divide-y overflow-y-auto pr-1 mt-1",
            compact ? "max-h-[420px]" : "max-h-[540px]",
          )}
        >
          {entries.map((entry) => {
            const isGrouped = entry.groups.length > 1;
            return (
              <div key={entry.id} className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    {entry.label && (
                      <span className="text-xs font-medium truncate max-w-32">
                        {entry.label}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectFormula(entry.formula)}
                      className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold hover:bg-accent transition cursor-pointer truncate"
                      title="Carregar fórmula na calculadora"
                    >
                      {entry.formula}
                    </button>
                    {entry.source === "talespire" && (
                      <Badge
                        variant="outline"
                        className="h-4 px-1 text-[9px] border-primary/40 text-primary shrink-0"
                      >
                        TS
                      </Badge>
                    )}
                    <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                      {formatTime(entry.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isGrouped && (
                      <span className="text-base font-extrabold tabular-nums text-primary">
                        {entry.groups[0].total}
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onReroll(entry.formula)}
                      className="h-6 w-6 cursor-pointer"
                      title={`Rolar ${entry.formula} novamente`}
                      aria-label={`Rolar ${entry.formula} novamente`}
                    >
                      <RotateCcw className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {!isGrouped ? (
                  <GroupTermsBreakdown group={entry.groups[0]} compact />
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {entry.groups.map((group) => (
                      <div
                        key={group.index}
                        className="inline-flex items-center gap-1 rounded border bg-muted/40 px-1.5 py-0.5 text-[11px] font-mono"
                      >
                        <span className="text-muted-foreground">
                          #{group.index}:
                        </span>
                        <span className="font-bold text-primary tabular-nums">
                          {group.total}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          (
                          {group.terms
                            .map((t) =>
                              t.kind === "dice"
                                ? `[${t.rolls.join(",")}]`
                                : `${t.sign < 0 ? "-" : "+"}${t.value}`,
                            )
                            .join(" ")}
                          )
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DiceRollerPanel({ variant = "page" }: DiceRollerPanelProps) {
  const isFloating = variant === "floating";
  const entries = useRollLogStore((state) => state.entries);
  const clearLog = useRollLogStore((state) => state.clearLog);
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );
  const hasDiceApi = useTaleSpireRuntimeStore((state) => state.hasDiceApi);
  const lastDispatch = useTaleSpireRuntimeStore((state) => state.lastDispatch);

  const [formula, setFormula] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const visibleEntries = mounted ? entries : [];
  const latestResult = visibleEntries[0] ?? null;
  const isTaleSpireActive = mounted && enableTaleSpireSymbiote;

  const executeRoll = (targetFormula: string) => {
    void dispatchAppRoll({
      formula: targetFormula,
      showToast: enableTaleSpireSymbiote,
    }).then((outcome) => {
      if (!outcome.ok) {
        setError(outcome.error);
        return;
      }
      setError(null);
      setFormula(
        outcome.mode === "local" ? outcome.entry.formula : targetFormula.trim(),
      );
      if (isFloating && showLog) {
        setShowLog(false);
      }
    });
  };

  const handleTokenClick = (token: string) => {
    setError(null);
    setFormula((prev) => appendCalculatorToken(prev, token));
  };

  const handleBackspace = () => {
    setError(null);
    setFormula((prev) => prev.slice(0, -1));
  };

  const handleClearFormula = () => {
    setError(null);
    setFormula("");
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeRoll(formula);
  };

  const handleLoadFromLog = (savedFormula: string) => {
    setFormula(savedFormula);
    setError(null);
    if (isFloating) {
      setShowLog(false);
    }
    inputRef.current?.focus();
  };

  // No modo flutuante, o botão Log alterna entre a calculadora e o histórico
  if (isFloating && showLog) {
    return (
      <div className="p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowLog(false)}
            className="h-7 gap-1 px-2 text-xs cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para calculadora
          </Button>
          <Badge variant="secondary" className="text-[11px] tabular-nums">
            {visibleEntries.length}
          </Badge>
        </div>

        <RollLogList
          entries={visibleEntries}
          onSelectFormula={handleLoadFromLog}
          onReroll={executeRoll}
          onClear={clearLog}
          compact
        />
      </div>
    );
  }

  const calculatorSection = (
    <div
      className={cn(
        "space-y-3",
        !isFloating && "rounded-xl border bg-card p-4 sm:p-5 shadow-sm",
      )}
    >
      {/* Barra de ações com botão de Log */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Digite ou monte a fórmula abaixo
        </span>
        <Button
          type="button"
          variant={showLog ? "default" : "outline"}
          size="sm"
          onClick={() => setShowLog((prev) => !prev)}
          className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
        >
          <History className="h-3.5 w-3.5" />
          <span>Log</span>
          <Badge
            variant={showLog ? "secondary" : "outline"}
            className="h-4 min-w-4 px-1 text-[10px] tabular-nums"
          >
            {visibleEntries.length}
          </Badge>
        </Button>
      </div>

      {/* Input da fórmula */}
      <form onSubmit={handleSubmit} className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Input
              ref={inputRef}
              value={formula}
              onChange={(e) => {
                setFormula(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex: d20+5, 4d4+10, 6#3d6"
              aria-label="Fórmula de rolagem"
              className={cn(
                "font-mono pr-8",
                isFloating ? "h-10 text-sm" : "h-11 text-base",
              )}
              autoComplete="off"
              spellCheck={false}
            />
            {formula && (
              <button
                type="button"
                onClick={handleClearFormula}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Limpar fórmula"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            type="submit"
            className={cn(
              "gap-1.5 font-semibold cursor-pointer shrink-0",
              isFloating ? "h-10 px-3 text-xs" : "h-11 px-4 text-sm",
            )}
          >
            <Dices className="h-4 w-4" />
            Rolar
          </Button>
        </div>

        {error && (
          <p className="text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        )}
      </form>

      {/* Indicador do Modo TaleSpire Symbiote */}
      {isTaleSpireActive && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="truncate font-medium">
              TaleSpire ativo ({hasDiceApi ? "TS API" : "talespire://"})
            </span>
          </div>
          <Link
            href="/configuracoes"
            className="text-[11px] text-primary hover:underline shrink-0"
          >
            Configurar
          </Link>
        </div>
      )}

      {/* Último envio ao TaleSpire */}
      {isTaleSpireActive && lastDispatch && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="font-medium truncate">
                Enviado ao TaleSpire: {lastDispatch.formula}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => executeRoll(lastDispatch.formula)}
              className="h-6 gap-1 px-1.5 text-[11px] cursor-pointer shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reenviar
            </Button>
          </div>
          <a
            href={lastDispatch.deeplink}
            className="block font-mono text-[11px] text-primary underline truncate"
            title={lastDispatch.deeplink}
          >
            {lastDispatch.deeplink}
          </a>
        </div>
      )}

      {/* Último resultado */}
      {latestResult && (
        <LatestResultCard
          entry={latestResult}
          onReroll={executeRoll}
          compact={isFloating}
        />
      )}

      {/* Botões de dados: d2, d3, d4, d6, d8, d10, d12, d20, d100 */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Dados
        </div>
        <div
          className={cn(
            "grid gap-1.5",
            isFloating
              ? "grid-cols-3"
              : "grid-cols-3 sm:grid-cols-5 lg:grid-cols-9",
          )}
        >
          {DICE_SIDES_OPTIONS.map((sides) => (
            <Button
              key={sides}
              type="button"
              variant="secondary"
              onClick={() => handleTokenClick(`d${sides}`)}
              className={cn(
                "font-mono font-bold cursor-pointer",
                isFloating ? "h-9 text-xs" : "h-10 text-sm",
              )}
            >
              d{sides}
            </Button>
          ))}
        </div>
      </div>

      {/* Teclado numérico (0-9) + operadores (+, -, #, apagar, limpar, rolar) */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Calculadora
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {["7", "8", "9"].map((digit) => (
            <Button
              key={digit}
              type="button"
              variant="outline"
              onClick={() => handleTokenClick(digit)}
              className={cn(
                "font-mono font-semibold cursor-pointer",
                isFloating ? "h-10 text-sm" : "h-11 text-base",
              )}
            >
              {digit}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={handleBackspace}
            aria-label="Apagar último caractere"
            title="Apagar último caractere"
            className={cn("cursor-pointer", isFloating ? "h-10" : "h-11")}
          >
            <Delete className="h-4 w-4" />
          </Button>

          {["4", "5", "6"].map((digit) => (
            <Button
              key={digit}
              type="button"
              variant="outline"
              onClick={() => handleTokenClick(digit)}
              className={cn(
                "font-mono font-semibold cursor-pointer",
                isFloating ? "h-10 text-sm" : "h-11 text-base",
              )}
            >
              {digit}
            </Button>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleTokenClick("+")}
            aria-label="Adição"
            title="Adição (+)"
            className={cn(
              "font-mono font-bold cursor-pointer",
              isFloating ? "h-10 text-base" : "h-11 text-lg",
            )}
          >
            +
          </Button>

          {["1", "2", "3"].map((digit) => (
            <Button
              key={digit}
              type="button"
              variant="outline"
              onClick={() => handleTokenClick(digit)}
              className={cn(
                "font-mono font-semibold cursor-pointer",
                isFloating ? "h-10 text-sm" : "h-11 text-base",
              )}
            >
              {digit}
            </Button>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleTokenClick("-")}
            aria-label="Subtração"
            title="Subtração (-)"
            className={cn(
              "font-mono font-bold cursor-pointer",
              isFloating ? "h-10 text-base" : "h-11 text-lg",
            )}
          >
            -
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleClearFormula}
            title="Limpar fórmula"
            className={cn(
              "font-mono font-semibold text-destructive hover:text-destructive cursor-pointer",
              isFloating ? "h-10 text-sm" : "h-11 text-base",
            )}
          >
            C
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleTokenClick("0")}
            className={cn(
              "font-mono font-semibold cursor-pointer",
              isFloating ? "h-10 text-sm" : "h-11 text-base",
            )}
          >
            0
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleTokenClick("#")}
            aria-label="Repetir grupos (#)"
            title="Separar grupos de rolagem (ex.: 6#3d6)"
            className={cn(
              "font-mono font-bold cursor-pointer",
              isFloating ? "h-10 text-base" : "h-11 text-lg",
            )}
          >
            #
          </Button>
          <Button
            type="button"
            onClick={() => executeRoll(formula)}
            className={cn(
              "font-semibold cursor-pointer",
              isFloating ? "h-10 text-xs" : "h-11 text-sm",
            )}
          >
            Rolar
          </Button>
        </div>
      </div>

      {/* Exemplos clicáveis */}
      {!isFloating && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t">
          <span className="text-[11px] text-muted-foreground mr-1">
            Exemplos:
          </span>
          {EXAMPLE_FORMULAS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => executeRoll(ex)}
              className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs hover:bg-accent transition cursor-pointer"
              title={`Rolar exemplo ${ex}`}
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (isFloating) {
    return <div className="p-3">{calculatorSection}</div>;
  }

  return (
    <div
      className={cn(
        "grid gap-5 items-start",
        showLog ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "max-w-3xl",
      )}
    >
      {calculatorSection}

      {showLog && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <RollLogList
            entries={visibleEntries}
            onSelectFormula={handleLoadFromLog}
            onReroll={executeRoll}
            onClear={clearLog}
          />
        </div>
      )}
    </div>
  );
}
