"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Dices,
  HeartHandshake,
  Search,
  Swords,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
import type { WorkshopDestination } from "@/modules/oficina/data/workshop-apply";
import {
  buildHirelingSummaryText,
  createHirelingRecord,
  payHirelingFromDestination,
  promoteHirelingToNpcSheet,
} from "../../data/use-hirelings";
import {
  calculateHenchmanHire,
  calculateHenchmanSearch,
  DEFAULT_NPC_PROFILE,
  formatPo,
  generateNpcProfile,
  HENCHMAN_CLASSES_TABLE_4_8,
  HENCHMAN_COMPATIBILITY_TABLE_4_16,
  HENCHMAN_DUTIES_TABLE_4_15,
  HENCHMAN_GOALS_TABLE_4_14,
  HENCHMAN_INITIAL_FEE_TABLE_4_11,
  HENCHMAN_PAY_TABLE_4_10,
  HENCHMAN_SEARCH_METHODS_TABLE_4_9,
  HENCHMAN_SUPPLIES_TABLE_4_12,
  HENCHMAN_TREASURE_TABLE_4_13,
  type LoyaltyTier,
  type NpcLifeProfile,
  rollHenchmanClass,
} from "../../domain/hireling-rules";
import {
  CharismaCheckCard,
  type CharismaRollOutcome,
} from "../charisma-check-card";
import { HireConfirmModal } from "../hire-confirm-modal";

interface HenchmenTabProps {
  groupId: string;
  onGroupIdChange: (id: string) => void;
  payer: WorkshopDestination | null;
  onPayerChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (checked: boolean) => void;
}

export function HenchmenTab({
  groupId,
  onGroupIdChange,
  payer,
  onPayerChange,
  deductGold,
  onDeductGoldChange,
}: HenchmenTabProps) {
  const [profile, setProfile] = useState<NpcLifeProfile>(DEFAULT_NPC_PROFILE);
  const [classId, setClassId] = useState<string>("combatente");
  const [level, setLevel] = useState<number>(2);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setProfile(generateNpcProfile());
  }, []);

  // Acordeões recolhidos por padrão para manter a tela limpa
  const [showSearchRoll, setShowSearchRoll] = useState(false);
  const [showHireRoll, setShowHireRoll] = useState(false);

  // Métodos de Busca (Tab. 4.9)
  const [selectedMethods, setSelectedMethods] = useState<string[]>(["guilda"]);

  // Termos do Contrato (Tab. 4.11–4.16)
  const [initialFeeId, setInitialFeeId] = useState<string>("padrao");
  const [suppliesId, setSuppliesId] = useState<string>("padrao");
  const [treasureId, setTreasureId] = useState<string>("padrao");
  const [goalsId, setGoalsId] = useState<string>("alguma-algum");
  const [dutiesId, setDutiesId] = useState<string>("igualdade-padrao");
  const [compatibilityId, setCompatibilityId] = useState<string>("neutra");

  // Resultado opcional do teste de contratação/lealdade (Tab. 4.17)
  const [rolledLoyalty, setRolledLoyalty] = useState<LoyaltyTier | null>(null);

  const henchmanClass =
    HENCHMAN_CLASSES_TABLE_4_8.find((c) => c.id === classId) ??
    HENCHMAN_CLASSES_TABLE_4_8[0];
  const initialFee =
    HENCHMAN_INITIAL_FEE_TABLE_4_11.find((o) => o.id === initialFeeId) ??
    HENCHMAN_INITIAL_FEE_TABLE_4_11[2];
  const supplies =
    HENCHMAN_SUPPLIES_TABLE_4_12.find((o) => o.id === suppliesId) ??
    HENCHMAN_SUPPLIES_TABLE_4_12[3];
  const treasure =
    HENCHMAN_TREASURE_TABLE_4_13.find((o) => o.id === treasureId) ??
    HENCHMAN_TREASURE_TABLE_4_13[2];
  const goals =
    HENCHMAN_GOALS_TABLE_4_14.find((o) => o.id === goalsId) ??
    HENCHMAN_GOALS_TABLE_4_14[2];
  const duties =
    HENCHMAN_DUTIES_TABLE_4_15.find((o) => o.id === dutiesId) ??
    HENCHMAN_DUTIES_TABLE_4_15[2];
  const compatibility =
    HENCHMAN_COMPATIBILITY_TABLE_4_16.find((o) => o.id === compatibilityId) ??
    HENCHMAN_COMPATIBILITY_TABLE_4_16[2];

  const searchCalc = useMemo(
    () =>
      calculateHenchmanSearch({
        selectedMethodIds: selectedMethods,
        targetLevel: level,
      }),
    [selectedMethods, level],
  );

  const hireCalc = useMemo(
    () =>
      calculateHenchmanHire({
        henchmanClass,
        level,
        initialFee,
        supplies,
        treasure,
        goals,
        duties,
        compatibility,
      }),
    [
      henchmanClass,
      level,
      initialFee,
      supplies,
      treasure,
      goals,
      duties,
      compatibility,
    ],
  );

  const toggleMethod = (id: string) => {
    setSelectedMethods((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleRollClass = () => {
    const res = rollHenchmanClass();
    setClassId(res.henchmanClass.id);
    toast.success(`1d20 = ${res.d20} → Classe: ${res.henchmanClass.name}`);
  };

  const handleLoyaltyRolled = (outcome: CharismaRollOutcome) => {
    if (outcome.loyaltyTier) {
      setRolledLoyalty(outcome.loyaltyTier);
    }
  };

  const termsSummary = [
    `Taxa inicial: ${initialFee.label}`,
    `Suprimentos: ${supplies.label}`,
    `Tesouro: ${treasure.label}`,
    `Objetivos: ${goals.label}`,
    `Responsabilidades: ${duties.label}`,
    `Compatibilidade: ${compatibility.label}`,
  ].join(" · ");

  const contractSummary = `${henchmanClass.name} Nv. ${level} · Inicial ${formatPo(hireCalc.adjustedInitialPo)} · ${formatPo(hireCalc.monthlyPayPo)}/mês · ND ${hireCalc.totalCl >= 0 ? `+${hireCalc.totalCl}` : hireCalc.totalCl}`;

  const summaryText = useMemo(
    () =>
      buildHirelingSummaryText({
        profile,
        categoryLabel: "Capanga (Seguidor)",
        role: henchmanClass.name,
        level,
        costSummary: `Inicial ${formatPo(hireCalc.adjustedInitialPo)} · Mensal ${formatPo(hireCalc.monthlyPayPo)}/mês`,
        difficultySummary: `Contratação: ND ${hireCalc.totalCl >= 0 ? `+${hireCalc.totalCl}` : hireCalc.totalCl} (Teste de Carisma)`,
        extraLines: [
          `**Estatísticas Base**: DV d${henchmanClass.hitDie} · CA ~${henchmanClass.defaultAc} · Primário: ${henchmanClass.primarySummary}`,
          `**Lealdade Inicial**: ${rolledLoyalty ? `${rolledLoyalty.ratingLabel} (Próx. ND ${rolledLoyalty.nextCl >= 0 ? `+${rolledLoyalty.nextCl}` : rolledLoyalty.nextCl})` : "Ainda não rolada"}`,
          `**Termos**: ${termsSummary}`,
        ],
      }),
    [profile, henchmanClass, level, hireCalc, rolledLoyalty, termsSummary],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSave = (alsoCreateNpc: boolean) => {
    if (deductGold && hireCalc.adjustedInitialPo > 0) {
      if (!payer) {
        toast.error("Selecione quem pagará a taxa inicial em PO.");
        return;
      }
      const payRes = payHirelingFromDestination({
        destination: payer,
        costPo: hireCalc.adjustedInitialPo,
      });
      if (!payRes.ok) {
        toast.error(payRes.message);
        return;
      }
      toast.success(payRes.message);
    }

    const loyalty = rolledLoyalty ?? {
      nextCl: 1,
      ratingLabel: "Prestativo",
      response: "Trabalha bem com o personagem, prestativo.",
    };

    const created = createHirelingRecord({
      category: "capanga",
      name: profile.name.trim() || `${henchmanClass.name} Capanga`,
      role: henchmanClass.name,
      race: profile.race,
      level,
      quantity: 1,
      disposition: profile.disposition,
      background: profile.background,
      personality: profile.personality,
      initialCostPo: hireCalc.adjustedInitialPo,
      monthlyCostPo: hireCalc.monthlyPayPo,
      payScheduleLabel: `${formatPo(hireCalc.adjustedInitialPo)} inicial · ${formatPo(hireCalc.monthlyPayPo)}/mês`,
      loyaltyCl: loyalty.nextCl,
      loyaltyRating: loyalty.ratingLabel,
      loyaltyResponse: loyalty.response,
      hitDie: henchmanClass.hitDie,
      defaultAc: henchmanClass.defaultAc,
      primarySummary: henchmanClass.primarySummary,
      groupId: groupId || undefined,
      termsSummary,
      notes: `Busca via ${searchCalc.methodsUsed.map((m) => m.label).join(", ")}.`,
    });

    if (alsoCreateNpc) {
      const promo = promoteHirelingToNpcSheet(created, groupId || undefined);
      if (promo.ok) {
        toast.success(
          `${created.name} contratado e Ficha NPC criada em /fichas!`,
        );
      }
    } else {
      toast.success(`${created.name} salvo em Meus Contratados!`);
    }

    setConfirmOpen(false);
    setProfile(generateNpcProfile());
    setRolledLoyalty(null);
  };

  return (
    <div className="space-y-4">
      {/* Classe, Nível e KPIs */}
      <div className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-primary shrink-0" />
              Capanga (Seguidor) — Classe & Salário (Tab. 4.8 & 4.10)
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Aventureiros com níveis de classe que acompanham o grupo (GGC p.
              82–89).
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleRollClass}
            className="h-8 gap-1.5 text-xs shrink-0 cursor-pointer"
          >
            <Dices className="h-3.5 w-3.5" />
            Rolar Classe (d20)
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">Classe (Tab. 4.8)</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger className="h-9 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HENCHMAN_CLASSES_TABLE_4_8.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} (d20 {c.d20Range} · DV d{c.hitDie})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">Nível</Label>
            <Input
              type="number"
              min={1}
              max={15}
              value={level}
              onChange={(e) =>
                setLevel(Math.max(1, Math.min(15, Number(e.target.value) || 1)))
              }
              className="h-9 text-xs font-mono w-full"
            />
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2 flex flex-col justify-center min-w-0">
            <span className="text-[11px] text-muted-foreground">
              Tabela 4.10 (Grupo {henchmanClass.payGroup})
            </span>
            <span className="text-xs font-semibold truncate">
              {HENCHMAN_PAY_TABLE_4_10[henchmanClass.payGroup].label}
            </span>
          </div>
        </div>

        {/* Termos do Contrato (Tab. 4.11–4.16) */}
        <div className="space-y-2.5 pt-2 border-t border-border/60">
          <div className="text-xs font-semibold text-muted-foreground">
            Termos da Oferta (Tab. 4.11–4.16)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Taxa Inicial (Tab. 4.11)
              </Label>
              <Select value={initialFeeId} onValueChange={setInitialFeeId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_INITIAL_FEE_TABLE_4_11.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Suprimentos (Tab. 4.12)
              </Label>
              <Select value={suppliesId} onValueChange={setSuppliesId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_SUPPLIES_TABLE_4_12.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Tesouro (Tab. 4.13)
              </Label>
              <Select value={treasureId} onValueChange={setTreasureId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_TREASURE_TABLE_4_13.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Objetivos (Tab. 4.14)
              </Label>
              <Select value={goalsId} onValueChange={setGoalsId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_GOALS_TABLE_4_14.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Responsabilidades (Tab. 4.15)
              </Label>
              <Select value={dutiesId} onValueChange={setDutiesId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_DUTIES_TABLE_4_15.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-0">
              <Label className="text-xs text-muted-foreground">
                Compatibilidade (Tab. 4.16)
              </Label>
              <Select
                value={compatibilityId}
                onValueChange={setCompatibilityId}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HENCHMAN_COMPATIBILITY_TABLE_4_16.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label} (ND {o.cl >= 0 ? `+${o.cl}` : o.cl})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* 3 KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              Taxa Inicial
            </div>
            <div className="text-xl font-bold font-mono">
              {formatPo(hireCalc.adjustedInitialPo)}
            </div>
            <div className="text-[11px] text-muted-foreground">
              Base {formatPo(hireCalc.baseInitialPo)} ({initialFee.label})
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
              <Coins className="h-3.5 w-3.5" />
              Salário Mensal
            </div>
            <div className="text-xl font-bold font-mono">
              {formatPo(hireCalc.monthlyPayPo)}/mês
            </div>
            <div className="text-[11px] text-muted-foreground">
              + despesas de viagem e estadia (GGC p. 87)
            </div>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
              <HeartHandshake className="h-3.5 w-3.5" />
              ND de Contratação
            </div>
            <div className="text-xl font-bold font-mono">
              ND{" "}
              {hireCalc.totalCl >= 0
                ? `+${hireCalc.totalCl}`
                : hireCalc.totalCl}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {rolledLoyalty
                ? `Rolado: ${rolledLoyalty.ratingLabel} (Próx. ND ${rolledLoyalty.nextCl >= 0 ? `+${rolledLoyalty.nextCl}` : rolledLoyalty.nextCl})`
                : "Carisma (DB 12 prim. / 18 sec.)"}
            </div>
          </div>
        </div>
      </div>

      {/* Acordeões recolhidos por padrão: Testes de Busca e Contratação */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Busca (Tab. 4.9) */}
        <div className="rounded-xl border border-border/80 bg-card/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSearchRoll((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/30 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  Rolar Busca de Candidato (Tab. 4.9)
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  ND {searchCalc.totalCl}
                  {searchCalc.extraMethodsBonus > 0
                    ? ` · Bônus +${searchCalc.extraMethodsBonus}`
                    : ""}{" "}
                  · Est. {formatPo(searchCalc.estimatedCostPo)}
                </div>
              </div>
            </div>
            {showSearchRoll ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
          </button>

          {showSearchRoll && (
            <div className="p-3.5 pt-1 space-y-3 border-t border-border/60">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {HENCHMAN_SEARCH_METHODS_TABLE_4_9.map((method) => {
                  const checked = selectedMethods.includes(method.id);
                  return (
                    <label
                      key={method.id}
                      htmlFor={`search-method-${method.id}`}
                      className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/20 p-2 cursor-pointer hover:bg-muted/40"
                    >
                      <Checkbox
                        id={`search-method-${method.id}`}
                        checked={checked}
                        onCheckedChange={() => toggleMethod(method.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-medium">
                          <span className="truncate">{method.label}</span>
                          <Badge
                            variant="secondary"
                            className="font-mono text-[10px] shrink-0"
                          >
                            +{method.baseCl}
                          </Badge>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {method.costLabel} · {method.timeLabel}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <CharismaCheckCard
                title="Teste de Busca (Carisma)"
                cl={searchCalc.totalCl}
                extraBonus={searchCalc.extraMethodsBonus}
                extraBonusLabel={
                  searchCalc.extraMethodsBonus > 0
                    ? `${searchCalc.methodsUsed.length - 1} método(s) extra × +2`
                    : undefined
                }
                mode="simple"
              />
            </div>
          )}
        </div>

        {/* Contratação & Lealdade Inicial (Tab. 4.17) */}
        <div className="rounded-xl border border-border/80 bg-card/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowHireRoll((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/30 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Dices className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  Rolar Teste de Contratação (Tab. 4.17)
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  ND{" "}
                  {hireCalc.totalCl >= 0
                    ? `+${hireCalc.totalCl}`
                    : hireCalc.totalCl}
                  {rolledLoyalty
                    ? ` · Resultado: ${rolledLoyalty.ratingLabel}`
                    : " · Define aceitação e lealdade inicial"}
                </div>
              </div>
            </div>
            {showHireRoll ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
          </button>

          {showHireRoll && (
            <div className="p-3.5 pt-2 border-t border-border/60">
              <CharismaCheckCard
                title="Teste de Contratação & Lealdade Inicial"
                cl={hireCalc.totalCl}
                mode="henchman-loyalty"
                onRollResult={handleLoyaltyRolled}
              />
            </div>
          )}
        </div>
      </div>

      {/* Barra enxuta de ação */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-card/85 p-3.5">
        <div className="min-w-0 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground block sm:inline">
            Resumo:
          </span>{" "}
          {contractSummary}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="gap-1.5 flex-1 sm:flex-initial cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setConfirmOpen(true)}
            className="gap-1.5 flex-1 sm:flex-initial cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Contratar Capanga
          </Button>
        </div>
      </div>

      <HireConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar Contratação de Capanga"
        contractSummary={contractSummary}
        costPo={hireCalc.adjustedInitialPo}
        costLabel={`${formatPo(hireCalc.adjustedInitialPo)} (taxa inicial)`}
        profile={profile}
        onProfileChange={setProfile}
        profileTitle="Identidade & Vida do Capanga"
        groupId={groupId}
        onGroupIdChange={onGroupIdChange}
        payer={payer}
        onPayerChange={onPayerChange}
        deductGold={deductGold}
        onDeductGoldChange={onDeductGoldChange}
        onConfirm={handleSave}
      />
    </div>
  );
}
