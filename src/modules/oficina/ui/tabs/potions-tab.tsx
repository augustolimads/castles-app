"use client";

import { Clock, Coins, Droplets, FlaskConical, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompendiumSpells } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  deliverWorkshopItem,
  type WorkshopDestination,
} from "../../data/workshop-apply";
import {
  calculateExistingPotion,
  calculateNewPotion,
  OFFICIAL_POTIONS_TABLE_16_13,
} from "../../domain/workshop-rules";
import { DestinationActionBar } from "../destination-action-bar";
import { SiegeRollCard } from "../siege-roll-card";
import { SpecialistRequirementCallout } from "../specialist-requirement-callout";

type PotionSubMode = "existing" | "new" | "holy-water";

interface PotionsTabProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
}

export function PotionsTab({
  destination,
  onDestinationChange,
  deductGold,
  onDeductGoldChange,
}: PotionsTabProps) {
  const { spells } = useCompendiumSpells();
  const [subMode, setSubMode] = useState<PotionSubMode>("existing");

  // Poção existente (Tab. 16.13)
  const [selectedPotionName, setSelectedPotionName] = useState<string>(
    OFFICIAL_POTIONS_TABLE_16_13[7].name, // Curar Ferimentos Leves
  );
  const [existingFresh, setExistingFresh] = useState<boolean>(false);
  const [existingQty, setExistingQty] = useState<number>(1);

  // Nova poção (Tab. 16.14)
  const [newPotionName, setNewPotionName] = useState<string>(
    "Poção de Curar Ferimentos Leves",
  );
  const [newSpellLevel, setNewSpellLevel] = useState<number>(1);
  const [hireHelper, setHireHelper] = useState<boolean>(false);
  const [helperLevel, setHelperLevel] = useState<number>(7);
  const [includeLabCost, setIncludeLabCost] = useState<boolean>(false);
  const [newFresh, setNewFresh] = useState<boolean>(false);
  const [spellSearch, setSpellSearch] = useState<string>("");

  // Água benta / profana
  const [waterKind, setWaterKind] = useState<"benta" | "profana">("benta");
  const [waterQty, setWaterQty] = useState<number>(1);
  const [waterSource, setWaterSource] = useState<"ritual" | "templo">("templo");

  const selectedPotion = useMemo(
    () =>
      OFFICIAL_POTIONS_TABLE_16_13.find((p) => p.name === selectedPotionName) ??
      OFFICIAL_POTIONS_TABLE_16_13[0],
    [selectedPotionName],
  );

  const existingCalc = useMemo(
    () =>
      calculateExistingPotion({
        potion: selectedPotion,
        hasFreshIngredients: existingFresh,
        quantity: existingQty,
      }),
    [selectedPotion, existingFresh, existingQty],
  );

  const newCalc = useMemo(
    () =>
      calculateNewPotion({
        spellLevel: newSpellLevel,
        hireHelper,
        helperLevel,
        includeLabCost,
        hasFreshIngredients: newFresh,
      }),
    [newSpellLevel, hireHelper, helperLevel, includeLabCost, newFresh],
  );

  const filteredSpells = useMemo(() => {
    const q = spellSearch.trim().toLowerCase();
    if (!q) return spells.slice(0, 20);
    return spells.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 20);
  }, [spells, spellSearch]);

  const existingPotionTimeText = useMemo(() => {
    const base = selectedPotion.baseCostPo;
    const perUnit =
      base >= 10000
        ? "2 a 4 semanas"
        : base >= 800
          ? "5 a 9 dias"
          : base >= 500
            ? "3 a 5 dias"
            : "1 a 3 dias";
    return `${perUnit} por frasco · preparo em: ${selectedPotion.castingTime}`;
  }, [selectedPotion]);

  const activeCostPo =
    subMode === "existing"
      ? existingCalc.totalCostPo
      : subMode === "new"
        ? newCalc.totalCostPo
        : waterSource === "templo"
          ? waterQty * 30
          : 0;

  const copyText = useMemo(() => {
    if (subMode === "existing") {
      return [
        `Poção: ${selectedPotion.name} (×${existingQty})`,
        `Custo total: ${formatGoldSummary(existingCalc.totalCostPo)} PO${existingFresh ? " (-20% ingredientes frescos)" : ""}`,
        `Momento de conjuração: ${selectedPotion.castingTime}`,
        `Ingrediente principal: ${selectedPotion.mainIngredient}`,
        "Referência: GGC Cap. 16 — Tabela 16.13 (p. 325)",
      ].join("\n");
    }
    if (subMode === "new") {
      return [
        `Nova Poção: ${newPotionName} (Nível ${newCalc.spellLevel})`,
        `Custo total: ${formatGoldSummary(newCalc.totalCostPo)} PO (Material ${newCalc.materialCostPo} PO${hireHelper ? ` + Ajudante ${newCalc.helperTotalPo} PO` : ""}${includeLabCost ? ` + Lab ${newCalc.labCumulativeCostPo} PO` : ""})`,
        `Teste: INT DB ${newCalc.db} + ND ${newCalc.cl} = CD ${newCalc.cd}${newFresh ? " (+1 ingredientes frescos)" : ""}`,
        `Tempo: ${newCalc.hours}h (GGC) / ${newCalc.daysMt} dia(s) (M&T)`,
        "Referência: GGC Cap. 16 — Tabela 16.14 (p. 325) · M&T (p. 283)",
      ].join("\n");
    }
    return [
      `${waterKind === "benta" ? "Água Benta" : "Água Profana"} (×${waterQty} frasco(s) de 0,47 L)`,
      waterSource === "templo"
        ? `Doação mínima em templo: ${waterQty * 30} PO`
        : `Ritual próprio (Abençoar Água em templo/santuário): ${waterQty * 4}h de descanso`,
      "Referência: GGC Cap. 16 — Criando Água Benta (p. 323)",
    ].join("\n");
  }, [
    subMode,
    selectedPotion,
    existingQty,
    existingCalc,
    existingFresh,
    newPotionName,
    newCalc,
    hireHelper,
    includeLabCost,
    newFresh,
    waterKind,
    waterQty,
    waterSource,
  ]);

  const handleConfirm = () => {
    if (!destination) return;

    const payload =
      subMode === "existing"
        ? {
            name: `Poção de ${selectedPotion.name}`,
            type: "tesouro",
            gold: selectedPotion.baseCostPo,
            ev: 0.5,
            quantity: existingQty,
            icon: "potion",
            classification: "magica" as const,
            equipSlot: "consumable" as const,
            usesMax: 1,
            usesCurrent: 1,
            description: `Poção mágica (Tab. 16.13). Momento: ${selectedPotion.castingTime}. Ingrediente principal: ${selectedPotion.mainIngredient}.`,
          }
        : subMode === "new"
          ? {
              name: newPotionName.trim() || `Poção de Nível ${newSpellLevel}`,
              type: "tesouro",
              gold: Math.max(200, newCalc.materialCostPo),
              ev: 0.5,
              quantity: 1,
              icon: "potion",
              classification: "magica" as const,
              equipSlot: "consumable" as const,
              usesMax: 1,
              usesCurrent: 1,
              description: `Poção alquímica de nível ${newCalc.spellLevel}. Criada na oficina (CD ${newCalc.cd}).`,
            }
          : {
              name: waterKind === "benta" ? "Água Benta" : "Água Profana",
              type: "equipamento",
              gold: 30,
              ev: 1,
              quantity: waterQty,
              icon: "potion",
              equipSlot: "consumable" as const,
              usesMax: 1,
              usesCurrent: 1,
              description:
                waterKind === "benta"
                  ? "Frasco de 0,47 L de água santificada (ritual em templo/local sagrado). Eficaz contra mortos-vivos e criaturas profanas."
                  : "Frasco de 0,47 L de água profana (ritual em santuário profano).",
            };

    const res = deliverWorkshopItem({
      destination,
      payload,
      costPo: activeCostPo,
      deductGold,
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
      <Tabs
        value={subMode}
        onValueChange={(v) => setSubMode(v as PotionSubMode)}
      >
        <TabsList className="flex w-full justify-start overflow-x-auto sm:grid sm:grid-cols-3 h-auto gap-1 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsTrigger
            value="existing"
            className="gap-1.5 py-2 px-3 sm:px-2 shrink-0 flex-none sm:flex-1 cursor-pointer text-xs"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Poção Existente
          </TabsTrigger>
          <TabsTrigger
            value="new"
            className="gap-1.5 py-2 px-3 sm:px-2 shrink-0 flex-none sm:flex-1 cursor-pointer text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Nova Poção
          </TabsTrigger>
          <TabsTrigger
            value="holy-water"
            className="gap-1.5 py-2 px-3 sm:px-2 shrink-0 flex-none sm:flex-1 cursor-pointer text-xs"
          >
            <Droplets className="h-3.5 w-3.5" />
            Água Benta / Profana
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {subMode === "existing" && (
        <Card className="border-border/70">
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 space-y-1">
                <Label className="text-xs">Poção oficial (29 receitas)</Label>
                <Select
                  value={selectedPotionName}
                  onValueChange={setSelectedPotionName}
                >
                  <SelectTrigger className="h-9 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OFFICIAL_POTIONS_TABLE_16_13.map((p) => (
                      <SelectItem key={p.name} value={p.name}>
                        {p.name} — {formatGoldSummary(p.baseCostPo)} PO
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Quantidade</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={existingQty}
                  onChange={(e) =>
                    setExistingQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-3 flex items-end">
                <div className="flex items-center gap-2 rounded-lg border px-3 h-9 w-full">
                  <Checkbox
                    id="existing-fresh"
                    checked={existingFresh}
                    onCheckedChange={(c) => setExistingFresh(Boolean(c))}
                  />
                  <Label
                    htmlFor="existing-fresh"
                    className="text-xs cursor-pointer"
                  >
                    Ingrediente fresco (-20%)
                  </Label>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">
                  Poção de {selectedPotion.name}
                  {existingQty > 1 ? ` ×${existingQty}` : ""}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-background/80 px-3 py-2">
                  <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Custo total
                    </p>
                    <p className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300">
                      {formatGoldSummary(existingCalc.totalCostPo)} PO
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
                      {existingPotionTimeText}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <p>
                  <span className="text-muted-foreground">Momento ideal:</span>{" "}
                  <strong>{selectedPotion.castingTime}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Ingrediente:</span>{" "}
                  <strong>{selectedPotion.mainIngredient}</strong>
                </p>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Requisito (M&T p. 283): Mago/Ilusionista Nv. 7+ ou
                Clérigo/Druida Nv. 9+ (ou contratar alquimista).
                {existingCalc.discountPo > 0 &&
                  ` Economia com ingrediente fresco: ${formatGoldSummary(existingCalc.discountPo)} PO.`}
              </p>
            </div>

            <SpecialistRequirementCallout
              title="Alquimista ou Conjurador Experiente Necessário"
              description="Não é qualquer boticário que consegue preparar poções mágicas: exige contratar um Alquimista qualificado ou contar com um Mago/Ilusionista (Nv. 7+) ou Clérigo/Druida (Nv. 9+) que conheça a fórmula e prepare a mistura no momento astronômico/horário exigido."
            />
          </CardContent>
        </Card>
      )}

      {subMode === "new" && (
        <div className="space-y-3">
          <Card className="border-border/70">
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6 space-y-1">
                  <Label className="text-xs">Nome da nova poção</Label>
                  <Input
                    value={newPotionName}
                    onChange={(e) => setNewPotionName(e.target.value)}
                    placeholder="Ex.: Poção de Bola de Fogo"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Nível do Feitiço (0–9)</Label>
                  <Select
                    value={String(newSpellLevel)}
                    onValueChange={(v) => setNewSpellLevel(Number(v))}
                  >
                    <SelectTrigger className="h-8 text-xs w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                        <SelectItem key={`pot-lvl-${lvl}`} value={String(lvl)}>
                          Nível {lvl}º
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Buscar feitiço (opcional)</Label>
                  <Input
                    value={spellSearch}
                    onChange={(e) => setSpellSearch(e.target.value)}
                    placeholder="Filtrar Compendium..."
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              {spellSearch.trim().length >= 2 && filteredSpells.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {filteredSpells.slice(0, 8).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setNewPotionName(`Poção de ${s.name}`);
                        setNewSpellLevel(s.level);
                        setSpellSearch("");
                      }}
                      className="rounded-md border bg-background px-2 py-1 text-[11px] hover:border-primary transition cursor-pointer"
                    >
                      {s.name} (Nv. {s.level})
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <Checkbox
                    id="new-potion-fresh"
                    checked={newFresh}
                    onCheckedChange={(c) => setNewFresh(Boolean(c))}
                  />
                  <Label
                    htmlFor="new-potion-fresh"
                    className="text-xs cursor-pointer"
                  >
                    Ingredientes frescos (+1 no teste)
                  </Label>
                </div>

                <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <Checkbox
                    id="new-potion-lab"
                    checked={includeLabCost}
                    onCheckedChange={(c) => setIncludeLabCost(Boolean(c))}
                  />
                  <Label
                    htmlFor="new-potion-lab"
                    className="text-xs cursor-pointer"
                  >
                    Incluir laboratório (
                    {formatGoldSummary(newCalc.labCumulativeCostPo)} PO)
                  </Label>
                </div>

                <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <Checkbox
                    id="new-potion-helper"
                    checked={hireHelper}
                    onCheckedChange={(c) => setHireHelper(Boolean(c))}
                  />
                  <Label
                    htmlFor="new-potion-helper"
                    className="text-xs cursor-pointer"
                  >
                    Contratar conjurador ajudante
                  </Label>
                </div>
              </div>

              {hireHelper && (
                <div className="max-w-xs space-y-1">
                  <Label className="text-xs">
                    Nível do conjurador contratado (
                    {formatGoldSummary(newCalc.helperHourlyRatePo)} PO/h)
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    value={helperLevel}
                    onChange={(e) =>
                      setHelperLevel(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              )}

              <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold">{newPotionName}</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    CD {newCalc.cd} (12+{newCalc.cl})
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
                        {formatGoldSummary(newCalc.totalCostPo)} PO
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
                        {newCalc.hours} hora(s) (GGC) · {newCalc.daysMt} dia(s)
                        (M&T)
                        {newCalc.spellLevel > 0
                          ? ` (+ 1d6×${newCalc.spellLevel} dias se precisar pesquisar fórmula)`
                          : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-md border bg-background/60 p-2">
                    <p className="text-muted-foreground">Material</p>
                    <p className="font-mono font-semibold">
                      {formatGoldSummary(newCalc.materialCostPo)} PO
                    </p>
                  </div>
                  <div className="rounded-md border bg-background/60 p-2">
                    <p className="text-muted-foreground">Lab. cumulativo</p>
                    <p className="font-mono font-semibold">
                      {formatGoldSummary(newCalc.labCumulativeCostPo)} PO
                    </p>
                  </div>
                  <div className="rounded-md border bg-background/60 p-2">
                    <p className="text-muted-foreground">Ajudante</p>
                    <p className="font-mono font-semibold">
                      {hireHelper
                        ? `${formatGoldSummary(newCalc.helperTotalPo)} PO`
                        : "Não contratado"}
                    </p>
                  </div>
                </div>
              </div>

              <SpecialistRequirementCallout
                title="Alquimista / Conjurador com Laboratório Necessário"
                description="Criar uma nova poção exige um Mago/Ilusionista (Nv. 7+) ou Clérigo/Druida (Nv. 9+) — ou contratar um especialista com experiência equivalente — além de acesso a um laboratório alquímico completo compatível com o nível da poção."
              />
            </CardContent>
          </Card>

          <SiegeRollCard
            title="Teste de Criação da Nova Poção (Inteligência)"
            db={newCalc.db}
            cl={newCalc.cl}
            extraBonus={newCalc.freshIngredientBonus}
            extraBonusLabel="Ingredientes frescos"
            attributeKind="int"
            defaultSheetId={
              destination?.kind === "sheet" ? destination.id : null
            }
          />
        </div>
      )}

      {subMode === "holy-water" && (
        <Card className="border-border/70">
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Tipo</Label>
                <Select
                  value={waterKind}
                  onValueChange={(v) => setWaterKind(v as "benta" | "profana")}
                >
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="benta">Água Benta</SelectItem>
                    <SelectItem value="profana">Água Profana</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Origem</Label>
                <Select
                  value={waterSource}
                  onValueChange={(v) =>
                    setWaterSource(v as "ritual" | "templo")
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="templo">
                      Doação em Templo (30 PO / frasco)
                    </SelectItem>
                    <SelectItem value="ritual">
                      Ritual próprio (Abençoar Água · 4h descanso)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Frascos (0,47 L cada)</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={waterQty}
                  onChange={(e) =>
                    setWaterQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">
                  {waterKind === "benta" ? "Água Benta" : "Água Profana"} ×
                  {waterQty}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-background/80 px-3 py-2">
                  <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Custo
                    </p>
                    <p className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300">
                      {activeCostPo > 0
                        ? `${activeCostPo} PO`
                        : "Sem custo (ritual)"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/35 bg-background/80 px-3 py-2">
                  <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Tempo para ficar pronto
                    </p>
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {waterSource === "ritual"
                        ? `${waterQty * 4} horas (ritual + 4h de descanso por frasco)`
                        : "Imediato (mediante doação em templo)"}
                    </p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {waterSource === "ritual"
                  ? `Requer Clérigo/Druida com acesso a templo/santuário e item ${waterKind === "benta" ? "abençoado" : "amaldiçoado"}.`
                  : "Templos fornecem água benta mediante doação mínima de 30 PO por frasco de 0,47 L (GGC p. 323)."}
              </p>
            </div>

            <SpecialistRequirementCallout
              title="Clérigo / Druida e Local Sagrado Necessários"
              description={
                waterKind === "benta"
                  ? "Exige um Clérigo ou Druida com acesso a um templo, igreja ou bosque sagrado e um item previamente abençoado (ou negociação/doação diretamente com um templo)."
                  : "Exige um Clérigo ou Druida maligno em um santuário profano com um item amaldiçoado."
              }
            />
          </CardContent>
        </Card>
      )}

      <DestinationActionBar
        destination={destination}
        onDestinationChange={onDestinationChange}
        costPo={activeCostPo}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        actionLabel="Enviar poção / frasco"
        onConfirm={handleConfirm}
        copyText={copyText}
      />
    </div>
  );
}
