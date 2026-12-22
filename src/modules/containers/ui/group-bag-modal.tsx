"use client";

import {
  Backpack,
  Coins,
  ExternalLink,
  Plus,
  Scale,
  Search,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/utils";
import {
  formatGoldSummary,
  inferEquipSlot,
} from "@/modules/fichas/inventory-utils";
import {
  extractACFromEffect,
  extractDamageFromEffect,
  resolveSheetEntryIcon,
} from "@/modules/fichas/item-icon";
import type { IItem } from "@/modules/fichas/types";
import {
  type SheetDetailTarget,
  SheetEntryDetailModal,
} from "@/modules/fichas/ui/desktop/sheet-entry-detail-modal";
import {
  type CoinKey,
  CoinsEditorDialog,
} from "@/modules/fichas/ui/shared/treasure-modal";
import {
  ensureGroupContainer,
  type SheetGroup,
} from "@/modules/fichas/use-sheet-groups";
import { useItems } from "@/modules/itens/use-items";
import {
  calculateContainerCoinsEv,
  calculateContainerCoinsTotalGold,
  calculateContainerItemsPrice,
  calculateContainerItemsWeight,
  calculateContainerTotalWeight,
  findGroupContainer,
  normalizeContainerTreasure,
  useContainers,
} from "../use-containers";
import { ContainerItem } from "./container-item";
import { CustomItemModal } from "./custom-item-modal";
import { ItemSearchModal } from "./item-search-modal";

interface GroupBagModalProps {
  group: SheetGroup | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GroupBagModal({
  group,
  open,
  onOpenChange,
}: GroupBagModalProps) {
  const router = useRouter();
  const { items: catalogItems } = useItems();
  const {
    containers,
    updateMaxCapacity,
    updateContainerTreasure,
    addItemToContainer,
    updateItemInContainer,
    addCustomItemToContainer,
    removeItemFromContainer,
    updateItemQuantity,
  } = useContainers();

  const [ensuredContainerId, setEnsuredContainerId] = useState<string | null>(
    null,
  );
  const [isEditingCapacity, setIsEditingCapacity] = useState(false);
  const [editCapacity, setEditCapacity] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCustomItemOpen, setIsCustomItemOpen] = useState(false);
  const [isTreasureOpen, setIsTreasureOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Garante a criação/vínculo automático do container do grupo sob demanda ao abrir o modal
  useEffect(() => {
    if (!open || !group) return;
    const ensured = ensureGroupContainer(group.id);
    if (ensured) {
      setEnsuredContainerId(ensured.id);
    }
  }, [open, group]);

  const container = useMemo(() => {
    if (!group) return null;
    if (ensuredContainerId) {
      const byEnsured = containers.find((c) => c.id === ensuredContainerId);
      if (byEnsured) return byEnsured;
    }
    return findGroupContainer(containers, group) ?? null;
  }, [containers, group, ensuredContainerId]);

  const normalizedTreasure = useMemo(
    () => normalizeContainerTreasure(container?.treasure),
    [container?.treasure],
  );
  const coinsGold = useMemo(
    () => calculateContainerCoinsTotalGold(normalizedTreasure),
    [normalizedTreasure],
  );
  const coinsEv = useMemo(
    () => calculateContainerCoinsEv(normalizedTreasure),
    [normalizedTreasure],
  );
  const itemsEv = useMemo(
    () => (container ? calculateContainerItemsWeight(container) : 0),
    [container],
  );
  const totalWeight = useMemo(
    () => (container ? calculateContainerTotalWeight(container) : 0),
    [container],
  );
  const itemsPrice = useMemo(
    () => (container ? calculateContainerItemsPrice(container) : 0),
    [container],
  );

  const selectedContainerItem =
    container && selectedItemId
      ? (container.items.find((i) => i.id === selectedItemId) ?? null)
      : null;

  const detailTarget: SheetDetailTarget | null = selectedContainerItem
    ? {
        kind: "item",
        entry: {
          id: selectedContainerItem.id,
          name: selectedContainerItem.name,
          qtd: Math.max(1, selectedContainerItem.quantity || 1),
          ev: Number(selectedContainerItem.ev ?? 0),
          gold: Number(selectedContainerItem.gold ?? 0),
          icon: selectedContainerItem.image || selectedContainerItem.icon || "",
          description:
            selectedContainerItem.effect || selectedContainerItem.obs || "",
          itemType: selectedContainerItem.type,
          attackBonus: selectedContainerItem.attackBonus,
          customDamage:
            selectedContainerItem.customDamage ??
            (extractDamageFromEffect(selectedContainerItem.effect) ||
              undefined),
          customArmorClass:
            selectedContainerItem.customArmorClass ??
            (extractACFromEffect(selectedContainerItem.effect) || undefined),
          classification: selectedContainerItem.classification,
          equipSlot: selectedContainerItem.equipSlot,
          capacity: selectedContainerItem.capacity,
          usesCurrent: selectedContainerItem.usesCurrent,
          usesMax: selectedContainerItem.usesMax,
          equipped: false,
        },
      }
    : null;

  const handleSaveContainerItem = (updated: IItem) => {
    if (!container || !selectedContainerItem) return;
    updateItemInContainer(container.id, selectedContainerItem.id, {
      ...selectedContainerItem,
      name: updated.name,
      quantity: Math.max(1, updated.qtd || 1),
      ev: updated.ev ?? 0,
      gold: updated.gold ?? selectedContainerItem.gold ?? 0,
      icon: updated.icon || "",
      image: updated.icon || "",
      effect: updated.description || "",
      attackBonus: updated.attackBonus,
      customDamage: updated.customDamage,
      customArmorClass: updated.customArmorClass,
      classification: updated.classification,
      equipSlot: updated.equipSlot,
      capacity: updated.capacity,
      usesCurrent: updated.usesCurrent,
      usesMax: updated.usesMax,
    });
  };

  const handleCoinChange = (coinKey: CoinKey, nextValue: number) => {
    if (!container) return;
    updateContainerTreasure(container.id, {
      ...normalizedTreasure,
      [coinKey]: nextValue,
    });
  };

  const isOverCapacity =
    Boolean(container?.maxCapacity) &&
    totalWeight > (container?.maxCapacity ?? 0);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Backpack className="h-5 w-5 text-primary" />
              <span className="truncate">
                Bagagem do Grupo — {container?.name ?? group?.name ?? ""}
              </span>
            </DialogTitle>
            <DialogDescription>
              Armazene tesouros, moedas e itens coletivos do grupo. Clique em
              qualquer item para editar ou transferir para um personagem.
            </DialogDescription>
          </DialogHeader>

          {container ? (
            <div className="flex flex-col gap-3 min-h-0 flex-1">
              {/* Barra de métricas e ações */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-accent/40 px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={`flex items-center gap-1 tabular-nums ${isOverCapacity ? "text-destructive font-semibold" : ""}`}
                      >
                        <Scale className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">
                          {formatNumber(totalWeight)}
                        </span>
                        <span className="text-muted-foreground">EV</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>
                        Itens: {formatNumber(itemsEv)} EV · Moedas:{" "}
                        {formatNumber(coinsEv)} EV
                      </p>
                    </TooltipContent>
                  </Tooltip>

                  <div className="flex items-center gap-1">
                    {isEditingCapacity ? (
                      <Input
                        type="number"
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        onBlur={() => {
                          const value = Number.parseFloat(editCapacity);
                          if (!Number.isNaN(value) && value >= 0) {
                            updateMaxCapacity(container.id, value);
                          }
                          setIsEditingCapacity(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const value = Number.parseFloat(editCapacity);
                            if (!Number.isNaN(value) && value >= 0) {
                              updateMaxCapacity(container.id, value);
                            }
                            setIsEditingCapacity(false);
                          }
                        }}
                        className="h-6 w-16 px-1 text-xs"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditCapacity(
                            container.maxCapacity?.toString() || "",
                          );
                          setIsEditingCapacity(true);
                        }}
                        title="Clique para editar a capacidade da bagagem"
                        className="flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
                      >
                        <span className="text-muted-foreground">Capac.</span>
                        <span className="font-medium">
                          {container.maxCapacity
                            ? formatNumber(container.maxCapacity)
                            : "-"}
                        </span>
                      </button>
                    )}
                  </div>

                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {container.items.length}{" "}
                    {container.items.length === 1 ? "item" : "itens"}
                    {itemsPrice > 0 && (
                      <span className="ml-1 text-muted-foreground">
                        · {formatGoldSummary(itemsPrice)} PO
                      </span>
                    )}
                  </Badge>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsTreasureOpen(true)}
                  title="Editar moedas e tesouro do grupo"
                  className="h-8 gap-1.5 px-2.5 cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 hover:text-amber-800 dark:hover:text-amber-200 font-semibold tabular-nums text-xs"
                >
                  <Coins className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatGoldSummary(coinsGold)} PO</span>
                </Button>
              </div>

              {/* Ações de adição */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsSearchOpen(true)}
                  className="gap-1.5 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  Buscar no Compendium
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsCustomItemOpen(true)}
                  className="gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Item customizado
                </Button>
              </div>

              {/* Lista de itens */}
              <div className="flex-1 overflow-y-auto max-h-[45vh] rounded-lg border p-2">
                {container.items.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    A bagagem do grupo está vazia. Adicione itens acima,
                    transfira de uma ficha ou envie tesouros pelo gerador em{" "}
                    <span className="font-mono">/tesouro</span>.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {container.items.map((item) => (
                      <ContainerItem
                        key={item.id}
                        item={item}
                        iconSrc={resolveSheetEntryIcon(
                          { name: item.name, icon: item.image || item.icon },
                          catalogItems,
                          inferEquipSlot({
                            itemType: item.type,
                            customDamage: item.customDamage,
                            attackBonus: item.attackBonus,
                            equipSlot: item.equipSlot,
                          }),
                        )}
                        containerId={container.id}
                        onSelect={() => setSelectedItemId(item.id)}
                        onUpdateQuantity={(quantity) =>
                          updateItemQuantity(container.id, item.id, quantity)
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Carregando bagagem do grupo...
            </div>
          )}

          <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                router.push("/containers");
              }}
              className="gap-1.5 text-muted-foreground cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir em Containers
            </Button>
            <Button
              type="button"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {container && (
        <>
          <ItemSearchModal
            items={catalogItems}
            containerId={container.id}
            open={isSearchOpen}
            onOpenChange={setIsSearchOpen}
            onAddItem={addItemToContainer}
          />

          <CustomItemModal
            containerId={container.id}
            open={isCustomItemOpen}
            onOpenChange={setIsCustomItemOpen}
            onAddItem={addCustomItemToContainer}
          />

          <CoinsEditorDialog
            open={isTreasureOpen}
            onOpenChange={setIsTreasureOpen}
            treasure={normalizedTreasure}
            onChangeCoin={handleCoinChange}
            title={`Moedas — ${container.name}`}
            description="Edite as moedas armazenadas na bagagem do grupo. O peso das moedas soma automaticamente ao EV."
            idPrefix={`group-bag-treasure-${container.id}`}
          />

          <SheetEntryDetailModal
            target={detailTarget}
            catalogItems={catalogItems}
            allowEquip={false}
            showGoldField={true}
            transferSource={{ kind: "container", containerId: container.id }}
            onOpenChange={(isOpen) => {
              if (!isOpen) setSelectedItemId(null);
            }}
            onSaveItem={handleSaveContainerItem}
            onDelete={(_kind, itemId) =>
              removeItemFromContainer(container.id, itemId)
            }
          />
        </>
      )}
    </>
  );
}
