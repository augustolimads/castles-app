"use client";

import { Clock, Coins, Plus, ScrollText, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useCompendiumSpells } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  deliverWorkshopItem,
  type WorkshopDestination,
} from "../../data/workshop-apply";
import { calculateScrollCreation } from "../../domain/workshop-rules";
import { DestinationActionBar } from "../destination-action-bar";
import { SpecialistRequirementCallout } from "../specialist-requirement-callout";

interface ChosenScrollSpell {
  id: string;
  name: string;
  level: number;
  summary: string;
}

interface ScrollsTabProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
}

export function ScrollsTab({
  destination,
  onDestinationChange,
  deductGold,
  onDeductGoldChange,
}: ScrollsTabProps) {
  const { spells } = useCompendiumSpells();
  const [chosenSpells, setChosenSpells] = useState<ChosenScrollSpell[]>([
    {
      id: "default-1",
      name: "Mísseis Arcanos",
      level: 1,
      summary: "Dispara mísseis mágicos que acertam automaticamente.",
    },
  ]);
  const [search, setSearch] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualLevel, setManualLevel] = useState<number>(1);
  const [ruleSource, setRuleSource] = useState<"ggc" | "mt">("ggc");
  const [hireHelper, setHireHelper] = useState<boolean>(false);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return spells.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 12);
  }, [spells, search]);

  const calc = useMemo(
    () =>
      calculateScrollCreation({
        spellLevels: chosenSpells.map((s) => s.level),
        ruleSource,
        hireHelper,
      }),
    [chosenSpells, ruleSource, hireHelper],
  );

  const scrollTitle = useMemo(() => {
    if (chosenSpells.length === 0) return "Pergaminho de Feitiço";
    if (chosenSpells.length === 1) {
      return `Pergaminho de ${chosenSpells[0].name}`;
    }
    return `Pergaminho (${chosenSpells.map((s) => s.name).join(", ")})`;
  }, [chosenSpells]);

  const copyText = useMemo(() => {
    const list = chosenSpells
      .map((s) => `- ${s.name} (Nv. ${s.level})`)
      .join("\n");
    return [
      scrollTitle,
      list,
      `Custo total: ${formatGoldSummary(calc.totalCostPo)} PO (Material: ${formatGoldSummary(calc.materialCostPo)} PO${hireHelper ? ` + Ajudante: ${formatGoldSummary(calc.helperCostPo)} PO` : ""})`,
      `Tempo de escrita: ${calc.workHours}h (+ ${calc.restHoursBetweenWork}h descanso entre turnos de 12h · M&T: +${calc.curingDaysMt} dia(s) de repouso)`,
      `Requisito: Conjurador Nv. 7+ · Regra: ${ruleSource === "ggc" ? "GGC Tab. 16.12 (p. 324)" : "M&T (p. 283)"}`,
    ].join("\n");
  }, [scrollTitle, chosenSpells, calc, hireHelper, ruleSource]);

  const handleAddManual = () => {
    const trimmed = manualName.trim();
    if (!trimmed) return;
    setChosenSpells((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        name: trimmed,
        level: manualLevel,
        summary: `Feitiço de ${manualLevel}º nível`,
      },
    ]);
    setManualName("");
  };

  const handleConfirm = () => {
    if (!destination || chosenSpells.length === 0) return;

    const description = chosenSpells
      .map((s) => `• ${s.name} (Nv. ${s.level}): ${s.summary}`)
      .join("\n");

    const res = deliverWorkshopItem({
      destination,
      costPo: calc.totalCostPo,
      deductGold,
      payload: {
        name: scrollTitle,
        type: "tesouro",
        gold: calc.materialCostPo,
        ev: 0,
        quantity: 1,
        icon: "scroll",
        classification: "magica",
        equipSlot: "consumable",
        usesMax: chosenSpells.length,
        usesCurrent: chosenSpells.length,
        description,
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
      <Card className="border-border/70">
        <CardContent className="pt-4 space-y-4 text-xs">
          {/* Buscar feitiço do Compendium */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">
              Adicionar feitiços do Compendium ao pergaminho
            </Label>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Digite o nome de um feitiço do Compendium (ex.: Bola de Fogo, Curar)..."
              className="h-9 text-xs"
            />
            {filteredCatalog.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filteredCatalog.map((spell) => (
                  <button
                    key={spell.id}
                    type="button"
                    onClick={() => {
                      setChosenSpells((prev) => [
                        ...prev,
                        {
                          id: `${spell.id}-${Date.now()}`,
                          name: spell.name,
                          level: spell.level,
                          summary:
                            spell.shortDescription ||
                            `Feitiço de ${spell.level}º nível.`,
                        },
                      ]);
                      setSearch("");
                    }}
                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-[11px] hover:border-primary hover:bg-primary/5 transition cursor-pointer"
                  >
                    <Plus className="h-3 w-3 text-primary" />
                    <span>{spell.name}</span>
                    <span className="font-mono text-muted-foreground">
                      Nv.{spell.level}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Ou adicionar manual */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-7 space-y-1">
              <Label className="text-xs text-muted-foreground">
                Ou adicionar feitiço manualmente
              </Label>
              <Input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddManual()}
                placeholder="Nome do feitiço"
                className="h-8 text-xs"
              />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <Label className="text-xs text-muted-foreground">Nível</Label>
              <Select
                value={String(manualLevel)}
                onValueChange={(v) => setManualLevel(Number(v))}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                    <SelectItem key={`scroll-lvl-${l}`} value={String(l)}>
                      Nível {l}º
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAddManual}
                className="h-8 w-full cursor-pointer text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Incluir
              </Button>
            </div>
          </div>

          {/* Lista de feitiços no pergaminho */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Feitiços inscritos ({chosenSpells.length})
            </Label>
            {chosenSpells.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-muted-foreground">
                Adicione ao menos um feitiço acima.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {chosenSpells.map((s) => (
                  <Badge
                    key={s.id}
                    variant="secondary"
                    className="gap-1.5 py-1 px-2.5 text-xs"
                  >
                    <ScrollText className="h-3 w-3 text-primary" />
                    <span>
                      {s.name} (Nv. {s.level})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setChosenSpells((prev) =>
                          prev.filter((item) => item.id !== s.id),
                        )
                      }
                      className="hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Opções de regra */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Tabela de custos</Label>
              <Select
                value={ruleSource}
                onValueChange={(v) => setRuleSource(v as "ggc" | "mt")}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ggc">
                    Guia do Guardião — Tab. 16.12 (150–950 PO)
                  </SelectItem>
                  <SelectItem value="mt">
                    Monstros & Tesouros (100 PO × nv + 50 PO tinta)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <div className="flex items-center gap-2 rounded-lg border px-3 h-8 w-full">
                <Checkbox
                  id="scroll-helper"
                  checked={hireHelper}
                  onCheckedChange={(c) => setHireHelper(Boolean(c))}
                />
                <Label
                  htmlFor="scroll-helper"
                  className="text-xs cursor-pointer"
                >
                  Contratar mago ajudante (10–20 PO/h)
                </Label>
              </div>
            </div>
          </div>

          {/* Resumo */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">{scrollTitle}</span>
              <Badge variant="outline" className="font-mono text-xs">
                Material: {formatGoldSummary(calc.materialCostPo)} PO
                {hireHelper
                  ? ` · Ajudante: ${formatGoldSummary(calc.helperCostPo)} PO`
                  : ""}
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
                    {formatGoldSummary(calc.totalCostPo)} PO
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
                    {Math.ceil(
                      (calc.workHours + calc.restHoursBetweenWork) / 24,
                    )}{" "}
                    dia(s) ({calc.workHours}h escrita +{" "}
                    {calc.restHoursBetweenWork}h descanso)
                    {ruleSource === "mt"
                      ? ` + ${calc.curingDaysMt} dia(s) de repouso`
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Requisito: Conjurador Nv. 7+. Só pode inscrever feitiços que
              conheça. A cada 12h de escrita exige 12h de descanso.
            </p>
          </div>

          <SpecialistRequirementCallout
            title="Conjurador Experiente (Nv. 7+) Necessário"
            description="Escrever pergaminhos exige um conjurador de pelo menos 7º nível (ou contratar um mago/clérigo ajudante desse calibre) que conheça o feitiço e trabalhe sem interrupções com pergaminho tratado e tintas mágicas."
          />
        </CardContent>
      </Card>

      <DestinationActionBar
        destination={destination}
        onDestinationChange={onDestinationChange}
        costPo={calc.totalCostPo}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        disabled={chosenSpells.length === 0}
        actionLabel="Enviar pergaminho"
        onConfirm={handleConfirm}
        copyText={copyText}
      />
    </div>
  );
}
