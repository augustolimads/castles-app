"use client";

import {
  ArrowRightLeft,
  Box,
  Hand,
  Minus,
  Plus,
  Search,
  User,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/utils";
import {
  CONTAINERS_UPDATED_EVENT,
  type Container,
  loadContainersFromStorage,
} from "@/modules/containers/use-containers";
import {
  transferItemFromContainer,
  transferItemFromSheet,
} from "../../item-transfer";
import { useSheetGroups } from "../../use-sheet-groups";
import { useSheets } from "../../use-sheets";

export type TransferSource =
  | { kind: "sheet"; sheetId: string }
  | { kind: "container"; containerId: string };

export interface TransferItemInfo {
  id: string;
  name: string;
  iconSrc: string;
  maxQuantity: number;
  equipped?: boolean;
}

interface ItemTransferModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: TransferSource;
  item: TransferItemInfo | null;
  onTransferred?: () => void;
}

export function ItemTransferModal({
  open,
  onOpenChange,
  source,
  item,
  onTransferred,
}: ItemTransferModalProps) {
  const { sheets } = useSheets();
  const { groups } = useSheetGroups();

  const [activeTab, setActiveTab] = useState<"characters" | "containers">(
    "characters",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [containers, setContainers] = useState<Container[]>([]);

  useEffect(() => {
    if (!open || !item) return;
    setSearchTerm("");
    setQuantity(Math.max(1, item.maxQuantity));
    setActiveTab("characters");
    setContainers(loadContainersFromStorage());
  }, [open, item]);

  useEffect(() => {
    if (!open) return;
    const syncContainers = () => setContainers(loadContainersFromStorage());
    window.addEventListener(CONTAINERS_UPDATED_EVENT, syncContainers);
    window.addEventListener("storage", syncContainers);
    return () => {
      window.removeEventListener(CONTAINERS_UPDATED_EVENT, syncContainers);
      window.removeEventListener("storage", syncContainers);
    };
  }, [open]);

  const groupNameBySheetId = useMemo(() => {
    const map = new Map<string, string>();
    for (const group of groups) {
      for (const sheetId of group.sheetIds) {
        map.set(sheetId, group.name);
      }
    }
    return map;
  }, [groups]);

  const eligibleCharacters = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return sheets
      .filter((sheet) => {
        if (sheet.type === "monstro") return false;
        if (source.kind === "sheet" && sheet.id === source.sheetId) {
          return false;
        }
        if (!term) return true;
        const groupName = groupNameBySheetId.get(sheet.id) ?? "";
        return (
          sheet.name.toLowerCase().includes(term) ||
          (sheet.race || "").toLowerCase().includes(term) ||
          (sheet.class || "").toLowerCase().includes(term) ||
          groupName.toLowerCase().includes(term)
        );
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );
  }, [sheets, source, searchTerm, groupNameBySheetId]);

  const eligibleContainers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return containers
      .filter((container) => {
        if (
          source.kind === "container" &&
          container.id === source.containerId
        ) {
          return false;
        }
        if (!term) return true;
        return container.name.toLowerCase().includes(term);
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );
  }, [containers, source, searchTerm]);

  if (!item) return null;

  const maxQty = Math.max(1, item.maxQuantity);
  const safeQuantity = Math.max(1, Math.min(maxQty, quantity));

  function handleTransfer(
    destination:
      | { kind: "sheet"; id: string }
      | { kind: "container"; id: string },
  ) {
    if (!item) return;

    const result =
      source.kind === "sheet"
        ? transferItemFromSheet({
            sourceSheetId: source.sheetId,
            itemId: item.id,
            quantity: safeQuantity,
            destination,
          })
        : transferItemFromContainer({
            sourceContainerId: source.containerId,
            itemId: item.id,
            quantity: safeQuantity,
            destination,
          });

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    const qtyText = result.quantity > 1 ? ` (${result.quantity}x)` : "";
    const unequipNote =
      result.wasEquipped && safeQuantity >= maxQty ? " (desequipado)" : "";
    toast.success(
      `${result.itemName}${qtyText} transferido para ${result.targetName}${unequipNote}.`,
    );
    onOpenChange(false);
    onTransferred?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            Transferir Item
          </DialogTitle>
          <DialogDescription>
            Escolha o personagem ou container de destino para{" "}
            <strong className="text-foreground">
              {item.name || "este item"}
            </strong>
            .
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 flex-1 min-h-0 flex flex-col">
          {/* Resumo do item + seletor de quantidade */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Image
                src={item.iconSrc}
                alt={item.name || "Item"}
                width={32}
                height={32}
                unoptimized={item.iconSrc.startsWith("http://")}
                className="h-8 w-8 shrink-0 rounded border object-cover bg-accent/40"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {item.name || "Sem nome"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Disponível: {maxQty}x
                </p>
              </div>
            </div>

            {maxQty > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <Label
                  htmlFor="transfer-qty"
                  className="text-xs text-muted-foreground"
                >
                  Qtd:
                </Label>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-7 w-7 cursor-pointer"
                  disabled={safeQuantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <Input
                  id="transfer-qty"
                  type="number"
                  min={1}
                  max={maxQty}
                  value={safeQuantity}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isNaN(parsed)) {
                      setQuantity(1);
                    } else {
                      setQuantity(Math.max(1, Math.min(maxQty, parsed)));
                    }
                  }}
                  className="h-7 w-14 px-1.5 text-center text-xs tabular-nums"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-7 w-7 cursor-pointer"
                  disabled={safeQuantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  aria-label="Aumentar quantidade"
                >
                  <Plus className="h-3 w-3" />
                </Button>
                {safeQuantity < maxQty && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs cursor-pointer"
                    onClick={() => setQuantity(maxQty)}
                  >
                    Todos
                  </Button>
                )}
              </div>
            )}
          </div>

          {item.equipped && safeQuantity >= maxQty && (
            <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
              <Hand className="h-3.5 w-3.5 shrink-0" />
              <span>
                Este item está equipado e será desequipado automaticamente ao
                transferir.
              </span>
            </div>
          )}

          {/* Busca por nome */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>

          {/* 2 Abas: Personagens e Containers */}
          <Tabs
            value={activeTab}
            onValueChange={(value) =>
              setActiveTab(value as "characters" | "containers")
            }
            className="flex-1 min-h-0 flex flex-col"
          >
            <TabsList className="grid w-full grid-cols-2 shrink-0">
              <TabsTrigger
                value="characters"
                className="gap-1.5 cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                Personagens ({eligibleCharacters.length})
              </TabsTrigger>
              <TabsTrigger
                value="containers"
                className="gap-1.5 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5" />
                Containers ({eligibleContainers.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="characters"
              className="flex-1 min-h-0 overflow-y-auto rounded-lg border divide-y mt-2 max-h-[40vh]"
            >
              {eligibleCharacters.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 px-4">
                  Nenhum personagem disponível para transferência.
                </p>
              ) : (
                eligibleCharacters.map((sheet) => {
                  const groupName = groupNameBySheetId.get(sheet.id);
                  return (
                    <button
                      key={sheet.id}
                      type="button"
                      onClick={() =>
                        handleTransfer({ kind: "sheet", id: sheet.id })
                      }
                      className="w-full p-2.5 hover:bg-accent/60 transition flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div
                        className="h-9 w-9 shrink-0 rounded-md border bg-cover bg-center bg-muted"
                        style={{
                          backgroundImage: `url(${sheet.portrait || "/placeholder-portrait.jpg"})`,
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-sm truncate">
                            {sheet.name}
                          </span>
                          {sheet.type === "npc" && (
                            <Badge
                              variant="outline"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              NPC
                            </Badge>
                          )}
                          {groupName && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              {groupName}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {sheet.race || "Sem raça"} -{" "}
                          {sheet.class || "Sem classe"} · Nv. {sheet.level}
                        </p>
                      </div>
                      <ArrowRightLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                })
              )}
            </TabsContent>

            <TabsContent
              value="containers"
              className="flex-1 min-h-0 overflow-y-auto rounded-lg border divide-y mt-2 max-h-[40vh]"
            >
              {eligibleContainers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 px-4">
                  Nenhum container disponível para transferência.
                </p>
              ) : (
                eligibleContainers.map((container) => {
                  const totalEv = container.items.reduce(
                    (sum, i) => sum + Number(i.ev || 0) * (i.quantity || 1),
                    0,
                  );
                  return (
                    <button
                      key={container.id}
                      type="button"
                      onClick={() =>
                        handleTransfer({ kind: "container", id: container.id })
                      }
                      className="w-full p-2.5 hover:bg-accent/60 transition flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="h-9 w-9 shrink-0 rounded-md border bg-accent/50 flex items-center justify-center">
                        <Box className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">
                          {container.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {container.items.length}{" "}
                          {container.items.length === 1 ? "item" : "itens"} ·{" "}
                          {formatNumber(totalEv)} EV
                          {container.maxCapacity
                            ? ` / ${formatNumber(container.maxCapacity)}`
                            : ""}
                        </p>
                      </div>
                      <ArrowRightLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                })
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
