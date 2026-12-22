"use client";

import {
  BookOpen,
  Coins,
  Dices,
  ExternalLink,
  Pencil,
  Search,
  Shield,
  ShieldAlert,
  Swords,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useSheetGroups } from "@/modules/fichas/use-sheet-groups";
import {
  type HirelingRecord,
  promoteHirelingToNpcSheet,
  useHirelings,
} from "../../data/use-hirelings";
import {
  formatPo,
  HENCHMAN_LOYALTY_TABLE_4_17,
  type HirelingCategory,
  MERCENARY_LOYALTY_TABLE_4_23,
  MORAL_REACTION_TABLE_4_25,
  MORAL_SITUATIONAL_TABLE,
} from "../../domain/hireling-rules";
import {
  CharismaCheckCard,
  type CharismaRollOutcome,
} from "../charisma-check-card";

const CATEGORY_META: Record<
  HirelingCategory,
  { label: string; icon: typeof Users; badgeClass: string }
> = {
  adepto: {
    label: "Adepto",
    icon: UserCheck,
    badgeClass:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  sabio: {
    label: "Sábio / Conjurador",
    icon: BookOpen,
    badgeClass:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  },
  capanga: {
    label: "Capanga",
    icon: Swords,
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  mercenario: {
    label: "Mercenário",
    icon: Shield,
    badgeClass:
      "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  },
};

export function RosterTab() {
  const { hirelings, updateHireling, deleteHireling } = useHirelings();
  const { groups } = useSheetGroups();

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [refOpen, setRefOpen] = useState(false);

  // Modal de Teste de Lealdade / Moral
  const [checkTarget, setCheckTarget] = useState<HirelingRecord | null>(null);
  const [checkType, setCheckType] = useState<"loyalty" | "moral">("moral");
  const [moralSitId, setMoralSitId] = useState<string>("dura");
  const [extraLoyaltyCl, setExtraLoyaltyCl] = useState<number>(0);
  const [pendingLoyaltyUpdate, setPendingLoyaltyUpdate] =
    useState<CharismaRollOutcome | null>(null);

  // Modal de Edição de Notas / Grupo
  const [editTarget, setEditTarget] = useState<HirelingRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editGroupId, setEditGroupId] = useState("");

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) map.set(g.id, g.name);
    return map;
  }, [groups]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hirelings.filter((h) => {
      if (groupFilter !== "all" && (h.groupId || "") !== groupFilter) {
        return false;
      }
      if (categoryFilter !== "all" && h.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.role.toLowerCase().includes(q) ||
        h.background.toLowerCase().includes(q) ||
        h.personality.some((p) => p.toLowerCase().includes(q)) ||
        h.notes.toLowerCase().includes(q)
      );
    });
  }, [hirelings, groupFilter, categoryFilter, search]);

  const stats = useMemo(() => {
    let totalHeads = 0;
    let totalMonthlyPo = 0;
    let npcCount = 0;
    for (const h of filtered) {
      totalHeads += Math.max(1, h.quantity || 1);
      totalMonthlyPo += Number(h.monthlyCostPo || 0);
      if (h.linkedSheetId) npcCount += 1;
    }
    return {
      contracts: filtered.length,
      totalHeads,
      totalMonthlyPo,
      npcCount,
    };
  }, [filtered]);

  const handlePromote = (record: HirelingRecord) => {
    const res = promoteHirelingToNpcSheet(record);
    if (res.ok) {
      toast.success(
        `Ficha NPC criada para ${record.name}! Agora disponível em /fichas.`,
      );
    } else {
      toast.error(res.message);
    }
  };

  const handleDelete = (record: HirelingRecord) => {
    deleteHireling(record.id);
    toast.success(`${record.name} removido da lista de contratados.`);
  };

  const openCheckModal = (record: HirelingRecord) => {
    setCheckTarget(record);
    setCheckType("moral");
    setMoralSitId("dura");
    setExtraLoyaltyCl(0);
    setPendingLoyaltyUpdate(null);
  };

  const applyRolledLoyalty = () => {
    if (!checkTarget || !pendingLoyaltyUpdate?.loyaltyTier) return;
    const tier = pendingLoyaltyUpdate.loyaltyTier;
    updateHireling(checkTarget.id, {
      loyaltyCl: tier.nextCl,
      loyaltyRating: tier.ratingLabel,
      loyaltyResponse: tier.response,
    });
    toast.success(
      `Lealdade de ${checkTarget.name} atualizada: ${tier.ratingLabel} (ND ${tier.nextCl >= 0 ? `+${tier.nextCl}` : tier.nextCl}).`,
    );
    setCheckTarget(null);
  };

  const openEditModal = (record: HirelingRecord) => {
    setEditTarget(record);
    setEditName(record.name);
    setEditNotes(record.notes);
    setEditGroupId(record.groupId || "");
  };

  const saveEdit = () => {
    if (!editTarget) return;
    updateHireling(editTarget.id, {
      name: editName.trim() || editTarget.name,
      notes: editNotes,
      groupId: editGroupId || undefined,
    });
    toast.success("Contratado atualizado.");
    setEditTarget(null);
  };

  const moralSit =
    MORAL_SITUATIONAL_TABLE.find((m) => m.id === moralSitId) ??
    MORAL_SITUATIONAL_TABLE[1];

  return (
    <div className="space-y-4">
      {/* Resumo Financeiro & Efetivo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border/80 bg-card/80 p-3.5">
          <div className="text-[11px] text-muted-foreground">Contratos</div>
          <div className="text-xl font-bold font-mono">{stats.contracts}</div>
        </div>
        <div className="rounded-xl border border-border/80 bg-card/80 p-3.5">
          <div className="text-[11px] text-muted-foreground">Efetivo Total</div>
          <div className="text-xl font-bold font-mono">
            {stats.totalHeads}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {stats.totalHeads === 1 ? "pessoa" : "pessoas"}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
          <div className="text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1">
            <Coins className="h-3.5 w-3.5 shrink-0" /> Folha Mensal
          </div>
          <div className="text-xl font-bold font-mono">
            {formatPo(stats.totalMonthlyPo)}
          </div>
        </div>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5">
          <div className="text-[11px] text-primary">Fichas NPC</div>
          <div className="text-xl font-bold font-mono">{stats.npcCount}</div>
        </div>
      </div>

      {/* Filtros + Botão Referência Moral & Reação */}
      <div className="rounded-xl border border-border/80 bg-card/75 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
        <div className="relative lg:col-span-4 min-w-0">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, função, personalidade..."
            className="h-9 pl-8 text-xs w-full"
          />
        </div>

        <div className="lg:col-span-3 min-w-0">
          <Select value={groupFilter} onValueChange={setGroupFilter}>
            <SelectTrigger className="h-9 text-xs w-full min-w-0">
              <SelectValue placeholder="Filtrar por grupo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os grupos</SelectItem>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-2 min-w-0">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 text-xs w-full min-w-0">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="adepto">Adeptos</SelectItem>
              <SelectItem value="sabio">Sábios</SelectItem>
              <SelectItem value="capanga">Capangas</SelectItem>
              <SelectItem value="mercenario">Mercenários</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-3 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRefOpen(true)}
            className="h-9 w-full gap-1.5 text-xs cursor-pointer"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="truncate">Referência: Moral & Reação</span>
          </Button>
        </div>
      </div>

      {/* Lista de Contratados */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center space-y-2">
          <Users className="h-8 w-8 text-muted-foreground mx-auto opacity-60" />
          <div className="text-sm font-semibold">
            Nenhum contratado registrado ainda
          </div>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Use as abas <strong>Adeptos & Sábios</strong>,{" "}
            <strong>Capangas</strong> ou <strong>Mercenários</strong> para
            simular custos e contratar. Os testes de{" "}
            <strong>Moral, Lealdade e Reação</strong> acontecem aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((h) => {
            const meta = CATEGORY_META[h.category];
            const Icon = meta.icon;
            const groupName = h.groupId ? groupNameMap.get(h.groupId) : null;

            return (
              <div
                key={h.id}
                className="rounded-xl border border-border/80 bg-card/85 p-4 flex flex-col justify-between gap-3 min-w-0"
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold truncate">{h.name}</h3>
                        <Badge
                          variant="outline"
                          className={`text-[10px] gap-1 ${meta.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </Badge>
                        {h.quantity > 1 && (
                          <Badge
                            variant="secondary"
                            className="font-mono text-[10px]"
                          >
                            ×{h.quantity}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {h.role} · {h.race}
                        {h.level > 1 || h.category === "capanga"
                          ? ` · Nv. ${h.level}`
                          : ""}
                        {groupName ? ` · Grupo: ${groupName}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 cursor-pointer"
                        title="Editar notas"
                        onClick={() => openEditModal(h)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                        title="Remover contratado"
                        onClick={() => handleDelete(h)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Vida do PNJ */}
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="text-[11px]">
                      {h.disposition}
                    </Badge>
                    <Badge variant="outline" className="text-[11px]">
                      {h.background}
                    </Badge>
                    {h.personality.map((trait, idx) => (
                      <Badge
                        key={`${h.id}-trait-${idx}`}
                        variant="secondary"
                        className="text-[11px]"
                      >
                        {trait}
                      </Badge>
                    ))}
                  </div>

                  {/* Pagamento & Lealdade */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2 min-w-0">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Pagamento
                      </div>
                      <div className="font-semibold font-mono text-amber-700 dark:text-amber-300 truncate">
                        {h.payScheduleLabel}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                        <span>Lealdade</span>
                        <span className="font-mono">
                          ND{" "}
                          {h.loyaltyCl >= 0 ? `+${h.loyaltyCl}` : h.loyaltyCl}
                        </span>
                      </div>
                      <div className="font-semibold truncate">
                        {h.loyaltyRating}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {h.loyaltyResponse}
                  </p>

                  {h.notes && (
                    <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-2">
                      {h.notes}
                    </p>
                  )}
                </div>

                {/* Rodapé de Ações */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openCheckModal(h)}
                    className="gap-1.5 text-xs h-8 cursor-pointer"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Moral & Lealdade
                  </Button>

                  {h.linkedSheetId ? (
                    <Button
                      asChild
                      size="sm"
                      variant="secondary"
                      className="gap-1.5 text-xs h-8 ml-auto"
                    >
                      <Link href={`/fichas/${h.linkedSheetId}`}>
                        <ExternalLink className="h-3.5 w-3.5" />
                        Abrir Ficha NPC
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handlePromote(h)}
                      className="gap-1.5 text-xs h-8 ml-auto cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Criar Ficha NPC
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Teste de Moral, Reação & Lealdade */}
      <Dialog
        open={Boolean(checkTarget)}
        onOpenChange={(open) => {
          if (!open) setCheckTarget(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Dices className="h-4 w-4 text-primary shrink-0" />
              Moral & Lealdade — {checkTarget?.name}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Lealdade atual: <strong>{checkTarget?.loyaltyRating}</strong> (ND{" "}
              {checkTarget && checkTarget.loyaltyCl >= 0
                ? `+${checkTarget.loyaltyCl}`
                : checkTarget?.loyaltyCl}
              ).
            </DialogDescription>
          </DialogHeader>

          {checkTarget && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 min-w-0">
                  <Label className="text-xs">Tipo de Teste</Label>
                  <Select
                    value={checkType}
                    onValueChange={(v) => {
                      setCheckType(v as "loyalty" | "moral");
                      setPendingLoyaltyUpdate(null);
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="moral">
                        Moral & Reação (
                        {checkTarget.category === "mercenario"
                          ? "Tab. 4.24 & 4.25"
                          : "Tab. 4.7 / 4.18"}
                        )
                      </SelectItem>
                      <SelectItem value="loyalty">
                        Lealdade (
                        {checkTarget.category === "mercenario"
                          ? "Tab. 4.23"
                          : "Tab. 4.17"}
                        )
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {checkType === "moral" ? (
                  <div className="space-y-1 min-w-0">
                    <Label className="text-xs">Situação de Moral</Label>
                    <Select value={moralSitId} onValueChange={setMoralSitId}>
                      <SelectTrigger className="h-9 text-xs w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MORAL_SITUATIONAL_TABLE.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.label} (ND {m.cl >= 0 ? `+${m.cl}` : m.cl})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-1 min-w-0">
                    <Label className="text-xs">
                      Ajuste extra de ND (tratamento/tesouro)
                    </Label>
                    <Input
                      type="number"
                      min={-10}
                      max={20}
                      value={extraLoyaltyCl}
                      onChange={(e) =>
                        setExtraLoyaltyCl(Number(e.target.value) || 0)
                      }
                      className="h-9 text-xs font-mono w-full"
                    />
                  </div>
                )}
              </div>

              <CharismaCheckCard
                title={
                  checkType === "loyalty"
                    ? "Verificação de Lealdade (Carisma)"
                    : "Verificação de Moral Situacional (Carisma)"
                }
                cl={
                  checkType === "loyalty"
                    ? checkTarget.loyaltyCl + extraLoyaltyCl
                    : checkTarget.loyaltyCl + moralSit.cl
                }
                mode={
                  checkType === "loyalty"
                    ? checkTarget.category === "mercenario"
                      ? "mercenary-loyalty"
                      : "henchman-loyalty"
                    : checkTarget.category === "mercenario"
                      ? "mercenary-moral"
                      : "henchman-moral"
                }
                onRollResult={(outcome) => {
                  if (checkType === "loyalty") {
                    setPendingLoyaltyUpdate(outcome);
                  }
                }}
              />

              {checkType === "moral" &&
                checkTarget.category === "mercenario" && (
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-1.5">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                      Tabela 4.25 — Reação de Mercenários por Margem de Falha
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      {MORAL_REACTION_TABLE_4_25.filter(
                        (r) => r.id !== "pass",
                      ).map((row) => (
                        <div
                          key={row.id}
                          className="rounded border border-border/50 bg-background/60 px-2 py-1.5"
                        >
                          <div className="font-semibold">
                            {row.rangeLabel}: {row.title}
                          </div>
                          <div className="text-muted-foreground">
                            {row.response}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCheckTarget(null)}
            >
              Fechar
            </Button>
            {checkType === "loyalty" && pendingLoyaltyUpdate?.loyaltyTier && (
              <Button
                type="button"
                onClick={applyRolledLoyalty}
                className="cursor-pointer"
              >
                Salvar Nova Lealdade (
                {pendingLoyaltyUpdate.loyaltyTier.ratingLabel})
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Referência Rápida de Moral, Reação & Lealdade */}
      <Dialog open={refOpen} onOpenChange={setRefOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-primary shrink-0" />
              Referência Rápida — Moral, Reação & Lealdade (GGC Cap. 4)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Todos os testes usam Jogada de Proteção de Carisma (DB 12 se CAR
              Primário / DB 18 se Secundário) + Nível + Mod. CAR.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            {/* Moral Situacional */}
            <div className="space-y-1.5">
              <h4 className="font-semibold text-foreground">
                Moral Situacional (Tab. 4.7 / 4.18 / 4.24)
              </h4>
              <p className="text-[11px] text-muted-foreground">
                Soma o ND da situação + o ND da lealdade atual do contratado.
                Capangas com lealdade +7 ou superior nunca fogem por moral salvo
                se o grupo desmoronar.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {MORAL_SITUATIONAL_TABLE.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5"
                  >
                    <span>{row.label}</span>
                    <Badge variant="outline" className="font-mono shrink-0">
                      ND {row.cl >= 0 ? `+${row.cl}` : row.cl}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Reação de Mercenários */}
            <div className="space-y-1.5">
              <h4 className="font-semibold text-foreground">
                Jogada de Moral & Reação de Mercenários (Tab. 4.25)
              </h4>
              <div className="space-y-1.5">
                {MORAL_REACTION_TABLE_4_25.filter((r) => r.id !== "pass").map(
                  (row) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2"
                    >
                      <span className="font-semibold">
                        {row.rangeLabel} ({row.title}):
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {row.response}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>

            {/* Lealdade Capangas & Mercenários */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <h4 className="font-semibold text-foreground">
                  Lealdade — Capangas (Tab. 4.17)
                </h4>
                <div className="space-y-1">
                  {HENCHMAN_LOYALTY_TABLE_4_17.map((t) => (
                    <div
                      key={t.id}
                      className="rounded border border-border/60 bg-muted/15 px-2 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-1 font-semibold">
                        <span>
                          {t.marginLabel} — {t.ratingLabel}
                        </span>
                        <span className="font-mono text-[10px]">
                          ND {t.nextCl >= 0 ? `+${t.nextCl}` : t.nextCl}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t.response}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-semibold text-foreground">
                  Lealdade — Mercenários (Tab. 4.23)
                </h4>
                <div className="space-y-1">
                  {MERCENARY_LOYALTY_TABLE_4_23.map((t) => (
                    <div
                      key={t.id}
                      className="rounded border border-border/60 bg-muted/15 px-2 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-1 font-semibold">
                        <span>
                          {t.marginLabel} — {t.ratingLabel}
                        </span>
                        <span className="font-mono text-[10px]">
                          ND {t.nextCl >= 0 ? `+${t.nextCl}` : t.nextCl}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t.response}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefOpen(false)}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Editar Notas / Grupo */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Contratado</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nome</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-9 text-xs w-full"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Grupo vinculado</Label>
              <Select value={editGroupId} onValueChange={setEditGroupId}>
                <SelectTrigger className="h-9 text-xs w-full min-w-0">
                  <SelectValue placeholder="Sem grupo" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Observações</Label>
              <Textarea
                rows={4}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="text-xs w-full"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTarget(null)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={saveEdit}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
