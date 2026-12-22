"use client";

import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Dices,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Wand2,
  XCircle,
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
import { cn } from "@/lib/utils";
import type { WorkshopDestination } from "@/modules/oficina/data/workshop-apply";
import {
  buildHirelingSummaryText,
  createHirelingRecord,
  payHirelingFromDestination,
  promoteHirelingToNpcSheet,
} from "../../data/use-hirelings";
import {
  ADEPT_CATEGORY_LABELS,
  ADEPT_PROFESSIONS,
  ADEPT_SKILL_LEVELS_TABLE_4_3,
  type AdeptCategory,
  type AdeptSkillId,
  type AdeptSubMode,
  COMMUNITY_SIZES_TABLE_4_2,
  calculateAdeptHire,
  calculateSageService,
  calculateSpellService,
  DEFAULT_NPC_PROFILE,
  type DivineDispositionRelation,
  formatPo,
  generateNpcProfile,
  type NpcLifeProfile,
  rollAdeptSkillLevel,
  SAGE_QUESTIONS_TABLE_4_6,
  type SageQuestionTypeId,
  type SpellServiceTradition,
} from "../../domain/hireling-rules";
import { HireConfirmModal } from "../hire-confirm-modal";

interface AdeptsSagesTabProps {
  groupId: string;
  onGroupIdChange: (id: string) => void;
  payer: WorkshopDestination | null;
  onPayerChange: (dest: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (checked: boolean) => void;
}

export function AdeptsSagesTab({
  groupId,
  onGroupIdChange,
  payer,
  onPayerChange,
  deductGold,
  onDeductGoldChange,
}: AdeptsSagesTabProps) {
  const [subMode, setSubMode] = useState<AdeptSubMode>("especialista");
  const [profile, setProfile] = useState<NpcLifeProfile>(DEFAULT_NPC_PROFILE);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setProfile(generateNpcProfile());
  }, []);

  // --- Submodo 1: Especialistas / Adeptos ---
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedProfessionId, setSelectedProfessionId] =
    useState<string>("armeiro");
  const [communityId, setCommunityId] = useState<string>("municipio");
  const [skillId, setSkillId] = useState<AdeptSkillId>("proficiente");
  const [days, setDays] = useState<number>(7);
  const [provideFoodAndLodging, setProvideFoodAndLodging] =
    useState<boolean>(false);
  const [locateRoll, setLocateRoll] = useState<{
    d20: number;
    cd: number;
    found: boolean;
  } | null>(null);

  // --- Submodo 2: Conjurador (Feitiço Único Tab. 4.5) ---
  const [tradition, setTradition] = useState<SpellServiceTradition>("divino");
  const [spellName, setSpellName] = useState<string>("Curar Ferimentos Graves");
  const [spellLevel, setSpellLevel] = useState<number>(3);
  const [casterLevel, setCasterLevel] = useState<number>(5);
  const [componentsCostPo, setComponentsCostPo] = useState<number>(0);
  const [riskyToCaster, setRiskyToCaster] = useState<boolean>(false);
  const [divineRelation, setDivineRelation] =
    useState<DivineDispositionRelation>("neutra");

  // --- Submodo 3: Sábios (Tab. 4.6) ---
  const [sageQuestionId, setSageQuestionId] =
    useState<SageQuestionTypeId>("composto");
  const [sageTopic, setSageTopic] = useState<string>(
    "História da Fortaleza Antiga",
  );
  const [sageQuestionsCount, setSageQuestionsCount] = useState<number>(1);
  const [sageExtraPo, setSageExtraPo] = useState<number>(0);

  const filteredProfessions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ADEPT_PROFESSIONS.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q)
      );
    });
  }, [searchTerm, categoryFilter]);

  const profession =
    ADEPT_PROFESSIONS.find((p) => p.id === selectedProfessionId) ??
    ADEPT_PROFESSIONS[0];
  const community =
    COMMUNITY_SIZES_TABLE_4_2.find((c) => c.id === communityId) ??
    COMMUNITY_SIZES_TABLE_4_2[3];
  const skill =
    ADEPT_SKILL_LEVELS_TABLE_4_3.find((s) => s.id === skillId) ??
    ADEPT_SKILL_LEVELS_TABLE_4_3[0];

  const adeptCalc = useMemo(
    () =>
      calculateAdeptHire({
        profession,
        skillLevel: skill,
        community,
        days,
        provideFoodAndLodging,
      }),
    [profession, skill, community, days, provideFoodAndLodging],
  );

  const spellCalc = useMemo(
    () =>
      calculateSpellService({
        tradition,
        spellLevel,
        casterLevel,
        componentsCostPo,
        riskyToCaster,
        divineRelation,
      }),
    [
      tradition,
      spellLevel,
      casterLevel,
      componentsCostPo,
      riskyToCaster,
      divineRelation,
    ],
  );

  const sageQuestion =
    SAGE_QUESTIONS_TABLE_4_6.find((q) => q.id === sageQuestionId) ??
    SAGE_QUESTIONS_TABLE_4_6[2];

  const sageCalc = useMemo(
    () =>
      calculateSageService({
        questionType: sageQuestion,
        questionsCount: sageQuestionsCount,
        customExtraCostPo: sageQuestion.extraMaxPo > 0 ? sageExtraPo : 0,
      }),
    [sageQuestion, sageQuestionsCount, sageExtraPo],
  );

  const handleRollLocate = () => {
    if (adeptCalc.locateAutomatic || adeptCalc.locateCd === null) return;
    const d20 = Math.floor(Math.random() * 20) + 1;
    setLocateRoll({
      d20,
      cd: adeptCalc.locateCd,
      found: d20 > adeptCalc.locateCd,
    });
  };

  const handleRollSkill = () => {
    const res = rollAdeptSkillLevel();
    setSkillId(res.skill.id);
    toast.success(
      `1d20 = ${res.d20} → Habilidade: ${res.skill.label} (${res.skill.multiplierLabel})`,
    );
  };

  const activeCostPo =
    subMode === "especialista"
      ? adeptCalc.totalCostPo
      : subMode === "conjurador"
        ? spellCalc.totalCostPo
        : sageCalc.totalCostPo;

  const contractSummary =
    subMode === "especialista"
      ? `${profession.name} (${skill.label}) · ${adeptCalc.days} dia(s) · ${formatPo(adeptCalc.totalCostPo)}`
      : subMode === "conjurador"
        ? `${tradition === "divino" ? "Sacerdote" : "Mago"} Nv. ${spellCalc.effectiveCasterLevel} · ${spellName || `Feitiço Nv. ${spellLevel}`} · ${formatPo(spellCalc.totalCostPo)}`
        : `Sábio (${sageQuestion.label}) · ${sageCalc.questionsCount} pergunta(s) · ${sageCalc.timeLabel} · ${formatPo(sageCalc.totalCostPo)}`;

  const summaryText = useMemo(() => {
    if (subMode === "especialista") {
      return buildHirelingSummaryText({
        profile,
        categoryLabel: "Adepto / Especialista",
        role: `${profession.name} (${skill.label})`,
        costSummary: `${formatPo(adeptCalc.totalCostPo)} (${formatPo(adeptCalc.effectiveDailyPo)}/dia × ${adeptCalc.days} dias${provideFoodAndLodging ? ", com alojamento/comida" : ""})`,
        timeSummary: `${adeptCalc.days} dia(s) de serviço`,
        difficultySummary: `Localizar em ${community.label}: ${adeptCalc.locateFormula}`,
        extraLines: [`**Resumo do Ofício**: ${profession.summary}`],
      });
    }
    if (subMode === "conjurador") {
      return buildHirelingSummaryText({
        profile,
        categoryLabel:
          tradition === "divino" ? "Sacerdote Conjurador" : "Mago Conjurador",
        role: `Feitiço Único: ${spellName || `Feitiço Nv. ${spellLevel}`}`,
        level: spellCalc.effectiveCasterLevel,
        costSummary: spellCalc.refused
          ? "Recusado (disposição oposta)"
          : `${formatPo(spellCalc.totalCostPo)} (${spellCalc.formulaSummary})`,
        timeSummary: "Serviço pontual (conjuração)",
      });
    }
    return buildHirelingSummaryText({
      profile,
      categoryLabel: "Sábio (Consulta)",
      role: `Sábio — ${sageTopic || sageQuestion.label}`,
      costSummary: `${formatPo(sageCalc.totalCostPo)} (${sageCalc.questionsCount}× ${sageQuestion.label})`,
      timeSummary: sageCalc.timeLabel,
      difficultySummary: `Localizar Sábio: DB 18 + comunidade (Tab. 4.2)`,
    });
  }, [
    subMode,
    profile,
    profession,
    skill,
    adeptCalc,
    provideFoodAndLodging,
    community,
    tradition,
    spellName,
    spellLevel,
    spellCalc,
    sageTopic,
    sageQuestion,
    sageCalc,
  ]);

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
    if (subMode === "conjurador" && spellCalc.refused) {
      toast.error(spellCalc.refusalReason || "Serviço recusado.");
      return;
    }

    if (deductGold && activeCostPo > 0) {
      if (!payer) {
        toast.error("Selecione quem pagará o custo em PO.");
        return;
      }
      const payRes = payHirelingFromDestination({
        destination: payer,
        costPo: activeCostPo,
      });
      if (!payRes.ok) {
        toast.error(payRes.message);
        return;
      }
      toast.success(payRes.message);
    }

    let createdRecord: ReturnType<typeof createHirelingRecord>;

    if (subMode === "especialista") {
      createdRecord = createHirelingRecord({
        category: "adepto",
        name: profile.name.trim() || profession.name,
        role: `${profession.name} (${skill.label})`,
        race: profile.race,
        level: 1,
        quantity: 1,
        disposition: profile.disposition,
        background: profile.background,
        personality: profile.personality,
        initialCostPo: adeptCalc.totalCostPo,
        monthlyCostPo: Number((adeptCalc.effectiveDailyPo * 30).toFixed(2)),
        payScheduleLabel: `${formatPo(adeptCalc.effectiveDailyPo)}/dia · ${adeptCalc.days}d (${formatPo(adeptCalc.totalCostPo)})`,
        loyaltyCl: 0,
        loyaltyRating: "Contrato Profissional",
        loyaltyResponse:
          "Cumpre o serviço contratado; evita combate direto salvo teste de moral (Tab. 4.7).",
        hitDie: 4,
        defaultAc: 10,
        groupId: groupId || undefined,
        termsSummary: `${skill.label} (${skill.multiplierLabel})${provideFoodAndLodging ? " · Comida e alojamento fornecidos (50%)" : " · Sem alojamento/comida"} · Localizado em ${community.label}.`,
        notes: profession.summary,
      });
    } else if (subMode === "conjurador") {
      createdRecord = createHirelingRecord({
        category: "sabio",
        name:
          profile.name.trim() ||
          (tradition === "divino" ? "Sacerdote" : "Mago"),
        role: `${tradition === "divino" ? "Clérigo" : "Mago"} — ${spellName || `Feitiço Nv. ${spellLevel}`}`,
        race: profile.race,
        level: spellCalc.effectiveCasterLevel,
        quantity: 1,
        disposition: profile.disposition,
        background: profile.background,
        personality: profile.personality,
        initialCostPo: spellCalc.totalCostPo,
        monthlyCostPo: 0,
        payScheduleLabel: `${formatPo(spellCalc.totalCostPo)} (feitiço único)`,
        loyaltyCl: 0,
        loyaltyRating: "Serviço Pontual",
        loyaltyResponse:
          "Conjura o feitiço acordado mediante pagamento/doação.",
        hitDie: tradition === "divino" ? 8 : 4,
        defaultAc: tradition === "divino" ? 14 : 10,
        groupId: groupId || undefined,
        termsSummary: spellCalc.formulaSummary,
        notes: `Feitiço Nv. ${spellLevel} (${tradition === "divino" ? "Divino" : "Arcano"}) conjurado por Nv. ${spellCalc.effectiveCasterLevel}.`,
      });
    } else {
      createdRecord = createHirelingRecord({
        category: "sabio",
        name: profile.name.trim() || "Sábio",
        role: `Sábio (${sageQuestion.label})`,
        race: profile.race,
        level: 1,
        quantity: 1,
        disposition: profile.disposition,
        background: profile.background,
        personality: profile.personality,
        initialCostPo: sageCalc.totalCostPo,
        monthlyCostPo: 0,
        payScheduleLabel: `${formatPo(sageCalc.totalCostPo)} · ${sageCalc.timeLabel}`,
        loyaltyCl: 0,
        loyaltyRating: "Consulta Erudita",
        loyaltyResponse:
          "Pesquisa o tema acordado no prazo estimado (Tab. 4.6).",
        hitDie: 4,
        defaultAc: 10,
        groupId: groupId || undefined,
        termsSummary: `Assunto: ${sageTopic || "Pesquisa geral"} · ${sageCalc.questionsCount} pergunta(s) (${sageQuestion.label})`,
        notes: sageQuestion.description,
      });
    }

    if (alsoCreateNpc) {
      const promo = promoteHirelingToNpcSheet(
        createdRecord,
        groupId || undefined,
      );
      if (promo.ok) {
        toast.success(
          `${createdRecord.name} salvo e Ficha NPC criada em /fichas!`,
        );
      }
    } else {
      toast.success(`${createdRecord.name} salvo em Meus Contratados!`);
    }

    setConfirmOpen(false);
    setProfile(generateNpcProfile());
  };

  return (
    <div className="space-y-4">
      {/* Submode selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setSubMode("especialista")}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer min-w-0",
            subMode === "especialista"
              ? "border-primary bg-primary/10 shadow-sm"
              : "border-border/70 bg-card/60 hover:bg-muted/40",
          )}
        >
          <UserCheck className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              Adeptos & Especialistas
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              Tab. 4.1–4.3 · Artesãos, guias, médicos
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubMode("conjurador")}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer min-w-0",
            subMode === "conjurador"
              ? "border-primary bg-primary/10 shadow-sm"
              : "border-border/70 bg-card/60 hover:bg-muted/40",
          )}
        >
          <Wand2 className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              Conjurador (Feitiço Único)
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              Tab. 4.5 · Cura, identificação, arcano
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubMode("sabio")}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer min-w-0",
            subMode === "sabio"
              ? "border-primary bg-primary/10 shadow-sm"
              : "border-border/70 bg-card/60 hover:bg-muted/40",
          )}
        >
          <BookOpen className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              Sábios & Pesquisas
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              Tab. 4.6 · Custo e prazo por consulta
            </div>
          </div>
        </button>
      </div>

      {/* SUBMODO 1: ADEPTOS & ESPECIALISTAS */}
      {subMode === "especialista" && (
        <div className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Filtrar profissão (Tab. 4.1)
              </Label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Armeiro, alquimista, guia..."
                  className="h-9 pl-8 text-xs w-full"
                />
              </div>
            </div>

            <div className="md:col-span-3 space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">Categoria</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {(
                    Object.entries(ADEPT_CATEGORY_LABELS) as Array<
                      [AdeptCategory, string]
                    >
                  ).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-5 space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Profissão ({filteredProfessions.length})
              </Label>
              <Select
                value={profession.id}
                onValueChange={(id) => {
                  setSelectedProfessionId(id);
                  setLocateRoll(null);
                }}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {filteredProfessions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {p.costLabel} (DB {p.baseChallenge})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0">
              <strong className="text-foreground">{profession.name}:</strong>{" "}
              {profession.summary}
            </span>
            <Badge variant="outline" className="font-mono text-[11px] shrink-0">
              DB {profession.baseChallenge}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Comunidade (Tab. 4.2)
              </Label>
              <Select
                value={communityId}
                onValueChange={(id) => {
                  setCommunityId(id);
                  setLocateRoll(null);
                }}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMUNITY_SIZES_TABLE_4_2.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label} ({c.population}) —{" "}
                      {c.automatic
                        ? "Auto"
                        : `ND ${c.cl >= 0 ? `+${c.cl}` : c.cl}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <Label className="text-xs font-medium truncate">
                  Habilidade (Tab. 4.3)
                </Label>
                <button
                  type="button"
                  onClick={handleRollSkill}
                  className="text-[11px] text-primary hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Dices className="h-3 w-3" /> d20
                </button>
              </div>
              <Select
                value={skillId}
                onValueChange={(v) => setSkillId(v as AdeptSkillId)}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADEPT_SKILL_LEVELS_TABLE_4_3.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label} ({s.multiplierLabel})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">Duração (dias)</Label>
              <Input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) =>
                  setDays(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-9 text-xs font-mono w-full"
              />
            </div>

            <div className="flex items-end min-w-0">
              <label
                htmlFor="adept-food-lodging"
                className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 h-9 w-full cursor-pointer"
              >
                <Checkbox
                  id="adept-food-lodging"
                  checked={provideFoodAndLodging}
                  onCheckedChange={(v) => setProvideFoodAndLodging(Boolean(v))}
                />
                <span className="text-xs leading-tight truncate">
                  Comida/estadia{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    (−50%)
                  </strong>
                </span>
              </label>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            <strong>{skill.label}:</strong> {skill.craftNote}
          </p>

          {/* Cards Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                Custo Total ({adeptCalc.days}d)
              </div>
              <div className="text-xl font-bold font-mono">
                {formatPo(adeptCalc.totalCostPo)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatPo(adeptCalc.effectiveDailyPo)}/dia · Base{" "}
                {profession.costLabel} × {skill.costMultiplier}
                {provideFoodAndLodging ? " × 0,5" : ""}
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
                <Clock className="h-3.5 w-3.5" />
                Tempo de Contrato
              </div>
              <div className="text-xl font-bold font-mono">
                {adeptCalc.days} {adeptCalc.days === 1 ? "dia" : "dias"}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Projeção mensal (30d):{" "}
                {formatPo(adeptCalc.effectiveDailyPo * 30)}
              </div>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-primary">
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  Localizar ({community.label})
                </span>
                {!adeptCalc.locateAutomatic && (
                  <button
                    type="button"
                    onClick={handleRollLocate}
                    className="underline hover:opacity-80 flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Dices className="h-3 w-3" /> Rolar
                  </button>
                )}
              </div>
              <div className="text-xl font-bold font-mono">
                {adeptCalc.locateAutomatic
                  ? "Automático"
                  : `CD ${adeptCalc.locateCd}`}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {locateRoll ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-semibold",
                      locateRoll.found
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive",
                    )}
                  >
                    {locateRoll.found ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    d20 = {locateRoll.d20}{" "}
                    {locateRoll.found
                      ? `(> ${locateRoll.cd}: Encontrado!)`
                      : `(≤ ${locateRoll.cd}: Não encontrado)`}
                  </span>
                ) : (
                  adeptCalc.locateFormula
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBMODO 2: CONJURADOR — FEITIÇO ÚNICO (TAB. 4.5) */}
      {subMode === "conjurador" && (
        <div className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">Tradição Mágica</Label>
              <Select
                value={tradition}
                onValueChange={(v) => setTradition(v as SpellServiceTradition)}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="divino">Divina (Templo)</SelectItem>
                  <SelectItem value="arcano">Arcana (Mago)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">Nome do Feitiço</Label>
              <Input
                value={spellName}
                onChange={(e) => setSpellName(e.target.value)}
                placeholder="Ex.: Curar Doenças..."
                className="h-9 text-xs w-full"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Nível do Feitiço (Tab. 4.5)
              </Label>
              <Select
                value={String(spellLevel)}
                onValueChange={(v) => {
                  const nextLv = Number(v);
                  setSpellLevel(nextLv);
                  const minCL = Math.max(1, nextLv * 2 - 1);
                  if (casterLevel < minCL) setCasterLevel(minCL);
                }}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => (
                    <SelectItem key={`spell-lv-${lv}`} value={String(lv)}>
                      Nv. {lv} (Base{" "}
                      {tradition === "divino"
                        ? lv === 1
                          ? 50
                          : lv === 2
                            ? 100
                            : (lv - 1) * 100
                        : lv * 100}{" "}
                      po × Nv.)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Nv. Conjurador (mín. {spellCalc.minCasterLevel})
              </Label>
              <Input
                type="number"
                min={spellCalc.minCasterLevel}
                max={24}
                value={casterLevel}
                onChange={(e) =>
                  setCasterLevel(
                    Math.max(
                      spellCalc.minCasterLevel,
                      Number(e.target.value) || spellCalc.minCasterLevel,
                    ),
                  )
                }
                className="h-9 text-xs font-mono w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Componentes (PO · +10%)
              </Label>
              <Input
                type="number"
                min={0}
                value={componentsCostPo}
                onChange={(e) =>
                  setComponentsCostPo(Math.max(0, Number(e.target.value) || 0))
                }
                className="h-9 text-xs font-mono w-full"
              />
            </div>

            {tradition === "divino" && (
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs font-medium">
                  Disposição frente ao Templo
                </Label>
                <Select
                  value={divineRelation}
                  onValueChange={(v) =>
                    setDivineRelation(v as DivineDispositionRelation)
                  }
                >
                  <SelectTrigger className="h-9 text-xs w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mesma">Mesmo credo (−25%)</SelectItem>
                    <SelectItem value="neutra">Neutra (padrão)</SelectItem>
                    <SelectItem value="marginal">
                      Marginalmente fora (+25%)
                    </SelectItem>
                    <SelectItem value="oposta">Oposta (Recusa)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-end min-w-0">
              <label
                htmlFor="spell-risky"
                className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 h-9 w-full cursor-pointer"
              >
                <Checkbox
                  id="spell-risky"
                  checked={riskyToCaster}
                  onCheckedChange={(v) => setRiskyToCaster(Boolean(v))}
                />
                <span className="text-xs leading-tight truncate">
                  Risco ao conjurador{" "}
                  <strong className="text-amber-600 dark:text-amber-400">
                    (×4)
                  </strong>
                </span>
              </label>
            </div>
          </div>

          {spellCalc.refused ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-2.5 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Serviço Recusado</div>
                <p>{spellCalc.refusalReason}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  <Coins className="h-3.5 w-3.5" />
                  Custo do Feitiço Único (Tab. 4.5)
                </div>
                <div className="text-2xl font-bold font-mono">
                  {formatPo(spellCalc.totalCostPo)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {spellCalc.formulaSummary}
                </div>
              </div>

              <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Regra Oficial (GGC p. 80–81)
                </div>
                <div className="text-xs text-muted-foreground leading-relaxed">
                  {tradition === "divino"
                    ? "Em templos, o pagamento costuma ser uma doação em moedas ou bens equivalentes."
                    : "Magos cobram pelo trabalho, componentes (+10%) e eventuais riscos (×4)."}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBMODO 3: SÁBIOS (TAB. 4.6) */}
      {subMode === "sabio" && (
        <div className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2 space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Assunto / Pergunta a pesquisar
              </Label>
              <Input
                value={sageTopic}
                onChange={(e) => setSageTopic(e.target.value)}
                placeholder="Ex.: Identificar runas da tumba..."
                className="h-9 text-xs w-full"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">
                Complexidade (Tab. 4.6)
              </Label>
              <Select
                value={sageQuestionId}
                onValueChange={(v) => {
                  const nextId = v as SageQuestionTypeId;
                  setSageQuestionId(nextId);
                  const found = SAGE_QUESTIONS_TABLE_4_6.find(
                    (q) => q.id === nextId,
                  );
                  if (found) {
                    setSageExtraPo(
                      found.extraMaxPo > 0
                        ? Math.round((found.extraMinPo + found.extraMaxPo) / 2)
                        : 0,
                    );
                  }
                }}
              >
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAGE_QUESTIONS_TABLE_4_6.map((q) => (
                    <SelectItem key={q.id} value={q.id}>
                      {q.label} — {q.baseCostPo} po ({q.timeLabel})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs font-medium">Perguntas</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={sageQuestionsCount}
                onChange={(e) =>
                  setSageQuestionsCount(
                    Math.max(1, Number(e.target.value) || 1),
                  )
                }
                className="h-9 text-xs font-mono w-full"
              />
            </div>
          </div>

          {sageQuestion.extraMaxPo > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center rounded-lg border border-border/70 bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">
                <strong>Custo adicional (Tab. 4.6):</strong>{" "}
                {sageQuestion.extraCostLabel} (livros raros, correspondência,
                reagentes).
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs whitespace-nowrap">Extra (PO):</Label>
                <Input
                  type="number"
                  min={sageQuestion.extraMinPo}
                  max={sageQuestion.extraMaxPo * 2}
                  value={sageExtraPo}
                  onChange={(e) =>
                    setSageExtraPo(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="h-8 text-xs font-mono flex-1 min-w-0"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 text-xs shrink-0 cursor-pointer"
                  onClick={() => {
                    const rolled =
                      Math.floor(
                        Math.random() *
                          (sageQuestion.extraMaxPo -
                            sageQuestion.extraMinPo +
                            1),
                      ) + sageQuestion.extraMinPo;
                    setSageExtraPo(rolled);
                  }}
                >
                  <Dices className="h-3.5 w-3.5" /> Rolar
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                Custo Total
              </div>
              <div className="text-xl font-bold font-mono">
                {formatPo(sageCalc.totalCostPo)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatPo(sageCalc.baseCostPo)} base
                {sageCalc.extraCostPo > 0
                  ? ` + ${formatPo(sageCalc.extraCostPo)} extra`
                  : ""}{" "}
                × {sageCalc.questionsCount}
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
                <Clock className="h-3.5 w-3.5" />
                Tempo de Pesquisa
              </div>
              <div className="text-xl font-bold font-mono">
                {sageCalc.timeLabel}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {sageQuestion.description}
              </div>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
                <MapPin className="h-3.5 w-3.5" />
                Localizar Sábio
              </div>
              <div className="text-xl font-bold font-mono">
                DB 18 + Comunidade
              </div>
              <div className="text-[11px] text-muted-foreground">
                Sábio comum DB 18 · Religioso DB 12 (Tab. 4.1 & 4.2)
              </div>
            </div>
          </div>
        </div>
      )}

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
            disabled={subMode === "conjurador" && spellCalc.refused}
            onClick={() => setConfirmOpen(true)}
            className="gap-1.5 flex-1 sm:flex-initial cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Contratar
          </Button>
        </div>
      </div>

      <HireConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar Contratação"
        contractSummary={contractSummary}
        costPo={activeCostPo}
        profile={profile}
        onProfileChange={setProfile}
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
