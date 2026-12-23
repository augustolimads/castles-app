"use client";

import {
  AlertTriangle,
  BatteryCharging,
  Clock,
  Coins,
  Sparkles,
  WandSparkles,
} from "lucide-react";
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
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  deliverWorkshopItem,
  type WorkshopDestination,
} from "../../data/workshop-apply";
import {
  calculateMagicItemCreation,
  MAGIC_EFFECT_OPTIONS,
  type MagicCreationMethod,
  type MagicEffectKindId,
  type XpDonorSource,
} from "../../domain/workshop-rules";
import { BaseItemPicker, type SelectedBaseItem } from "../base-item-picker";
import { DestinationActionBar } from "../destination-action-bar";
import { SpecialistRequirementCallout } from "../specialist-requirement-callout";

interface MagicItemsTabProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
}

export function MagicItemsTab({
  destination,
  onDestinationChange,
  deductGold,
  onDeductGoldChange,
}: MagicItemsTabProps) {
  const [subMode, setSubMode] = useState<"create" | "recharge">("create");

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

  // Criação de item mágico
  const [method, setMethod] = useState<MagicCreationMethod>("gold");
  const [effectKind, setEffectKind] =
    useState<MagicEffectKindId>("bonus-magico");
  const [casterType, setCasterType] = useState<"arcano" | "divino">("arcano");
  const [bonusValue, setBonusValue] = useState<number>(1);
  const [spellLevel, setSpellLevel] = useState<number>(3);
  const [casterLevel, setCasterLevel] = useState<number>(9);
  const [mrPoints, setMrPoints] = useState<number>(2);
  const [chargesPerDay, setChargesPerDay] = useState<number>(0);
  const [noSlot, setNoSlot] = useState<boolean>(false);
  const [materialCompPo, setMaterialCompPo] = useState<number>(0);
  const [needsMasterwork, setNeedsMasterwork] = useState<boolean>(true);
  const [isMithril, setIsMithril] = useState<boolean>(false);
  const [includeLab, setIncludeLab] = useState<boolean>(false);
  const [glowingAura, setGlowingAura] = useState<boolean>(false);
  const [customEffectNote, setCustomEffectNote] = useState<string>("");

  // XP method
  const [xpSource, setXpSource] = useState<XpDonorSource>("class-ability");
  const [abilityLvlXp, setAbilityLvlXp] = useState<number>(5);
  const [monsterHd, setMonsterHd] = useState<number>(4);
  const [spellCountXp, setSpellCountXp] = useState<number>(1);
  const [splitXp, setSplitXp] = useState<boolean>(true);

  // Recarga de varinha / cajado / bastão
  const [rechargeItem, setRechargeItem] = useState<SelectedBaseItem>({
    name: "Varinha de Mísseis Arcanos",
    gold: 1500,
    ev: 1,
    itemType: "tesouro",
    category: "other",
    description: "Varinha arcana com cargas.",
    icon: "wand",
    usesCurrent: 10,
    usesMax: 50,
    ownedItemId: null,
  });
  const [chargesToAdd, setChargesToAdd] = useState<number>(10);
  const [nonSpellPower, setNonSpellPower] = useState<boolean>(false);
  const [patternGemCostPo, setPatternGemCostPo] = useState<number>(1000);

  const selectedEffectMeta = useMemo(
    () =>
      MAGIC_EFFECT_OPTIONS.find((e) => e.id === effectKind) ??
      MAGIC_EFFECT_OPTIONS[0],
    [effectKind],
  );

  const calc = useMemo(
    () =>
      calculateMagicItemCreation({
        method,
        effectKind,
        casterType,
        bonusValue,
        spellLevel,
        casterLevel,
        mrPoints,
        chargesPerDayLimit: chargesPerDay,
        doesNotOccupySlot: noSlot,
        materialComponentPo: materialCompPo,
        requiresMasterworkBase:
          needsMasterwork &&
          (baseItem.category === "weapon" || baseItem.category === "armor"),
        baseItemGold: baseItem.gold,
        isMithrilBase: isMithril,
        includeLabCost: includeLab,
        xpSource,
        abilityLevelForXp: abilityLvlXp,
        monsterHd,
        splitXpWithDonor: splitXp,
        spellCountForXp: spellCountXp,
      }),
    [
      method,
      effectKind,
      casterType,
      bonusValue,
      spellLevel,
      casterLevel,
      mrPoints,
      chargesPerDay,
      noSlot,
      materialCompPo,
      needsMasterwork,
      baseItem,
      isMithril,
      includeLab,
      xpSource,
      abilityLvlXp,
      monsterHd,
      splitXp,
      spellCountXp,
    ],
  );

  const resultingItemName = useMemo(() => {
    const clean = baseItem.name.trim() || "Item Mágico";
    if (effectKind === "bonus-magico") {
      return `${clean} +${bonusValue}`;
    }
    return clean;
  }, [baseItem.name, effectKind, bonusValue]);

  const maxCharges = Math.max(1, rechargeItem.usesMax || 50);
  const currentCharges = Math.max(0, rechargeItem.usesCurrent ?? 0);
  const nextCharges = Math.min(maxCharges, currentCharges + chargesToAdd);
  const actualAddedCharges = Math.max(0, nextCharges - currentCharges);
  const rechargeCostPo = nonSpellPower ? patternGemCostPo : 0;

  const copyText = useMemo(() => {
    if (subMode === "recharge") {
      return [
        `Recarga — ${rechargeItem.name}`,
        `Cargas: ${currentCharges}/${maxCharges} → ${nextCharges}/${maxCharges} (+${actualAddedCharges})`,
        `Tempo (M&T): ${actualAddedCharges} dia(s) (máx. 1 feitiço/dia)`,
        nonSpellPower
          ? `Poder sem feitiço direto: exige pesquisa + gema com padrão interno (${formatGoldSummary(patternGemCostPo)} PO) + Mago Nv. 9+ / Clérigo Nv. 12+`
          : "Lançar o feitiço correspondente (ou o mais fraco do cajado) no item.",
        "Referência: GGC Cap. 16 (p. 322) · M&T (p. 284)",
      ].join("\n");
    }
    return [
      `Item Mágico: ${resultingItemName}`,
      `Efeito: ${selectedEffectMeta.label}${customEffectNote ? ` — ${customEffectNote}` : ""}`,
      method === "gold"
        ? `Custo em Ouro: ${formatGoldSummary(calc.totalGoldCostPo)} PO (Base: ${formatGoldSummary(calc.baseMagicPricePo)} PO${calc.masterworkAddOnPo > 0 ? ` + Obra-Prima: ${formatGoldSummary(calc.masterworkAddOnPo)} PO` : ""}${calc.labCostPo > 0 ? ` + Lab: ${formatGoldSummary(calc.labCostPo)} PO` : ""})`
        : `Custo em XP: ${calc.totalXpCost.toLocaleString("pt-BR")} XP${splitXp ? ` (${calc.xpPerPerson.toLocaleString("pt-BR")} XP cada entre conjurador e doador)` : ""}${calc.totalGoldCostPo > 0 ? ` + ${formatGoldSummary(calc.totalGoldCostPo)} PO materiais` : ""}`,
      `Tempo: ${calc.timeText}`,
      `Requisito: Conjurador ${casterType} Nv. ${calc.minCasterLevelRequired}+`,
      "Referência: M&T — Criando Itens Incomuns & Calculando Custo (p. 283–285)",
    ].join("\n");
  }, [
    subMode,
    rechargeItem,
    currentCharges,
    maxCharges,
    nextCharges,
    actualAddedCharges,
    nonSpellPower,
    patternGemCostPo,
    resultingItemName,
    selectedEffectMeta,
    customEffectNote,
    method,
    calc,
    splitXp,
    casterType,
  ]);

  const handleConfirm = () => {
    if (!destination) return;

    if (subMode === "recharge") {
      const res = deliverWorkshopItem({
        destination,
        costPo: rechargeCostPo,
        deductGold,
        upgradeInPlaceItemId: rechargeItem.ownedItemId ?? null,
        payload: {
          name: rechargeItem.name,
          type: rechargeItem.itemType || "tesouro",
          gold: rechargeItem.gold,
          ev: rechargeItem.ev,
          description: rechargeItem.description || "Item mágico recarregado.",
          icon: rechargeItem.icon || "wand",
          classification: "magica",
          equipSlot: "consumable",
          usesMax: maxCharges,
          usesCurrent: nextCharges,
        },
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        `${rechargeItem.name} recarregado para ${nextCharges}/${maxCharges} cargas!`,
      );
      return;
    }

    const isWandOrStaff = effectKind === "varinha-cajado";
    const isWeaponBonus =
      effectKind === "bonus-magico" && baseItem.category === "weapon";
    const isArmorBonus =
      effectKind === "bonus-magico" && baseItem.category === "armor";

    const descLines = [
      baseItem.description,
      `Encantamento: ${selectedEffectMeta.label}${customEffectNote ? ` — ${customEffectNote}` : ""}.`,
      glowingAura ? "Emite aura brilhante mágica." : "",
    ].filter(Boolean);

    const res = deliverWorkshopItem({
      destination,
      costPo: calc.totalGoldCostPo,
      deductGold,
      upgradeInPlaceItemId: baseItem.ownedItemId ?? null,
      payload: {
        name: resultingItemName,
        type:
          baseItem.category === "weapon"
            ? "arma"
            : baseItem.category === "armor"
              ? "armadura"
              : "tesouro",
        gold: Math.max(
          baseItem.gold,
          calc.baseMagicPricePo + calc.masterworkAddOnPo,
        ),
        ev: baseItem.ev,
        description: descLines.join("\n"),
        icon: isWandOrStaff ? "wand" : baseItem.icon || "ring",
        classification: "magica",
        ...(isWeaponBonus
          ? {
              attackBonus: Number(baseItem.attackBonus ?? 0) + bonusValue,
              customDamage: baseItem.customDamage,
            }
          : {}),
        ...(isArmorBonus
          ? {
              customArmorClass:
                Number(baseItem.customArmorClass ?? 0) + bonusValue,
            }
          : {}),
        ...(isWandOrStaff
          ? { equipSlot: "consumable" as const, usesMax: 50, usesCurrent: 50 }
          : {}),
      },
    });

    if (!res.ok) {
      toast.error(res.message);
      return;
    }

    toast.success(res.message, {
      description:
        method === "xp"
          ? `Lembre-se de descontar ${calc.xpPerPerson.toLocaleString("pt-BR")} XP do conjurador${splitXp ? " e do doador" : ""}.`
          : res.debitedPo && res.debitedPo > 0
            ? `-${formatGoldSummary(res.debitedPo)} PO descontados (saldo: ${formatGoldSummary(res.remainingPo ?? 0)} PO).`
            : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <Tabs
        value={subMode}
        onValueChange={(v) => setSubMode(v as "create" | "recharge")}
      >
        <TabsList className="flex w-full justify-start overflow-x-auto sm:grid sm:grid-cols-2 h-auto gap-1 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsTrigger
            value="create"
            className="gap-1.5 py-2 px-3 sm:px-2 shrink-0 flex-none sm:flex-1 cursor-pointer text-xs"
          >
            <WandSparkles className="h-3.5 w-3.5" />
            Criar / Encantar Item
          </TabsTrigger>
          <TabsTrigger
            value="recharge"
            className="gap-1.5 py-2 px-3 sm:px-2 shrink-0 flex-none sm:flex-1 cursor-pointer text-xs"
          >
            <BatteryCharging className="h-3.5 w-3.5" />
            Recarregar Varinha / Cajado
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {subMode === "create" ? (
        <>
          <BaseItemPicker
            value={baseItem}
            onChange={setBaseItem}
            destination={destination}
            label="Item base para encantamento"
          />

          <Card className="border-border/70">
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">
                    Método de criação (M&T p. 284)
                  </Label>
                  <Select
                    value={method}
                    onValueChange={(v) => setMethod(v as MagicCreationMethod)}
                  >
                    <SelectTrigger className="h-8 text-xs w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gold">
                        Por Ouro (semanas · Tabela de Custos)
                      </SelectItem>
                      <SelectItem value="xp">
                        Por XP / Força Vital (dias · PPE)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Tradição do Conjurador</Label>
                  <Select
                    value={casterType}
                    onValueChange={(v) =>
                      setCasterType(v as "arcano" | "divino")
                    }
                  >
                    <SelectTrigger className="h-8 text-xs w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="arcano">
                        Mago / Ilusionista (Nv. 9+)
                      </SelectItem>
                      <SelectItem value="divino">
                        Clérigo / Druida (Nv. 12+)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Nível do Conjurador</Label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    value={casterLevel}
                    onChange={(e) =>
                      setCasterLevel(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6 space-y-1">
                  <Label className="text-xs">Tipo de Efeito Mágico</Label>
                  <Select
                    value={effectKind}
                    onValueChange={(v) => setEffectKind(v as MagicEffectKindId)}
                  >
                    <SelectTrigger className="h-8 text-xs w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MAGIC_EFFECT_OPTIONS.map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedEffectMeta.usesBonusValue && (
                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-xs">Bônus (+1 a +5)</Label>
                    <Select
                      value={String(bonusValue)}
                      onValueChange={(v) => setBonusValue(Number(v))}
                    >
                      <SelectTrigger className="h-8 text-xs w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5].map((b) => (
                          <SelectItem key={b} value={String(b)}>
                            +{b}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {selectedEffectMeta.usesSpellAndCasterLevel && (
                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-xs">Nível do Feitiço (0–9)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={9}
                      value={spellLevel}
                      onChange={(e) =>
                        setSpellLevel(
                          Math.max(0, Math.min(9, Number(e.target.value) || 0)),
                        )
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                )}

                {selectedEffectMeta.usesMrPoints && (
                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-xs">Pontos de RM</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={mrPoints}
                      onChange={(e) =>
                        setMrPoints(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                )}

                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Comp. material extra (PO)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={materialCompPo}
                    onChange={(e) =>
                      setMaterialCompPo(
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              {method === "gold" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Limite de cargas/dia (0 = sem limite)
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={10}
                      value={chargesPerDay}
                      onChange={(e) =>
                        setChargesPerDay(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="flex items-center gap-2 rounded-lg border px-3 h-8 w-full">
                      <Checkbox
                        id="magic-no-slot"
                        checked={noSlot}
                        onCheckedChange={(c) => setNoSlot(Boolean(c))}
                      />
                      <Label
                        htmlFor="magic-no-slot"
                        className="text-xs cursor-pointer"
                      >
                        Não ocupa slot (×2)
                      </Label>
                    </div>
                  </div>
                  <div className="flex items-end">
                    <div className="flex items-center gap-2 rounded-lg border px-3 h-8 w-full">
                      <Checkbox
                        id="magic-lab"
                        checked={includeLab}
                        onCheckedChange={(c) => setIncludeLab(Boolean(c))}
                      />
                      <Label
                        htmlFor="magic-lab"
                        className="text-xs cursor-pointer"
                      >
                        Incluir laboratório
                      </Label>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border bg-muted/20 p-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Fonte da habilidade (XP)</Label>
                    <Select
                      value={xpSource}
                      onValueChange={(v) => setXpSource(v as XpDonorSource)}
                    >
                      <SelectTrigger className="h-8 text-xs w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="class-ability">
                          Feitiço / Hab. de Classe (PPE do nível)
                        </SelectItem>
                        <SelectItem value="racial">
                          Habilidade Racial (5.000 XP)
                        </SelectItem>
                        <SelectItem value="monster">
                          Habilidade de Monstro (5.000 × DV)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {xpSource === "class-ability" && (
                    <>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          Nível da classe p/ a habilidade (1–12)
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          max={12}
                          value={abilityLvlXp}
                          onChange={(e) =>
                            setAbilityLvlXp(
                              Math.max(
                                1,
                                Math.min(12, Number(e.target.value) || 1),
                              ),
                            )
                          }
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          Qtd. feitiços/habilidades
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          value={spellCountXp}
                          onChange={(e) =>
                            setSpellCountXp(
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                    </>
                  )}

                  {xpSource === "monster" && (
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Dados de Vida (DV) do monstro
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={30}
                        value={monsterHd}
                        onChange={(e) =>
                          setMonsterHd(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-3 flex items-center gap-2">
                    <Checkbox
                      id="magic-split-xp"
                      checked={splitXp}
                      onCheckedChange={(c) => setSplitXp(Boolean(c))}
                    />
                    <Label
                      htmlFor="magic-split-xp"
                      className="text-xs cursor-pointer"
                    >
                      Dividir custo de XP igualmente entre conjurador e doador
                    </Label>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(baseItem.category === "weapon" ||
                  baseItem.category === "armor") && (
                  <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                    <Checkbox
                      id="magic-masterwork"
                      checked={needsMasterwork}
                      onCheckedChange={(c) => setNeedsMasterwork(Boolean(c))}
                    />
                    <Label
                      htmlFor="magic-masterwork"
                      className="text-xs cursor-pointer"
                    >
                      Incluir base Obra-Prima (10×)
                    </Label>
                  </div>
                )}
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                  <Checkbox
                    id="magic-mithril"
                    checked={isMithril}
                    onCheckedChange={(c) => setIsMithril(Boolean(c))}
                  />
                  <Label
                    htmlFor="magic-mithril"
                    className="text-xs cursor-pointer"
                  >
                    Material Mitral (dispensa 3×)
                  </Label>
                </div>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                  <Checkbox
                    id="magic-aura"
                    checked={glowingAura}
                    onCheckedChange={(c) => setGlowingAura(Boolean(c))}
                  />
                  <Label
                    htmlFor="magic-aura"
                    className="text-xs cursor-pointer"
                  >
                    Emite aura brilhante
                  </Label>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  Descrição adicional do poder (opcional)
                </Label>
                <Input
                  value={customEffectNote}
                  onChange={(e) => setCustomEffectNote(e.target.value)}
                  placeholder="Ex.: Conjura Bola de Fogo (50 cargas), palavra de comando 'Ignis'..."
                  className="h-8 text-xs"
                />
              </div>

              {/* Resumo */}
              <div className="rounded-xl border border-purple-500/35 bg-purple-500/5 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-purple-500" />
                    <span className="text-sm font-bold">
                      {resultingItemName}
                    </span>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs">
                    Nível mín.: {calc.minCasterLevelRequired}º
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
                        {calc.totalGoldCostPo > 0
                          ? `${formatGoldSummary(calc.totalGoldCostPo)} PO`
                          : ""}
                        {calc.totalGoldCostPo > 0 && calc.totalXpCost > 0
                          ? " + "
                          : ""}
                        {calc.totalXpCost > 0
                          ? `${calc.totalXpCost.toLocaleString("pt-BR")} XP${splitXp ? ` (${calc.xpPerPerson.toLocaleString("pt-BR")} cada)` : ""}`
                          : calc.totalGoldCostPo === 0
                            ? "0 PO"
                            : ""}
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

                <p className="text-[11px] text-muted-foreground">
                  Fórmula: {selectedEffectMeta.formulaHint}
                  {calc.masterworkAddOnPo > 0
                    ? ` · Base Obra-Prima: +${formatGoldSummary(calc.masterworkAddOnPo)} PO`
                    : ""}
                  {calc.labCostPo > 0
                    ? ` · Laboratório: +${formatGoldSummary(calc.labCostPo)} PO`
                    : ""}
                </p>
              </div>

              <SpecialistRequirementCallout
                title="Mestre Conjurador, Laboratório e Artesão Necessários"
                description="Criar itens mágicos é raríssimo: exige um Mago/Ilusionista Nv. 9+ ou Clérigo/Druida Nv. 12+ (mínimo 3× o bônus mágico, salvo com mitral), laboratório alquímico equipado e o feitiço de ritual de criação. Para armas e armaduras mágicas, também exige uma peça Obra-Prima forjada por um Mestre Armeiro."
              />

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
        </>
      ) : (
        <>
          <BaseItemPicker
            value={rechargeItem}
            onChange={setRechargeItem}
            destination={destination}
            label="Varinha / Cajado / Bastão para recarga"
          />

          <Card className="border-border/70">
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Cargas atuais</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={currentCharges}
                    onChange={(e) =>
                      setRechargeItem((prev) => ({
                        ...prev,
                        usesCurrent: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    Capacidade máxima (padrão 50)
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={maxCharges}
                    onChange={(e) =>
                      setRechargeItem((prev) => ({
                        ...prev,
                        usesMax: Math.max(1, Number(e.target.value) || 50),
                      }))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Cargas a adicionar</Label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={chargesToAdd}
                    onChange={(e) =>
                      setChargesToAdd(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="flex items-center gap-2 rounded-lg border px-3 h-8">
                  <Checkbox
                    id="recharge-non-spell"
                    checked={nonSpellPower}
                    onCheckedChange={(c) => setNonSpellPower(Boolean(c))}
                  />
                  <Label
                    htmlFor="recharge-non-spell"
                    className="text-xs cursor-pointer"
                  >
                    Poder sem feitiço direto (exige gema com padrão)
                  </Label>
                </div>
                {nonSpellPower && (
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Custo da gema com padrão interno (PO)
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={patternGemCostPo}
                      onChange={(e) =>
                        setPatternGemCostPo(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold">{rechargeItem.name}</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {currentCharges}/{maxCharges} → {nextCharges}/{maxCharges}{" "}
                    cargas
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-background/80 px-3 py-2">
                    <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        Custo
                      </p>
                      <p className="text-sm font-bold font-mono text-amber-700 dark:text-amber-300">
                        {rechargeCostPo > 0
                          ? `${formatGoldSummary(rechargeCostPo)} PO`
                          : "Sem custo (feitiços diários)"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/35 bg-sky-500/5 px-3 py-2">
                    <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        Tempo para recarregar
                      </p>
                      <p className="text-xs font-semibold text-foreground leading-snug">
                        {actualAddedCharges} dia(s) (máx. 1 carga/feitiço por
                        dia · M&T p. 284)
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Cajados com vários feitiços aceitam o feitiço mais fraco (GGC
                  p. 322).
                  {nonSpellPower &&
                    " Poderes sem feitiço exigem pesquisa prévia + Mago Nv. 9+ ou Clérigo Nv. 12+ e gema com padrão esmagada."}
                </p>
              </div>

              {nonSpellPower && (
                <SpecialistRequirementCallout
                  title="Sábio e Conjurador Experiente Necessários"
                  description="Recarregar um bastão ou cajado cujo poder não corresponde a um feitiço direto exige contratar um Sábio experiente para pesquisa, um Mago Nv. 9+ (arcano) ou Clérigo Nv. 12+ (sagrado) e esmagar uma gema com padrão interno em infusão líquida."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      <DestinationActionBar
        destination={destination}
        onDestinationChange={onDestinationChange}
        costPo={subMode === "create" ? calc.totalGoldCostPo : rechargeCostPo}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        actionLabel={
          subMode === "recharge"
            ? rechargeItem.ownedItemId
              ? "Recarregar cargas no item"
              : "Enviar item recarregado"
            : baseItem.ownedItemId
              ? "Aplicar encantamento no item"
              : "Enviar item mágico"
        }
        upgradeInPlaceLabel={
          subMode === "create"
            ? baseItem.ownedItemId
              ? baseItem.name
              : null
            : rechargeItem.ownedItemId
              ? rechargeItem.name
              : null
        }
        onConfirm={handleConfirm}
        copyText={copyText}
      />
    </div>
  );
}
