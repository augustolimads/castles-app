"use client";

import {
  AlertTriangle,
  Clock,
  Coins,
  Hammer,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { cn } from "@/lib/utils";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  deliverWorkshopItem,
  type WorkshopDestination,
} from "../../data/workshop-apply";
import {
  ADEPT_DIFFICULTY_OPTIONS,
  ADEPT_SKILL_OPTIONS,
  ADEPT_TIME_UNITS,
  type AdeptDifficultyId,
  type AdeptSkillLevelId,
  calculateForgeUpgrade,
  type ForgeUpgradeId,
  type MasterworkWeaponChoice,
  REPAIR_KIND_OPTIONS,
  type RepairKindId,
} from "../../domain/workshop-rules";
import { BaseItemPicker, type SelectedBaseItem } from "../base-item-picker";
import { DestinationActionBar } from "../destination-action-bar";
import { SpecialistRequirementCallout } from "../specialist-requirement-callout";

const FORGE_OPTIONS: {
  id: ForgeUpgradeId;
  label: string;
  shortHint: string;
}[] = [
  {
    id: "pratear",
    label: "Pratear Arma",
    shortHint: "+4 mortos-vivos · 2× licantropos",
  },
  {
    id: "obra-prima",
    label: "Obra-Prima (10×)",
    shortHint: "+1 atq ou dano / +1 CA",
  },
  {
    id: "obra-prima-superior",
    label: "Obra-Prima Superior (25×)",
    shortHint: "+1 atq e dano / absorve 1",
  },
  {
    id: "adamantina",
    label: "Adamantina",
    shortHint: "+4 natural (atq/dano ou CA)",
  },
  { id: "mitral", label: "Mitral", shortHint: "+5 natural · ½ EV" },
  { id: "plumadeira", label: "Plumadeira (+25%)", shortHint: "Madeira · ½ EV" },
  {
    id: "afiar",
    label: "Afiar Lâmina",
    shortHint: "+1 dano (5 usos) · 5 pp/30cm",
  },
  {
    id: "reparo",
    label: "Reparar Equipamento",
    shortHint: "Tab. 3.12 (⅓, ½, ¾...)",
  },
  {
    id: "adepto",
    label: "Encomenda a Adepto",
    shortHint: "Tab. 4.3 & 4.4 (×1 a ×50)",
  },
];

interface ForgeTabProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
}

export function ForgeTab({
  destination,
  onDestinationChange,
  deductGold,
  onDeductGoldChange,
}: ForgeTabProps) {
  const [upgradeId, setUpgradeId] = useState<ForgeUpgradeId>("pratear");
  const [baseItem, setBaseItem] = useState<SelectedBaseItem>({
    name: "Espada Longa",
    gold: 15,
    ev: 3,
    itemType: "arma",
    category: "weapon",
    description: "Dano 1d8",
    icon: "sword",
    customDamage: "1d8",
    ownedItemId: null,
  });

  const [silverServiceFeePo, setSilverServiceFeePo] = useState<number>(50);
  const [masterworkChoice, setMasterworkChoice] =
    useState<MasterworkWeaponChoice>("attack");
  const [specialMultiplier, setSpecialMultiplier] = useState<number>(50);
  const [bladeSegments, setBladeSegments] = useState<number>(3);
  const [repairKind, setRepairKind] = useState<RepairKindId>("armadura-leve");
  const [repairQty, setRepairQty] = useState<number>(1);
  const [adeptSkill, setAdeptSkill] =
    useState<AdeptSkillLevelId>("profissional");
  const [adeptDifficulty, setAdeptDifficulty] =
    useState<AdeptDifficultyId>("dificil");
  const [adeptUnit, setAdeptUnit] = useState<string>("dias");
  const [adeptRushed, setAdeptRushed] = useState<boolean>(false);

  const calc = useMemo(
    () =>
      calculateForgeUpgrade({
        upgradeId,
        itemName: baseItem.name,
        baseGold: baseItem.gold,
        baseEv: baseItem.ev,
        itemCategory: baseItem.category,
        isExistingOwnedItem: Boolean(baseItem.ownedItemId),
        silverServiceFeePo,
        masterworkChoice,
        bladeSegments30cm: bladeSegments,
        repairKind,
        repairQuantity: repairQty,
        adeptSkill,
        adeptDifficulty,
        adeptUnitLabel: adeptUnit,
        adeptRushed,
        specialMaterialMultiplier: specialMultiplier,
      }),
    [
      upgradeId,
      baseItem,
      silverServiceFeePo,
      masterworkChoice,
      bladeSegments,
      repairKind,
      repairQty,
      adeptSkill,
      adeptDifficulty,
      adeptUnit,
      adeptRushed,
      specialMultiplier,
    ],
  );

  const copyText = useMemo(() => {
    return [
      `Oficina — ${calc.resultName}`,
      `Custo: ${formatGoldSummary(calc.costPo)} PO`,
      `Valor final do item: ${formatGoldSummary(calc.resultingGoldValue)} PO · EV: ${calc.resultingEv}`,
      `Tempo: ${calc.timeText}`,
      `Efeito: ${calc.effectSummary}`,
      `Referência: ${calc.rulesCitation}`,
    ].join("\n");
  }, [calc]);

  const handleApply = () => {
    if (!destination) return;

    const mergedDesc = baseItem.description
      ? `${baseItem.description}\n${calc.effectSummary}`
      : calc.effectSummary;

    const nextAttackBonus =
      calc.attackBonusDelta !== undefined
        ? Number(baseItem.attackBonus ?? 0) + calc.attackBonusDelta
        : baseItem.attackBonus;

    const nextAc =
      calc.acBonusDelta !== undefined
        ? Number(baseItem.customArmorClass ?? 0) + calc.acBonusDelta
        : baseItem.customArmorClass;

    const res = deliverWorkshopItem({
      destination,
      costPo: calc.costPo,
      deductGold,
      upgradeInPlaceItemId: baseItem.ownedItemId ?? null,
      payload: {
        name: calc.resultName,
        type: baseItem.itemType || "equipamento",
        gold: calc.resultingGoldValue,
        ev: calc.resultingEv,
        description:
          upgradeId === "reparo"
            ? baseItem.description || calc.effectSummary
            : mergedDesc,
        icon: baseItem.icon,
        attackBonus: nextAttackBonus,
        customDamage: baseItem.customDamage,
        customArmorClass: nextAc,
        classification: calc.classification,
        usesMax: calc.usesMax ?? baseItem.usesMax,
        usesCurrent: calc.usesMax ?? baseItem.usesCurrent,
      },
    });

    if (!res.ok) {
      toast.error(res.message);
      return;
    }

    toast.success(res.message, {
      description:
        res.debitedPo && res.debitedPo > 0
          ? `-${formatGoldSummary(res.debitedPo)} PO descontados (saldo: ${formatGoldSummary(res.remainingPo ?? 0)} PO).`
          : undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* Seletor de tipo de melhoramento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {FORGE_OPTIONS.map((opt) => {
          const active = upgradeId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setUpgradeId(opt.id);
                if (opt.id === "adamantina") setSpecialMultiplier(50);
                if (opt.id === "mitral") setSpecialMultiplier(75);
              }}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left transition cursor-pointer",
                active
                  ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                  : "border-border/70 bg-card hover:border-primary/40 hover:bg-accent/40",
              )}
            >
              <p className="text-sm font-semibold leading-tight">{opt.label}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {opt.shortHint}
              </p>
            </button>
          );
        })}
      </div>

      {/* Item base */}
      <BaseItemPicker
        value={baseItem}
        onChange={setBaseItem}
        destination={destination}
        label="Item base para forja / melhoramento"
      />

      {/* Parâmetros específicos */}
      <Card className="border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Wrench className="h-4 w-4 text-primary" />
            Opções do Melhoramento
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {upgradeId === "pratear" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">
                  Prata pura exigida (fixo pela regra)
                </Label>
                <Input
                  value="100 pp (10 PO)"
                  disabled
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">
                  Honorários combinados (Alquimista + Armeiro, em PO)
                </Label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={silverServiceFeePo}
                  onChange={(e) =>
                    setSilverServiceFeePo(
                      Math.max(0, Number(e.target.value) || 0),
                    )
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {upgradeId === "obra-prima" && baseItem.category === "weapon" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Bônus de Obra-Prima na arma</Label>
              <Select
                value={masterworkChoice}
                onValueChange={(v) =>
                  setMasterworkChoice(v as MasterworkWeaponChoice)
                }
              >
                <SelectTrigger className="h-8 text-xs w-full sm:max-w-xs min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="attack">
                    +1 nas jogadas de ataque
                  </SelectItem>
                  <SelectItem value="damage">+1 nas jogadas de dano</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {(upgradeId === "adamantina" || upgradeId === "mitral") && (
            <div className="space-y-1 max-w-xs">
              <Label className="text-xs">
                Multiplicador de custo do material (critério do GC)
              </Label>
              <Input
                type="number"
                min={1}
                value={specialMultiplier}
                onChange={(e) =>
                  setSpecialMultiplier(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          )}

          {upgradeId === "afiar" && (
            <div className="space-y-1 max-w-xs">
              <Label className="text-xs">
                Comprimento da lâmina (blocos de 30 cm · 5 pp cada)
              </Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={bladeSegments}
                onChange={(e) =>
                  setBladeSegments(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          )}

          {upgradeId === "reparo" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tipo de reparo (Tabela 3.12)</Label>
                <Select
                  value={repairKind}
                  onValueChange={(v) => setRepairKind(v as RepairKindId)}
                >
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPAIR_KIND_OPTIONS.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id}>
                        {opt.label} ({opt.ruleText})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Quantidade</Label>
                <Input
                  type="number"
                  min={1}
                  value={repairQty}
                  onChange={(e) =>
                    setRepairQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {upgradeId === "adepto" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Nível do Artesão (Tab. 4.3)</Label>
                <Select
                  value={adeptSkill}
                  onValueChange={(v) => setAdeptSkill(v as AdeptSkillLevelId)}
                >
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADEPT_SKILL_OPTIONS.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label} (×{s.costMultiplier} · d20: {s.d20Range})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Dificuldade (Tab. 4.4)</Label>
                <Select
                  value={adeptDifficulty}
                  onValueChange={(v) =>
                    setAdeptDifficulty(v as AdeptDifficultyId)
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADEPT_DIFFICULTY_OPTIONS.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.label} ({d.timeFormula})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tipo de fabricação (unidade)</Label>
                <Select value={adeptUnit} onValueChange={setAdeptUnit}>
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADEPT_TIME_UNITS.map((u) => (
                      <SelectItem key={u.id} value={u.unit}>
                        {u.label} ({u.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <div className="flex items-center gap-2 rounded-lg border px-3 h-8 w-full">
                  <Checkbox
                    id="adept-rushed"
                    checked={adeptRushed}
                    onCheckedChange={(c) => setAdeptRushed(Boolean(c))}
                  />
                  <Label
                    htmlFor="adept-rushed"
                    className="text-xs cursor-pointer"
                  >
                    Apressar fabricação (½ tempo · 2× custo)
                  </Label>
                </div>
              </div>
            </div>
          )}

          {/* Resumo calculado */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hammer className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span className="text-sm font-bold">{calc.resultName}</span>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                EV {calc.resultingEv} · Valor final{" "}
                {formatGoldSummary(calc.resultingGoldValue)} PO
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-background/80 px-3 py-2">
                <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Custo total
                  </p>
                  <p className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300">
                    {formatGoldSummary(calc.costPo)} PO
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/35 bg-sky-500/5 px-3 py-2">
                <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Tempo para ficar pronto
                  </p>
                  <p className="text-xs font-semibold text-foreground leading-snug">
                    {calc.timeText}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-foreground/90">{calc.effectSummary}</p>
            <div className="flex items-center justify-end text-[11px] text-muted-foreground pt-1 border-t border-border/50">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                {calc.rulesCitation}
              </span>
            </div>
          </div>

          {calc.specialistRequirement && (
            <SpecialistRequirementCallout
              title="Requisito de Mestre / Especialista"
              description={calc.specialistRequirement}
            />
          )}

          {calc.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1 text-amber-800 dark:text-amber-300">
              {calc.warnings.map((w) => (
                <p key={w} className="flex items-start gap-1.5 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <DestinationActionBar
        destination={destination}
        onDestinationChange={onDestinationChange}
        costPo={calc.costPo}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        actionLabel={
          baseItem.ownedItemId
            ? "Aplicar melhoramento no item"
            : "Enviar item pronto"
        }
        upgradeInPlaceLabel={baseItem.ownedItemId ? baseItem.name : null}
        onConfirm={handleApply}
        copyText={copyText}
      />
    </div>
  );
}
