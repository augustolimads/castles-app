"use client";

import { BookPlus, Clock, Coins, Sparkles } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  deliverWorkshopSpellToSheet,
  type WorkshopDestination,
} from "../../data/workshop-apply";
import {
  calculateNewSpellResearch,
  type NewSpellMode,
} from "../../domain/workshop-rules";
import { DestinationActionBar } from "../destination-action-bar";
import { SiegeRollCard } from "../siege-roll-card";
import { SpecialistRequirementCallout } from "../specialist-requirement-callout";

interface SpellsTabProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
}

export function SpellsTab({
  destination,
  onDestinationChange,
  deductGold,
  onDeductGoldChange,
}: SpellsTabProps) {
  const [spellName, setSpellName] = useState("Relâmpago Direcionado");
  const [spellLevel, setSpellLevel] = useState<number>(3);
  const [mode, setMode] = useState<NewSpellMode>("existing-based");
  const [goldMultiplier, setGoldMultiplier] = useState<1 | 2 | 4>(1);
  const [doubleTime, setDoubleTime] = useState<boolean>(false);
  const [description, setDescription] = useState(
    "Dispara um relâmpago controlado que não ricocheteia em paredes.",
  );

  const sheetDestination: WorkshopDestination | null =
    destination?.kind === "sheet" ? destination : null;

  const calc = useMemo(
    () =>
      calculateNewSpellResearch({
        mode,
        spellLevel,
        goldMultiplier,
        doubleTime,
      }),
    [mode, spellLevel, goldMultiplier, doubleTime],
  );

  const bonusLabelParts: string[] = [];
  if (calc.goldBonus > 0) {
    bonusLabelParts.push(`${goldMultiplier}× ouro (+${calc.goldBonus})`);
  }
  if (calc.timeBonus > 0) {
    bonusLabelParts.push(`2× tempo (+${calc.timeBonus})`);
  }

  const copyText = useMemo(() => {
    return [
      `Novo Feitiço: ${spellName} (Nível ${spellLevel}º)`,
      `Tipo: ${mode === "existing-based" ? "Baseado em feitiço existente (Tab. 16.10)" : "Totalmente novo (Tab. 16.11)"}`,
      `Custo: ${formatGoldSummary(calc.totalCostPo)} PO (${goldMultiplier}× base ${formatGoldSummary(calc.baseCostPo)} PO)`,
      `Tempo de pesquisa: ${calc.totalWeeks} semanas${doubleTime ? " (dobrado: +1 no teste)" : ""}`,
      `Teste SIEGE: DB ${calc.db} + ND ${calc.cl} = CD ${calc.cd}${calc.totalResearchBonus > 0 ? ` · Bônus pesquisa: +${calc.totalResearchBonus}` : ""}`,
      `Requisito: Conjurador Nv. 10+ capaz de lançar feitiços de ${spellLevel}º nível`,
      description ? `Descrição: ${description}` : "",
      "Referência: GGC Cap. 16 — Criando Novos Feitiços (p. 323–324)",
    ]
      .filter(Boolean)
      .join("\n");
  }, [
    spellName,
    spellLevel,
    mode,
    calc,
    goldMultiplier,
    doubleTime,
    description,
  ]);

  const handleConfirm = () => {
    if (!sheetDestination || sheetDestination.kind !== "sheet") {
      toast.error("Selecione uma ficha de personagem para gravar o feitiço.");
      return;
    }

    const res = deliverWorkshopSpellToSheet({
      sheetId: sheetDestination.id,
      costPo: calc.totalCostPo,
      deductGold,
      spell: {
        name: spellName,
        level: spellLevel,
        shortDescription: description.slice(0, 140),
        description: `${description}\n\n[Pesquisado na Oficina — ${mode === "existing-based" ? "Baseado em existente" : "Feitiço novo"} · CD ${calc.cd} · ${calc.totalWeeks} sem.]`,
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
        <CardContent className="pt-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 space-y-1">
              <Label className="text-xs">Nome do novo feitiço</Label>
              <Input
                value={spellName}
                onChange={(e) => setSpellName(e.target.value)}
                placeholder="Ex.: Relâmpago Direcionado"
                className="h-8 text-xs"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <Label className="text-xs">Base da pesquisa</Label>
              <Select
                value={mode}
                onValueChange={(v) => setMode(v as NewSpellMode)}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="existing-based">
                    Baseado em existente (Tab. 16.10)
                  </SelectItem>
                  <SelectItem value="brand-new">
                    Feitiço totalmente novo (Tab. 16.11)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <Label className="text-xs">Nível do Feitiço (0–9)</Label>
              <Select
                value={String(spellLevel)}
                onValueChange={(v) => setSpellLevel(Number(v))}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                    <SelectItem key={`spell-lvl-${l}`} value={String(l)}>
                      Nível {l}º
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs">
                Investimento em ouro (assistentes & componentes puros)
              </Label>
              <Select
                value={String(goldMultiplier)}
                onValueChange={(v) => setGoldMultiplier(Number(v) as 1 | 2 | 4)}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1× Custo mínimo (bônus +0)</SelectItem>
                  <SelectItem value="2">
                    2× Custo mínimo (+1 no teste)
                  </SelectItem>
                  <SelectItem value="4">
                    4× Custo mínimo (+2 no teste)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 rounded-lg border px-3 h-8">
              <Checkbox
                id="spell-double-time"
                checked={doubleTime}
                onCheckedChange={(c) => setDoubleTime(Boolean(c))}
              />
              <Label
                htmlFor="spell-double-time"
                className="text-xs cursor-pointer"
              >
                Dobrar tempo de pesquisa (+1 no teste)
              </Label>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Descrição / efeito do feitiço</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva alcance, duração, jogada de proteção e efeitos..."
              className="min-h-20 text-xs"
            />
          </div>

          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookPlus className="h-4 w-4 text-indigo-500" />
                <span className="text-sm font-bold">
                  {spellName || "Novo Feitiço"} (Nv. {spellLevel}º)
                </span>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                CD {calc.cd} (12+{calc.cl}) · Bônus +{calc.totalResearchBonus}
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
                    {calc.totalWeeks} semanas ({calc.totalWeeks * 7} dias de
                    pesquisa)
                  </p>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Sparkles className="h-3 w-3 shrink-0" />
              Requisito (GGC p. 324): Conjurador Nv. 10+ capaz de lançar o nível
              desejado. Em caso de falha, o ouro é perdido e a pesquisa recomeça
              do zero.
            </p>
          </div>

          <SpecialistRequirementCallout
            title="Conjurador de Alto Nível (Nv. 10+) Necessário"
            description="Apenas conjuradores de 10º nível ou superior (capazes de lançar o círculo desejado) podem pesquisar novos feitiços — caso contrário, é preciso contratar um arquimago ou conjurador especialista disposto a dedicar semanas à pesquisa."
          />
        </CardContent>
      </Card>

      <SiegeRollCard
        title="Teste de Pesquisa de Novo Feitiço (INT ou SAB)"
        db={calc.db}
        cl={calc.cl}
        extraBonus={calc.totalResearchBonus}
        extraBonusLabel={bonusLabelParts.join(" + ")}
        attributeKind="int-or-wis"
        defaultSheetId={
          sheetDestination?.kind === "sheet" ? sheetDestination.id : null
        }
      />

      <DestinationActionBar
        destination={sheetDestination}
        onDestinationChange={onDestinationChange}
        costPo={calc.totalCostPo}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        sheetsOnly
        disabled={!spellName.trim()}
        actionLabel="Adicionar feitiço à ficha"
        onConfirm={handleConfirm}
        copyText={copyText}
      />
    </div>
  );
}
