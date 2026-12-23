"use client";

import { CheckCircle2, Dices, XCircle } from "lucide-react";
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
import { getSheetCasterProfile } from "../data/workshop-apply";

interface SiegeRollCardProps {
  title: string;
  db: number;
  cl: number;
  extraBonus?: number;
  extraBonusLabel?: string;
  attributeKind: "int" | "wis" | "int-or-wis";
  defaultSheetId?: string | null;
  onRollComplete?: (result: {
    d20: number;
    total: number;
    cd: number;
    success: boolean;
  }) => void;
}

export function SiegeRollCard({
  title,
  db,
  cl,
  extraBonus = 0,
  extraBonusLabel,
  attributeKind,
  defaultSheetId,
  onRollComplete,
}: SiegeRollCardProps) {
  const { sheets } = useSheets();
  const characterSheets = sheets.filter((s) => s.type !== "monstro");

  const [selectedSheetId, setSelectedSheetId] = useState<string>(
    defaultSheetId || "manual",
  );
  const [chosenAttr, setChosenAttr] = useState<"int" | "wis">(
    attributeKind === "wis" ? "wis" : "int",
  );
  const [casterLevel, setCasterLevel] = useState<number>(10);
  const [attrMod, setAttrMod] = useState<number>(2);
  const [lastRoll, setLastRoll] = useState<{
    d20: number;
    total: number;
    cd: number;
    success: boolean;
  } | null>(null);

  useEffect(() => {
    if (defaultSheetId && selectedSheetId === "manual") {
      setSelectedSheetId(defaultSheetId);
    }
  }, [defaultSheetId, selectedSheetId]);

  useEffect(() => {
    if (selectedSheetId === "manual") return;
    const profile = getSheetCasterProfile(selectedSheetId);
    if (!profile) return;
    setCasterLevel(profile.level);
    setAttrMod(chosenAttr === "wis" ? profile.wisMod : profile.intMod);
  }, [selectedSheetId, chosenAttr]);

  const cd = db + cl;
  const totalMod = casterLevel + attrMod + extraBonus;

  const handleRoll = () => {
    const d20 = Math.floor(Math.random() * 20) + 1;
    const total = d20 + totalMod;
    const success = total >= cd;
    const res = { d20, total, cd, success };
    setLastRoll(res);
    onRollComplete?.(res);
  };

  return (
    <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Dices className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">{title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <Badge variant="outline" className="font-mono">
            DB {db} + ND {cl} = CD {cd}
          </Badge>
          <Badge variant="secondary" className="font-mono">
            Mod {totalMod >= 0 ? `+${totalMod}` : totalMod}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">
            Puxar atributos de ficha
          </Label>
          <Select value={selectedSheetId} onValueChange={setSelectedSheetId}>
            <SelectTrigger className="h-8 text-xs w-full min-w-0">
              <SelectValue placeholder="Manual" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Preencher manual / PNJ</SelectItem>
              {characterSheets.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} (Nv. {s.level || 1} {s.class})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Nível</Label>
          <Input
            type="number"
            min={1}
            max={24}
            value={casterLevel}
            onChange={(e) => {
              setSelectedSheetId("manual");
              setCasterLevel(Math.max(1, Number(e.target.value) || 1));
            }}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            {attributeKind === "int-or-wis"
              ? chosenAttr === "wis"
                ? "Mod. SAB"
                : "Mod. INT"
              : attributeKind === "wis"
                ? "Mod. SAB"
                : "Mod. INT"}
          </Label>
          <div className="flex items-center gap-1">
            {attributeKind === "int-or-wis" && (
              <Select
                value={chosenAttr}
                onValueChange={(v) => setChosenAttr(v as "int" | "wis")}
              >
                <SelectTrigger className="h-8 w-16 text-xs px-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="int">INT</SelectItem>
                  <SelectItem value="wis">SAB</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Input
              type="number"
              min={-5}
              max={10}
              value={attrMod}
              onChange={(e) => {
                setSelectedSheetId("manual");
                setAttrMod(Number(e.target.value) || 0);
              }}
              className="h-8 text-xs font-mono flex-1"
            />
          </div>
        </div>
      </div>

      {extraBonus > 0 && extraBonusLabel && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
          Bônus aplicado: +{extraBonus} ({extraBonusLabel})
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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

        {lastRoll && (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums",
              lastRoll.success
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            {lastRoll.success ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>
              d20 ({lastRoll.d20}) {totalMod >= 0 ? "+" : ""}
              {totalMod} = <strong>{lastRoll.total}</strong> vs CD {lastRoll.cd}{" "}
              — {lastRoll.success ? "Sucesso!" : "Falha!"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
