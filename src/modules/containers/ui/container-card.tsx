"use client";

import {
  ChevronDown,
  ChevronRight,
  Coins,
  GripVertical,
  MoreVertical,
  Plus,
  Scale,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { Item } from "@/modules/itens/use-items";
import {
  type Container,
  type ContainerItem as ContainerItemType,
  type ContainerTreasure,
  calculateContainerCoinsEv,
  calculateContainerCoinsTotalGold,
  calculateContainerItemsWeight,
  normalizeContainerTreasure,
} from "../use-containers";
import { ContainerItem } from "./container-item";
import { CustomItemModal } from "./custom-item-modal";
import { ItemSearchModal } from "./item-search-modal";

interface ContainerCardProps {
  container: Container;
  items: Item[];
  totalWeight: number;
  totalPrice: number;
  onDelete: () => void;
  onRename: (name: string) => void;
  onToggle: () => void;
  onUpdateMaxCapacity: (maxCapacity: number) => void;
  onUpdateTreasure: (treasure: ContainerTreasure) => void;
  onRemoveItem: (itemId: string) => void;
  onUpdateItem: (itemId: string, updated: ContainerItemType) => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onMoveItem: (
    fromContainerId: string,
    toContainerId: string,
    itemId: string,
  ) => void;
  onAddItem: (containerId: string, item: Item) => void;
  onAddCustomItem: (containerId: string, item: Item, quantity: number) => void;
  onDragStart: () => void;
}

export function ContainerCard({
  container,
  items,
  totalWeight,
  totalPrice,
  onDelete,
  onRename,
  onToggle,
  onUpdateMaxCapacity,
  onUpdateTreasure,
  onRemoveItem,
  onUpdateItem,
  onUpdateQuantity,
  onMoveItem,
  onAddItem,
  onAddCustomItem,
  onDragStart,
}: ContainerCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(container.name);
  const [isEditingCapacity, setIsEditingCapacity] = useState(false);
  const [editCapacity, setEditCapacity] = useState(
    container.maxCapacity?.toString() || "",
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCustomItemOpen, setIsCustomItemOpen] = useState(false);
  const [isTreasureOpen, setIsTreasureOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const normalizedTreasure = normalizeContainerTreasure(container.treasure);
  const coinsGold = calculateContainerCoinsTotalGold(normalizedTreasure);
  const coinsEv = calculateContainerCoinsEv(normalizedTreasure);
  const itemsEv = calculateContainerItemsWeight(container);

  const selectedContainerItem = selectedItemId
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
    if (!selectedContainerItem) return;
    onUpdateItem(selectedContainerItem.id, {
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
    onUpdateTreasure({
      ...normalizedTreasure,
      [coinKey]: nextValue,
    });
  };

  const handleRename = () => {
    if (editName.trim()) {
      onRename(editName.trim());
      setIsEditing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add("ring-2", "ring-primary");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("ring-2", "ring-primary");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("ring-2", "ring-primary");

    const data = e.dataTransfer.getData("application/json");
    if (data) {
      const { fromContainerId, itemId } = JSON.parse(data);
      if (fromContainerId !== container.id) {
        onMoveItem(fromContainerId, container.id, itemId);
      }
    }
  };

  const isOverCapacity =
    Boolean(container.maxCapacity) &&
    totalWeight > (container.maxCapacity ?? 0);

  return (
    <div className="bg-card border rounded-lg overflow-hidden flex flex-col">
      {/* Header */}
      <div
        className={`p-4 bg-accent/50 ${container.isExpanded ? "border-b" : ""}`}
      >
        <div className="flex items-center gap-2 mb-3">
          {/* biome-ignore lint: drag handle */}
          <div
            draggable
            onDragStart={(e) => {
              onDragStart();
              e.stopPropagation();
            }}
            className="cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-5 h-5 text-muted-foreground" />
          </div>

          {isEditing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleRename()}
              onBlur={handleRename}
              className="h-8 flex-1"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditName(container.name);
                setIsEditing(true);
              }}
              className="font-semibold flex-1 text-left hover:text-primary transition-colors truncate"
            >
              {container.name}
            </button>
          )}

          {container.groupId && (
            <Badge
              variant="outline"
              className="gap-1 text-[10px] px-1.5 py-0 h-5 shrink-0 border-primary/40 bg-primary/10 text-primary"
              title="Bagagem vinculada a um grupo de fichas"
            >
              <Users className="h-2.5 w-2.5" />
              Grupo
            </Badge>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={onToggle}
            className="cursor-pointer"
          >
            {container.isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="cursor-pointer">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setIsSearchOpen(true)}>
                <Search className="w-4 h-4" />
                Buscar itens
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsCustomItemOpen(true)}>
                <Plus className="w-4 h-4" />
                Criar item customizado
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsTreasureOpen(true)}>
                <Coins className="w-4 h-4" />
                Editar moedas
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} variant="destructive">
                <Trash2 className="w-4 h-4" />
                Deletar container
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Totais e Moedas */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={`flex items-center gap-1 tabular-nums ${isOverCapacity ? "text-destructive font-semibold" : ""}`}
                >
                  <Scale className="w-4 h-4 text-muted-foreground" />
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

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1">
                  {isEditingCapacity ? (
                    <Input
                      type="number"
                      value={editCapacity}
                      onChange={(e) => setEditCapacity(e.target.value)}
                      onBlur={() => {
                        const value = Number.parseFloat(editCapacity);
                        if (!Number.isNaN(value) && value >= 0) {
                          onUpdateMaxCapacity(value);
                        }
                        setIsEditingCapacity(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const value = Number.parseFloat(editCapacity);
                          if (!Number.isNaN(value) && value >= 0) {
                            onUpdateMaxCapacity(value);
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
              </TooltipTrigger>
              <TooltipContent>
                <p>Capacidade máxima (EV)</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="text-muted-foreground text-xs tabular-nums">
                  {container.items.length}{" "}
                  {container.items.length === 1 ? "item" : "itens"}
                  {totalPrice > 0 && (
                    <span className="ml-1 opacity-80">
                      ({formatGoldSummary(totalPrice)} PO)
                    </span>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Valor estimado dos itens: {formatGoldSummary(totalPrice)} PO
                </p>
              </TooltipContent>
            </Tooltip>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsTreasureOpen(true)}
            title="Editar moedas e tesouro do container"
            className="h-7 gap-1.5 px-2.5 cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 hover:text-amber-800 dark:hover:text-amber-200 font-semibold tabular-nums text-xs"
          >
            <Coins className="h-3.5 w-3.5 shrink-0" />
            <span>{formatGoldSummary(coinsGold)} PO</span>
          </Button>
        </div>
      </div>

      {/* Items List */}
      {container.isExpanded && (
        <section
          className="flex-1 overflow-y-auto max-h-96 p-2"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Container items area"
        >
          {container.items.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Container vazio. Busque e adicione itens acima.
            </div>
          ) : (
            <div className="space-y-1">
              {container.items.map((item) => (
                <ContainerItem
                  key={item.id}
                  item={item}
                  iconSrc={resolveSheetEntryIcon(
                    { name: item.name, icon: item.image || item.icon },
                    items,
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
                    onUpdateQuantity(item.id, quantity)
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}

      <ItemSearchModal
        items={items}
        containerId={container.id}
        open={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        onAddItem={onAddItem}
      />

      <CustomItemModal
        containerId={container.id}
        open={isCustomItemOpen}
        onOpenChange={setIsCustomItemOpen}
        onAddItem={onAddCustomItem}
      />

      <CoinsEditorDialog
        open={isTreasureOpen}
        onOpenChange={setIsTreasureOpen}
        treasure={normalizedTreasure}
        onChangeCoin={handleCoinChange}
        title={`Moedas — ${container.name}`}
        description="Edite as moedas armazenadas neste container. O peso das moedas soma automaticamente ao EV do container."
        idPrefix={`container-treasure-${container.id}`}
      />

      <SheetEntryDetailModal
        target={detailTarget}
        catalogItems={items}
        allowEquip={false}
        showGoldField={true}
        transferSource={{ kind: "container", containerId: container.id }}
        onOpenChange={(open) => {
          if (!open) setSelectedItemId(null);
        }}
        onSaveItem={handleSaveContainerItem}
        onDelete={(_kind, itemId) => onRemoveItem(itemId)}
      />
    </div>
  );
}
