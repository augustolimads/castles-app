"use client";

import {
  Backpack,
  Check,
  Coins,
  Copy,
  Package,
  Send,
  User,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
} from "../data/workshop-apply";

interface DestinationActionBarProps {
  destination: WorkshopDestination | null;
  onDestinationChange: (dest: WorkshopDestination | null) => void;
  costPo: number;
  deductGold: boolean;
  onDeductGoldChange: (next: boolean) => void;
  actionLabel: string;
  disabled?: boolean;
  sheetsOnly?: boolean;
  onConfirm: () => void;
  copyText: string;
  upgradeInPlaceLabel?: string | null;
}

function encodeDestination(dest: WorkshopDestination | null): string {
  if (!dest) return "";
  if (dest.kind === "sheet") return `sheet:${dest.id}`;
  if (dest.kind === "group") return `group:${dest.groupId}`;
  return `container:${dest.id}`;
}

function decodeDestination(value: string): WorkshopDestination | null {
  if (value.startsWith("sheet:")) {
    return { kind: "sheet", id: value.slice("sheet:".length) };
  }
  if (value.startsWith("group:")) {
    return { kind: "group", groupId: value.slice("group:".length) };
  }
  if (value.startsWith("container:")) {
    return { kind: "container", id: value.slice("container:".length) };
  }
  return null;
}

export function DestinationActionBar({
  destination,
  onDestinationChange,
  costPo,
  deductGold,
  onDeductGoldChange,
  actionLabel,
  disabled = false,
  sheetsOnly = false,
  onConfirm,
  copyText,
  upgradeInPlaceLabel,
}: DestinationActionBarProps) {
  const { sheets } = useSheets();
  const { groups } = useSheetGroups();
  const { pinnedGroupIds } = usePinnedSheetGroups();
  const { containers } = useContainers();
  const [copied, setCopied] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const characterSheets = useMemo(
    () => sheets.filter((s) => s.type !== "monstro"),
    [sheets],
  );
  const standaloneContainers = useMemo(
    () => containers.filter((c) => !c.groupId),
    [containers],
  );

  // Seleciona destino padrão (grupo fixado ou 1ª ficha) se ainda não selecionado
  useEffect(() => {
    if (destination) return;
    if (!sheetsOnly && pinnedGroupIds.length > 0) {
      const pinned = groups.find((g) => g.id === pinnedGroupIds[0]);
      if (pinned) {
        onDestinationChange({ kind: "group", groupId: pinned.id });
        return;
      }
    }
    if (characterSheets.length > 0) {
      onDestinationChange({ kind: "sheet", id: characterSheets[0].id });
      return;
    }
    if (!sheetsOnly && groups.length > 0) {
      onDestinationChange({ kind: "group", groupId: groups[0].id });
    }
  }, [
    destination,
    sheetsOnly,
    pinnedGroupIds,
    groups,
    characterSheets,
    onDestinationChange,
  ]);

  // Reagir a alterações no storage para manter saldo de PO atualizado
  useEffect(() => {
    const bump = () => setRefreshTick((t) => t + 1);
    window.addEventListener("storage", bump);
    window.addEventListener("containers-updated", bump);
    window.addEventListener("sheets-updated", bump);
    return () => {
      window.removeEventListener("storage", bump);
      window.removeEventListener("containers-updated", bump);
      window.removeEventListener("sheets-updated", bump);
    };
  }, []);

  const destSummary = useMemo(() => {
    void refreshTick;
    return getDestinationSummary(destination);
  }, [destination, refreshTick]);

  const insufficientGold =
    deductGold && costPo > 0 && destSummary.availablePo + 0.0001 < costPo;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
      toast.success("Resumo copiado para a área de transferência!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o resumo.");
    }
  };

  return (
    <div className="rounded-xl border border-primary/25 bg-card p-4 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">Destino & Entrega</p>
          <p className="text-xs text-muted-foreground">
            {upgradeInPlaceLabel
              ? `Atualizando item existente no lugar: ${upgradeInPlaceLabel}`
              : sheetsOnly
                ? "Escolha a ficha do conjurador que receberá o novo feitiço."
                : "Escolha a ficha ou bagagem do grupo que receberá o item."}
          </p>
        </div>
        {destination && (
          <Badge
            variant="outline"
            className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 tabular-nums text-xs"
          >
            <Coins className="h-3.5 w-3.5" />
            Saldo: {formatGoldSummary(destSummary.availablePo)} PO
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
        <div className="space-y-1.5 min-w-0">
          <Label className="text-xs text-muted-foreground">
            {sheetsOnly ? "Ficha do Conjurador" : "Ficha ou Bagagem de destino"}
          </Label>
          <Select
            value={encodeDestination(destination)}
            onValueChange={(v) => onDestinationChange(decodeDestination(v))}
          >
            <SelectTrigger className="h-9 text-xs w-full min-w-0">
              <SelectValue placeholder="Selecione o destino..." />
            </SelectTrigger>
            <SelectContent>
              {characterSheets.length > 0 && (
                <SelectGroup>
                  <SelectLabel className="flex items-center gap-1.5">
                    <User className="h-3 w-3" />
                    Fichas de Personagens
                  </SelectLabel>
                  {characterSheets.map((sheet) => (
                    <SelectItem key={sheet.id} value={`sheet:${sheet.id}`}>
                      {sheet.name} (Nv. {sheet.level || 1} {sheet.class})
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}

              {!sheetsOnly && groups.length > 0 && (
                <SelectGroup>
                  <SelectLabel className="flex items-center gap-1.5">
                    <Backpack className="h-3 w-3" />
                    Bagagens de Grupo
                  </SelectLabel>
                  {groups.map((group) => {
                    const isPinned = pinnedGroupIds.includes(group.id);
                    return (
                      <SelectItem key={group.id} value={`group:${group.id}`}>
                        {group.name} {isPinned ? "★ (Fixado)" : ""}
                      </SelectItem>
                    );
                  })}
                </SelectGroup>
              )}

              {!sheetsOnly && standaloneContainers.length > 0 && (
                <SelectGroup>
                  <SelectLabel className="flex items-center gap-1.5">
                    <Package className="h-3 w-3" />
                    Containers Avulsos
                  </SelectLabel>
                  {standaloneContainers.map((container) => (
                    <SelectItem
                      key={container.id}
                      value={`container:${container.id}`}
                    >
                      {container.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2 h-9">
          <Checkbox
            id="oficina-deduct-gold"
            checked={deductGold}
            onCheckedChange={(checked) => onDeductGoldChange(Boolean(checked))}
          />
          <Label
            htmlFor="oficina-deduct-gold"
            className="text-xs cursor-pointer select-none truncate"
          >
            Descontar{" "}
            <strong className="font-mono">
              {formatGoldSummary(costPo)} PO
            </strong>{" "}
            das moedas
          </Label>
        </div>
      </div>

      {insufficientGold && (
        <p className="text-xs text-destructive font-medium">
          Ouro insuficiente no destino (
          {formatGoldSummary(destSummary.availablePo)} PO disponíveis para{" "}
          {formatGoldSummary(costPo)} PO). Desmarque o desconto automático ou
          ajuste as moedas.
        </p>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center sm:justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCopy()}
          className="gap-1.5 cursor-pointer w-full sm:w-auto"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copiar resumo
            </>
          )}
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={disabled || !destination || insufficientGold}
          onClick={onConfirm}
          className="gap-1.5 cursor-pointer w-full sm:w-auto"
        >
          <Send className="h-3.5 w-3.5" />
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}
