"use client";

import { Coins, UserPlus, Users, Wallet } from "lucide-react";
import { useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useContainers } from "@/modules/containers/use-containers";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  usePinnedSheetGroups,
  useSheetGroups,
} from "@/modules/fichas/use-sheet-groups";
import { useSheets } from "@/modules/fichas/use-sheets";
import {
  getDestinationSummary,
  type WorkshopDestination,
} from "@/modules/oficina/data/workshop-apply";
import { formatPo, type NpcLifeProfile } from "../domain/hireling-rules";
import { NpcLifeCard } from "./npc-life-card";

interface HireConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  contractSummary: string;
  costPo: number;
  costLabel?: string;
  profile: NpcLifeProfile;
  onProfileChange: (next: NpcLifeProfile) => void;
  profileTitle?: string;
  groupId: string;
  onGroupIdChange: (groupId: string) => void;
  payer: WorkshopDestination | null;
  onPayerChange: (payer: WorkshopDestination | null) => void;
  deductGold: boolean;
  onDeductGoldChange: (checked: boolean) => void;
  onConfirm: (alsoCreateNpc: boolean) => void;
}

function serializeDestination(dest: WorkshopDestination | null): string {
  if (!dest) return "";
  if (dest.kind === "sheet") return `sheet:${dest.id}`;
  if (dest.kind === "group") return `group:${dest.groupId}`;
  return `container:${dest.id}`;
}

function parseDestination(raw: string): WorkshopDestination | null {
  if (!raw) return null;
  const [kind, ...rest] = raw.split(":");
  const id = rest.join(":");
  if (!id) return null;
  if (kind === "sheet") return { kind: "sheet", id };
  if (kind === "group") return { kind: "group", groupId: id };
  if (kind === "container") return { kind: "container", id };
  return null;
}

export function HireConfirmModal({
  open,
  onOpenChange,
  title,
  contractSummary,
  costPo,
  costLabel,
  profile,
  onProfileChange,
  profileTitle,
  groupId,
  onGroupIdChange,
  payer,
  onPayerChange,
  deductGold,
  onDeductGoldChange,
  onConfirm,
}: HireConfirmModalProps) {
  const { sheets } = useSheets();
  const { groups } = useSheetGroups();
  const { pinnedGroupIds } = usePinnedSheetGroups();
  const { containers } = useContainers();

  const playerSheets = sheets.filter((s) => s.type !== "monstro");
  const standaloneContainers = containers.filter((c) => !c.groupId);

  useEffect(() => {
    if (groupId || groups.length === 0) return;
    const pinned = pinnedGroupIds.find((id) => groups.some((g) => g.id === id));
    onGroupIdChange(pinned ?? groups[0].id);
  }, [groupId, groups, pinnedGroupIds, onGroupIdChange]);

  useEffect(() => {
    if (payer) return;
    if (groupId) {
      onPayerChange({ kind: "group", groupId });
      return;
    }
    if (playerSheets.length > 0) {
      onPayerChange({ kind: "sheet", id: playerSheets[0].id });
    }
  }, [payer, groupId, playerSheets, onPayerChange]);

  const payerSummary = getDestinationSummary(payer);
  const hasEnoughGold =
    !deductGold || costPo <= 0 || payerSummary.availablePo + 0.0001 >= costPo;
  const isBlocked = deductGold && (!payer || !hasEnoughGold);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-primary shrink-0" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {contractSummary}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <NpcLifeCard
            profile={profile}
            onChange={onProfileChange}
            title={profileTitle || "Identidade & Vida do Contratado"}
          />

          <div className="rounded-xl border border-border/80 bg-card/70 p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs font-medium flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-primary shrink-0" />
                  Grupo contratante
                </Label>
                <Select value={groupId} onValueChange={onGroupIdChange}>
                  <SelectTrigger className="h-9 text-xs w-full min-w-0">
                    <SelectValue placeholder="Selecione um grupo" />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                        {pinnedGroupIds.includes(g.id) ? " ★" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Checkbox
                      id="modal-deduct-gold"
                      checked={deductGold}
                      onCheckedChange={(v) => onDeductGoldChange(Boolean(v))}
                    />
                    <Label
                      htmlFor="modal-deduct-gold"
                      className="text-xs font-medium cursor-pointer flex items-center gap-1 truncate"
                    >
                      <Wallet className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      Descontar {costLabel || formatPo(costPo)}
                    </Label>
                  </div>
                  {deductGold && payer && (
                    <Badge
                      variant={hasEnoughGold ? "secondary" : "destructive"}
                      className="font-mono text-[10px]"
                    >
                      <Coins className="h-3 w-3 mr-1" />
                      {formatGoldSummary(payerSummary.availablePo)} PO
                    </Badge>
                  )}
                </div>

                <Select
                  disabled={!deductGold}
                  value={serializeDestination(payer)}
                  onValueChange={(val) => onPayerChange(parseDestination(val))}
                >
                  <SelectTrigger className="h-9 text-xs w-full min-w-0">
                    <SelectValue placeholder="Quem paga o contrato?" />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Bagagens de Grupos</SelectLabel>
                        {groups.map((g) => (
                          <SelectItem
                            key={`group:${g.id}`}
                            value={`group:${g.id}`}
                          >
                            Bagagem — {g.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    {playerSheets.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Fichas de Personagens</SelectLabel>
                        {playerSheets.map((s) => (
                          <SelectItem
                            key={`sheet:${s.id}`}
                            value={`sheet:${s.id}`}
                          >
                            {s.name} ({s.class || "Sem classe"})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    {standaloneContainers.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Containers</SelectLabel>
                        {standaloneContainers.map((c) => (
                          <SelectItem
                            key={`container:${c.id}`}
                            value={`container:${c.id}`}
                          >
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {deductGold && !hasEnoughGold && (
              <p className="text-xs text-destructive">
                Saldo insuficiente no pagador selecionado (necessário{" "}
                {formatPo(costPo)}).
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={isBlocked}
            onClick={() => onConfirm(true)}
            className="gap-1.5 w-full sm:w-auto cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Salvar + Ficha NPC
          </Button>
          <Button
            type="button"
            disabled={isBlocked}
            onClick={() => onConfirm(false)}
            className="gap-1.5 w-full sm:w-auto cursor-pointer"
          >
            <Users className="h-4 w-4" />
            Salvar Contratado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
