"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Copy,
  Dices,
  Shield,
  Swords,
  UserPlus,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
import type { WorkshopDestination } from "@/modules/oficina/data/workshop-apply";
import {
  buildHirelingSummaryText,
  createHirelingRecord,
  payHirelingFromDestination,
  promoteHirelingToNpcSheet,
} from "../../data/use-hirelings";
import {
  calculateMercenaryHire,
  DEFAULT_NPC_PROFILE,
  formatPo,
  generateNpcProfile,
  type LoyaltyTier,
  MERCENARY_PAY_LOYALTY_TABLE_4_21,
  MERCENARY_SUPPLIES_TABLE_4_22,
  MERCENARY_TYPES_TABLE_4_19_4_20,
  type NpcLifeProfile,
} from "../../domain/hireling-rules";
import {
  CharismaCheckCard,
  type CharismaRollOutcome,
} from "../charisma-check-card";
import { HireConfirmModal } from "../hire-confirm-modal";

interface MercenariesTabProps {
  groupId: string;
  onGroupIdChange: (id: string) => void;
  payer: WorkshopDestination | null;
  onPayerChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (checked: boolean) => void;
}

export function MercenariesTab({
  groupId,
  onGroupIdChange,
  payer,
  onPayerChange,
  deductGold,
  onDeductGoldChange,
}: MercenariesTabProps) {
  const [profile, setProfile] = useState<NpcLifeProfile>(DEFAULT_NPC_PROFILE);
  const [unitId, setUnitId] = useState<string>("homem-de-armas");
  const [quantity, setQuantity] = useState<number>(5);
  const [months, setMonths] = useState<number>(1);
  const [payModId, setPayModId] = useState<string>("padrao");
  const [suppliesModId, setSuppliesModId] = useState<string>("padrao");
  const [rolledLoyalty, setRolledLoyalty] = useState<LoyaltyTier | null>(null);
  const [showLoyaltyRoll, setShowLoyaltyRoll] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setProfile(generateNpcProfile());
  }, []);

  const unit =
    MERCENARY_TYPES_TABLE_4_19_4_20.find((u) => u.id === unitId) ??
    MERCENARY_TYPES_TABLE_4_19_4_20[6];
  const payMod =
    MERCENARY_PAY_LOYALTY_TABLE_4_21.find((p) => p.id === payModId) ??
    MERCENARY_PAY_LOYALTY_TABLE_4_21[2];
  const suppliesMod =
    MERCENARY_SUPPLIES_TABLE_4_22.find((s) => s.id === suppliesModId) ??
    MERCENARY_SUPPLIES_TABLE_4_22[3];

  const calc = useMemo(
    () =>
      calculateMercenaryHire({
        mercenaryType: unit,
        quantity,
        months,
        payModifier: payMod,
        suppliesModifier: suppliesMod,
      }),
    [unit, quantity, months, payMod, suppliesMod],
  );

  const effectiveLevel = unit.id === "capitao" ? calc.suggestedCaptainLevel : 1;

  const handleLoyaltyRolled = (outcome: CharismaRollOutcome) => {
    if (outcome.loyaltyTier) {
      setRolledLoyalty(outcome.loyaltyTier);
    }
  };

  const termsSummary = `${quantity}× ${unit.name} · Pagamento: ${payMod.label} · Suprimentos: ${suppliesMod.label} · Contrato de ${months} ${months === 1 ? "mês" : "meses"}.`;

  const contractSummary = `${quantity}× ${unit.name} · ${formatPo(calc.monthlyTotalPo)}/mês · Total (${months}m): ${formatPo(calc.totalContractPo)}`;

  const summaryText = useMemo(
    () =>
      buildHirelingSummaryText({
        profile,
        categoryLabel: "Mercenários",
        role: unit.name,
        level: effectiveLevel,
        quantity,
        costSummary: `${formatPo(calc.totalContractPo)} total (${formatPo(calc.monthlyTotalPo)}/mês · ${formatPo(calc.adjustedUnitMonthlyPo)} cada)`,
        timeSummary: `${months} ${months === 1 ? "mês" : "meses"} de contrato`,
        difficultySummary: `Lealdade inicial: ND ${calc.loyaltyCl >= 0 ? `+${calc.loyaltyCl}` : calc.loyaltyCl}`,
        extraLines: [
          `**Ficha Base (Tab. 4.19)**: Classe ref. ${unit.classReference} · Primário ${unit.primaryCategory} · DV d${unit.hitDie} · ${unit.weaponsCount} arma(s) · CA ~${unit.defaultAc}`,
          `**Notas**: ${unit.notes}`,
        ],
      }),
    [profile, unit, effectiveLevel, quantity, calc, months],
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
    if (deductGold && calc.totalContractPo > 0) {
      if (!payer) {
        toast.error("Selecione quem pagará o contrato em PO.");
        return;
      }
      const payRes = payHirelingFromDestination({
        destination: payer,
        costPo: calc.totalContractPo,
      });
      if (!payRes.ok) {
        toast.error(payRes.message);
        return;
      }
      toast.success(payRes.message);
    }

    const loyalty = rolledLoyalty ?? {
      nextCl: 2,
      ratingLabel: "Cumpre Contrato",
      response: "Não foge; mantém-se no posto enquanto pago e suprido.",
    };

    const recordName =
      quantity > 1
        ? `${profile.name.trim() || unit.name} (+${quantity - 1} ${unit.name})`
        : profile.name.trim() || unit.name;

    const created = createHirelingRecord({
      category: "mercenario",
      name: recordName,
      role: unit.name,
      race: profile.race,
      level: effectiveLevel,
      quantity,
      disposition: profile.disposition,
      background: profile.background,
      personality: profile.personality,
      initialCostPo: calc.totalContractPo,
      monthlyCostPo: calc.monthlyTotalPo,
      payScheduleLabel: `${formatPo(calc.monthlyTotalPo)}/mês (${quantity}× ${formatPo(calc.adjustedUnitMonthlyPo)})`,
      loyaltyCl: loyalty.nextCl,
      loyaltyRating: loyalty.ratingLabel,
      loyaltyResponse: loyalty.response,
      hitDie: unit.hitDie,
      defaultAc: unit.defaultAc,
      primarySummary: `${unit.primaryCategory} (${unit.classReference})`,
      groupId: groupId || undefined,
      termsSummary,
      notes: `${unit.notes} (DV d${unit.hitDie}, ${unit.weaponsCount} armas, Primário ${unit.primaryCategory}).`,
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
      <div className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <Shield className="h-4 w-4 text-primary shrink-0" />
            Mercenários & Guarnição (Tab. 4.19 & 4.20)
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Tropas, guardas e oficiais pagos mensalmente. Testes de Moral &
            Reação (Tab. 4.24–4.25) ficam disponíveis em{" "}
            <strong>Meus Contratados</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2 space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">
              Tipo de Mercenário (Tab. 4.20)
            </Label>
            <Select value={unitId} onValueChange={setUnitId}>
              <SelectTrigger className="h-9 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MERCENARY_TYPES_TABLE_4_19_4_20.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name} — {formatPo(u.monthlyPayPo)}/mês (DV d{u.hitDie})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">Quantidade</Label>
            <Input
              type="number"
              min={1}
              max={500}
              value={quantity}
              onChange={(e) =>
                setQuantity(Math.max(1, Number(e.target.value) || 1))
              }
              className="h-9 text-xs font-mono w-full"
            />
          </div>

          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">Meses</Label>
            <Input
              type="number"
              min={1}
              max={36}
              value={months}
              onChange={(e) =>
                setMonths(Math.max(1, Number(e.target.value) || 1))
              }
              className="h-9 text-xs font-mono w-full"
            />
          </div>
        </div>

        {/* Estatísticas Básicas Oficiais (Tab. 4.19) */}
        <div className="rounded-lg border border-border/70 bg-muted/25 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Swords className="h-3.5 w-3.5 text-primary shrink-0" />
              Ficha Base — {unit.name} (Tab. 4.19)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary" className="font-mono text-[11px]">
                DV d{unit.hitDie}
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                Primário: {unit.primaryCategory}
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                {unit.weaponsCount} arma(s)
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                CA ~{unit.defaultAc}
              </Badge>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            <strong>Classe ref.:</strong> {unit.classReference} · {unit.notes}
            {unit.payNote ? ` (${unit.payNote})` : ""}
          </p>
          {quantity >= 5 && (
            <p className="text-[11px] text-primary font-medium">
              Regra do Capitão (GGC p. 90): para {quantity} soldados, um Capitão
              (25 po/mês) possui{" "}
              <strong>Nível {calc.suggestedCaptainLevel}</strong> (1 nível a
              cada 5 homens).
            </p>
          )}
        </div>

        {/* Pagamento & Suprimentos (Tab. 4.21 & 4.22) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">
              Pagamento Oferecido (Tab. 4.21)
            </Label>
            <Select value={payModId} onValueChange={setPayModId}>
              <SelectTrigger className="h-9 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MERCENARY_PAY_LOYALTY_TABLE_4_21.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label} (ND {p.cl >= 0 ? `+${p.cl}` : p.cl})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 min-w-0">
            <Label className="text-xs font-medium">
              Condições & Suprimentos (Tab. 4.22)
            </Label>
            <Select value={suppliesModId} onValueChange={setSuppliesModId}>
              <SelectTrigger className="h-9 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MERCENARY_SUPPLIES_TABLE_4_22.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label} (ND {s.cl >= 0 ? `+${s.cl}` : s.cl})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* 3 KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              Folha Mensal ({quantity}×)
            </div>
            <div className="text-xl font-bold font-mono">
              {formatPo(calc.monthlyTotalPo)}/mês
            </div>
            <div className="text-[11px] text-muted-foreground">
              {formatPo(calc.adjustedUnitMonthlyPo)} por soldado/mês
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
              <Clock className="h-3.5 w-3.5" />
              Total ({months} {months === 1 ? "mês" : "meses"})
            </div>
            <div className="text-xl font-bold font-mono">
              {formatPo(calc.totalContractPo)}
            </div>
            <div className="text-[11px] text-muted-foreground">
              Soldo acordado para o período
            </div>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
              <Users className="h-3.5 w-3.5" />
              ND de Lealdade
            </div>
            <div className="text-xl font-bold font-mono">
              ND {calc.loyaltyCl >= 0 ? `+${calc.loyaltyCl}` : calc.loyaltyCl}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {rolledLoyalty
                ? `Rolado: ${rolledLoyalty.ratingLabel}`
                : `Pgto ${payMod.cl >= 0 ? `+${payMod.cl}` : payMod.cl} · Supr. ${suppliesMod.cl >= 0 ? `+${suppliesMod.cl}` : suppliesMod.cl}`}
            </div>
          </div>
        </div>
      </div>

      {/* Acordeão recolhido: Teste opcional de Lealdade Inicial (Tab. 4.23) */}
      <div className="rounded-xl border border-border/80 bg-card/70 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowLoyaltyRoll((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/30 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Dices className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                Rolar Teste de Lealdade Inicial (Tab. 4.23)
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                ND {calc.loyaltyCl >= 0 ? `+${calc.loyaltyCl}` : calc.loyaltyCl}
                {rolledLoyalty
                  ? ` · Resultado: ${rolledLoyalty.ratingLabel}`
                  : " · Opcional no recrutamento"}
              </div>
            </div>
          </div>
          {showLoyaltyRoll ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
        </button>

        {showLoyaltyRoll && (
          <div className="p-3.5 pt-2 border-t border-border/60">
            <CharismaCheckCard
              title="Teste de Lealdade dos Mercenários (Tab. 4.23)"
              cl={calc.loyaltyCl}
              mode="mercenary-loyalty"
              onRollResult={handleLoyaltyRolled}
            />
          </div>
        )}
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
            Contratar Mercenários
          </Button>
        </div>
      </div>

      <HireConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar Contratação de Mercenários"
        contractSummary={contractSummary}
        costPo={calc.totalContractPo}
        costLabel={`${formatPo(calc.totalContractPo)} (${months} ${months === 1 ? "mês" : "meses"})`}
        profile={profile}
        onProfileChange={setProfile}
        profileTitle={
          quantity > 1
            ? "Identidade do Líder / Sargento da Tropa"
            : "Identidade & Vida do Mercenário"
        }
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
