"use client";

import { CheckCircle2, Dices, ShieldAlert, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSheets } from "@/modules/fichas/use-sheets";
import { getSheetCharismaProfile } from "../data/use-hirelings";
import {
  evaluateHenchmanLoyalty,
  evaluateMercenaryLoyalty,
  evaluateMercenaryMoralReaction,
  type LoyaltyTier,
  type MoralReactionResult,
} from "../domain/hireling-rules";

export type CharismaCheckMode =
  | "simple"
  | "henchman-loyalty"
  | "mercenary-loyalty"
  | "henchman-moral"
  | "mercenary-moral";

export interface CharismaRollOutcome {
  d20: number;
  total: number;
  cd: number;
  margin: number;
  success: boolean;
  loyaltyTier?: LoyaltyTier;
  moralReaction?: MoralReactionResult;
}

interface CharismaCheckCardProps {
  title: string;
  description?: string;
  cl: number;
  extraBonus?: number;
  extraBonusLabel?: string;
  mode: CharismaCheckMode;
  defaultSheetId?: string | null;
  onRollResult?: (outcome: CharismaRollOutcome) => void;
}

export function CharismaCheckCard({
  title,
  description,
  cl,
  extraBonus = 0,
  extraBonusLabel,
  mode,
  defaultSheetId,
  onRollResult,
}: CharismaCheckCardProps) {
  const { sheets } = useSheets();
  const characterSheets = sheets.filter((s) => s.type !== "monstro");

  const [selectedSheetId, setSelectedSheetId] = useState<string>(
    defaultSheetId || "manual",
  );
  const [db, setDb] = useState<12 | 18>(12);
  const [level, setLevel] = useState<number>(3);
  const [chaMod, setChaMod] = useState<number>(1);
  const [lastOutcome, setLastOutcome] = useState<CharismaRollOutcome | null>(
    null,
  );

  useEffect(() => {
    if (defaultSheetId && selectedSheetId === "manual") {
      setSelectedSheetId(defaultSheetId);
    }
  }, [defaultSheetId, selectedSheetId]);

  useEffect(() => {
    if (selectedSheetId === "manual") return;
    const profile = getSheetCharismaProfile(selectedSheetId);
    if (!profile) return;
    setLevel(profile.level);
    setChaMod(profile.chaMod);
    setDb(profile.baseChallenge);
  }, [selectedSheetId]);

  const cd = db + cl;
  const totalMod = level + chaMod + extraBonus;

  const handleRoll = () => {
    const d20 = Math.floor(Math.random() * 20) + 1;
    const total = d20 + totalMod;
    const margin = total - cd;
    const success = total >= cd;

    const outcome: CharismaRollOutcome = {
      d20,
      total,
      cd,
      margin,
      success,
      loyaltyTier:
        mode === "henchman-loyalty"
          ? evaluateHenchmanLoyalty(margin)
          : mode === "mercenary-loyalty"
            ? evaluateMercenaryLoyalty(margin)
            : undefined,
      moralReaction:
        mode === "mercenary-moral"
          ? evaluateMercenaryMoralReaction(margin)
          : undefined,
    };

    setLastOutcome(outcome);
    onRollResult?.(outcome);
  };

  return (
    <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <Dices className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm font-semibold">{title}</span>
          </div>
          {description && (
            <p className="text-[11px] text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
          <Badge variant="outline" className="font-mono">
            DB {db} {cl >= 0 ? `+ ND ${cl}` : `- ND ${Math.abs(cl)}`} = CD {cd}
          </Badge>
          <Badge variant="secondary" className="font-mono">
            Mod {totalMod >= 0 ? `+${totalMod}` : totalMod}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        <div className="sm:col-span-2 lg:col-span-5 space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">
            Puxar Carisma da ficha
          </Label>
          <Select value={selectedSheetId} onValueChange={setSelectedSheetId}>
            <SelectTrigger className="h-8 text-xs w-full min-w-0">
              <SelectValue placeholder="Manual" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Preencher manual</SelectItem>
              {characterSheets.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} (Nv. {s.level || 1} {s.class})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-3 space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">CAR Primário?</Label>
          <Select
            value={String(db)}
            onValueChange={(v) => {
              setSelectedSheetId("manual");
              setDb(v === "12" ? 12 : 18);
            }}
          >
            <SelectTrigger className="h-8 text-xs w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="12">Sim (DB 12)</SelectItem>
              <SelectItem value="18">Não (DB 18)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:col-span-4">
          <div className="space-y-1 min-w-0">
            <Label className="text-xs text-muted-foreground">Nível</Label>
            <Input
              type="number"
              min={1}
              max={24}
              value={level}
              onChange={(e) => {
                setSelectedSheetId("manual");
                setLevel(Math.max(1, Number(e.target.value) || 1));
              }}
              className="h-8 text-xs font-mono w-full"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <Label className="text-xs text-muted-foreground">Mod. CAR</Label>
            <Input
              type="number"
              min={-5}
              max={10}
              value={chaMod}
              onChange={(e) => {
                setSelectedSheetId("manual");
                setChaMod(Number(e.target.value) || 0);
              }}
              className="h-8 text-xs font-mono w-full"
            />
          </div>
        </div>
      </div>

      {extraBonus !== 0 && extraBonusLabel && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
          Bônus aplicado: {extraBonus > 0 ? `+${extraBonus}` : extraBonus} (
          {extraBonusLabel})
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleRoll}
          className="gap-1.5 cursor-pointer"
        >
          <Dices className="h-3.5 w-3.5" />
          Rolar 1d20{" "}
          {totalMod >= 0 ? `+ ${totalMod}` : `- ${Math.abs(totalMod)}`}
        </Button>

        {lastOutcome && (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums",
              lastOutcome.success
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            {lastOutcome.success ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>
              d20 ({lastOutcome.d20}) {totalMod >= 0 ? "+" : ""}
              {totalMod} = <strong>{lastOutcome.total}</strong> vs CD{" "}
              {lastOutcome.cd} (margem{" "}
              {lastOutcome.margin >= 0
                ? `+${lastOutcome.margin}`
                : lastOutcome.margin}
              )
            </span>
          </div>
        )}
      </div>

      {/* Interpretação oficial da tabela correspondente */}
      {lastOutcome?.loyaltyTier && (
        <div
          className={cn(
            "rounded-lg border p-3 text-xs space-y-1",
            lastOutcome.loyaltyTier.tone === "danger" &&
              "border-destructive/40 bg-destructive/10 text-destructive",
            lastOutcome.loyaltyTier.tone === "warning" &&
              "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
            lastOutcome.loyaltyTier.tone === "neutral" &&
              "border-border bg-muted/40 text-foreground",
            (lastOutcome.loyaltyTier.tone === "positive" ||
              lastOutcome.loyaltyTier.tone === "heroic") &&
              "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <span>
              {lastOutcome.loyaltyTier.ratingLabel} (
              {lastOutcome.loyaltyTier.marginLabel})
            </span>
            <Badge variant="outline" className="font-mono text-[11px]">
              Próximo ND:{" "}
              {lastOutcome.loyaltyTier.nextCl >= 0
                ? `+${lastOutcome.loyaltyTier.nextCl}`
                : lastOutcome.loyaltyTier.nextCl}
            </Badge>
          </div>
          <p>{lastOutcome.loyaltyTier.response}</p>
        </div>
      )}

      {lastOutcome?.moralReaction && (
        <div
          className={cn(
            "rounded-lg border p-3 text-xs space-y-1",
            lastOutcome.moralReaction.tone === "danger" &&
              "border-destructive/40 bg-destructive/10 text-destructive",
            lastOutcome.moralReaction.tone === "warning" &&
              "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
            lastOutcome.moralReaction.tone === "neutral" &&
              "border-border bg-muted/40 text-foreground",
            lastOutcome.moralReaction.tone === "positive" &&
              "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
          )}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>
              Reação (Tab. 4.25): {lastOutcome.moralReaction.title} (
              {lastOutcome.moralReaction.rangeLabel})
            </span>
          </div>
          <p>{lastOutcome.moralReaction.response}</p>
        </div>
      )}

      {lastOutcome && mode === "henchman-moral" && (
        <div
          className={cn(
            "rounded-lg border p-3 text-xs",
            lastOutcome.success
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-destructive/40 bg-destructive/10 text-destructive",
          )}
        >
          {lastOutcome.success
            ? "Mantém a moral intacta e permanece ao lado do grupo."
            : "Moral quebrada! Rompe fileiras e foge da área, descartando equipamento pesado se necessário (GGC p. 89)."}
        </div>
      )}
    </div>
  );
}
