"use client";

import {
  Backpack,
  ChevronDown,
  ChevronRight,
  Coins,
  Flame,
  GripVertical,
  Minus,
  Plus,
  Search,
  Shield,
  ShoppingBasket,
  Swords,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { v4 } from "uuid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Item as ItemType } from "@/modules/itens/use-items";
import { useItems } from "@/modules/itens/use-items";
import { handleInputChange } from "../../appChanges";
import { updateEncumbraceRating } from "../../attributeLogic";
import {
  addOrStackBagItem,
  buildItemFromCatalogData,
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
  calculateTreasureTotalInGold,
  decrementItemUses,
  equipInventoryItem,
  formatGoldSummary,
  getItemUsesState,
  inferEquipSlot,
  unequipInventoryItem,
} from "../../inventory-utils";
import { resolveSheetEntryIcon } from "../../item-icon";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";
import type { CombatEquipSlot, IItem } from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";
import { TreasureModal } from "../shared/treasure-modal";
import Item from "./item";
import { ItemSearchModal } from "./item-search-modal";
import {
  type SheetDetailTarget,
  SheetEntryDetailModal,
} from "./sheet-entry-detail-modal";

type DropZoneId = CombatEquipSlot | "equipped-auto" | "bag";

function formatBth(raw: string | number | undefined): string {
  if (raw === undefined || raw === null) return "-";
  const str = String(raw).trim();
  if (!str) return "-";
  if (str.startsWith("+") || str.startsWith("-")) return str;
  const num = Number(str);
  if (!Number.isNaN(num) && num > 0) return `+${num}`;
  return str;
}

function formatAc(raw: number | undefined): string {
  if (raw === undefined || raw === null) return "-";
  if (raw > 0) return `+${raw}`;
  return String(raw);
}

function slotSectionLabel(slot: CombatEquipSlot): string {
  if (slot === "weapon") return "Armas";
  if (slot === "consumable") return "Consumíveis";
  return "Equipamentos";
}

function EquippedUsesControl({
  item,
  onUse,
}: {
  item: IItem;
  onUse: (itemId: string) => void;
}) {
  const uses = getItemUsesState(item);
  if (!uses) return null;

  const isDepleted = uses.current <= 0;
  const isLow = !isDepleted && uses.current / uses.max <= 0.25;

  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      <Badge
        variant="outline"
        title={
          isDepleted
            ? "Esgotado — abra o item para recarregar"
            : `${uses.current} de ${uses.max} usos restantes`
        }
        className={cn(
          "text-[11px] font-semibold tabular-nums px-1.5 h-6",
          isDepleted
            ? "border-destructive/50 bg-destructive/15 text-destructive"
            : isLow
              ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : "border-border bg-muted/50 text-foreground",
        )}
      >
        {uses.current}/{uses.max}
      </Badge>
      <button
        type="button"
        disabled={isDepleted}
        onClick={(event) => {
          event.stopPropagation();
          onUse(item.id);
        }}
        title={
          isDepleted
            ? "Sem usos restantes (abra o item para aumentar)"
            : `Usar 1 (${item.name || "item"})`
        }
        aria-label={`Reduzir usos de ${item.name || "item"}`}
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-background disabled:hover:text-foreground disabled:hover:border-border"
      >
        <Minus className="h-3 w-3" />
      </button>
    </div>
  );
}

function Inventory() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const inventory = useInventoryStore();
  const updateInventory = useInventoryStore((state) => state.updateInventory);
  const { items } = useItems();
  const router = useRouter();

  const [isEquippedOpen, setIsEquippedOpen] = useState(true);
  const [isTreasureOpen, setIsTreasureOpen] = useState(false);
  const [isItemSearchOpen, setIsItemSearchOpen] = useState(false);
  const [bagSearch, setBagSearch] = useState("");
  const [detailTarget, setDetailTarget] = useState<SheetDetailTarget | null>(
    null,
  );
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [activeDropZone, setActiveDropZone] = useState<DropZoneId | null>(null);

  const equippedWeapons = useMemo(
    () =>
      inventory.items.filter(
        (entry) => entry.equipped && inferEquipSlot(entry) === "weapon",
      ),
    [inventory.items],
  );

  const equippedEquipments = useMemo(
    () =>
      inventory.items.filter(
        (entry) => entry.equipped && inferEquipSlot(entry) === "equipment",
      ),
    [inventory.items],
  );

  const equippedConsumables = useMemo(
    () =>
      inventory.items.filter(
        (entry) => entry.equipped && inferEquipSlot(entry) === "consumable",
      ),
    [inventory.items],
  );

  const bagItems = useMemo(
    () => inventory.items.filter((entry) => !entry.equipped),
    [inventory.items],
  );

  const filteredBagItems = useMemo(() => {
    const term = bagSearch.trim().toLowerCase();
    if (!term) return bagItems;
    return bagItems.filter(
      (entry) =>
        (entry.name || "").toLowerCase().includes(term) ||
        (entry.description || "").toLowerCase().includes(term),
    );
  }, [bagItems, bagSearch]);

  const draggedItem = useMemo(
    () =>
      draggedItemId
        ? (inventory.items.find((entry) => entry.id === draggedItemId) ?? null)
        : null,
    [draggedItemId, inventory.items],
  );

  const totalGold = useMemo(
    () => calculateTreasureTotalInGold(character.treasure),
    [character.treasure],
  );

  // Manter total, rating e enc3x sincronizados sempre que itens, equipados ou moedas mudarem
  // biome-ignore lint/correctness/useExhaustiveDependencies: Evitar loop infinito - não incluir character.encumbrance inteiro
  useEffect(() => {
    if (!character.id) return;

    const total = calculateInventoryEncumbranceTotal(
      inventory,
      character.treasure,
    );
    const breakdown = calculateEncumbranceBreakdown(character, inventory.items);

    if (
      character.encumbrance.total !== total ||
      character.encumbrance.rating !== breakdown.rating ||
      character.encumbrance.enc3x !== breakdown.enc3x
    ) {
      updateCharacter({
        encumbrance: {
          ...character.encumbrance,
          total,
          rating: breakdown.rating,
          enc3x: breakdown.enc3x,
        },
      });
    }
  }, [
    inventory.items,
    inventory.equipments,
    inventory.weapons,
    character.treasure.platinum,
    character.treasure.gold,
    character.treasure.silver,
    character.treasure.copper,
    character.attr.str.value,
    character.attr.str.type,
    character.attr.con.type,
    character.stats.capacity,
    character.id,
    updateCharacter,
  ]);

  function handleSelectItem(item: ItemType) {
    handleInputChange();
    const created = buildItemFromCatalogData({
      name: item.name,
      type: item.type,
      effect: item.effect,
      obs: item.obs,
      ev: item.ev ?? 0,
      gold: item.gold,
      image: item.image,
      icon: item.icon,
      quantity: 1,
      classification: item.classification,
    });
    const current = useInventoryStore.getState().items;
    updateInventory({
      ...inventory,
      items: addOrStackBagItem(current, created),
    });
    updateEncumbraceRating();
    saveCharacter();
  }

  function openNewItemModal(initialName = "") {
    setDetailTarget({
      kind: "item",
      isNew: true,
      entry: {
        id: v4(),
        name: initialName.trim(),
        qtd: 1,
        description: "",
        ev: 0,
        icon: "",
        equipped: false,
        equipSlot: "equipment",
      },
    });
  }

  function handleSaveItem(updated: IItem, isNew?: boolean) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    if (isNew) {
      updateInventory({
        items: updated.equipped
          ? [...current, { ...updated, qtd: 1 }]
          : addOrStackBagItem(current, updated),
      });
    } else {
      const prev = current.find((entry) => entry.id === updated.id);
      if (prev && !prev.equipped && updated.equipped) {
        const res = equipInventoryItem(current, updated.id, {
          targetSlot: inferEquipSlot(updated),
          overrides: updated,
        });
        updateInventory({ items: res.items });
      } else if (prev?.equipped && !updated.equipped) {
        const res = unequipInventoryItem(current, updated.id, updated);
        updateInventory({ items: res.items });
      } else {
        updateInventory({
          items: current.map((entry) =>
            entry.id === updated.id ? updated : entry,
          ),
        });
      }
    }
    updateEncumbraceRating();
    saveCharacter();
  }

  function handleToggleEquip(updated: IItem) {
    handleInputChange();
    const current = useInventoryStore.getState().items;

    if (updated.equipped) {
      const targetSlot = inferEquipSlot(updated);
      const res = equipInventoryItem(current, updated.id, {
        targetSlot,
        overrides: updated,
      });
      updateInventory({ items: res.items });
      updateEncumbraceRating();
      saveCharacter();
      setDetailTarget(null);
      toast.success(
        `"${updated.name || "Item"}" equipado em ${slotSectionLabel(targetSlot)}.`,
      );
      return;
    }

    const res = unequipInventoryItem(current, updated.id, updated);
    updateInventory({ items: res.items });
    updateEncumbraceRating();
    saveCharacter();
    setDetailTarget(null);
    toast.success(
      res.stacked
        ? `"${updated.name || "Item"}" desequipado e empilhado em Itens.`
        : `"${updated.name || "Item"}" movido para Itens.`,
    );
  }

  function equipByDrag(itemId: string, targetSlot?: CombatEquipSlot) {
    const current = useInventoryStore.getState().items;
    const source = current.find((entry) => entry.id === itemId);
    if (!source) return;

    const resolvedSlot = targetSlot ?? inferEquipSlot(source);
    if (source.equipped && inferEquipSlot(source) === resolvedSlot) {
      return;
    }

    handleInputChange();
    const res = equipInventoryItem(current, itemId, {
      targetSlot: resolvedSlot,
    });
    updateInventory({ items: res.items });
    updateEncumbraceRating();
    saveCharacter();
    setIsEquippedOpen(true);

    toast.success(
      source.equipped
        ? `"${source.name || "Item"}" movido para ${slotSectionLabel(resolvedSlot)}.`
        : `"${source.name || "Item"}" equipado em ${slotSectionLabel(resolvedSlot)}.`,
    );
  }

  function unequipByDrag(itemId: string) {
    const current = useInventoryStore.getState().items;
    const source = current.find((entry) => entry.id === itemId);
    if (!source || !source.equipped) return;

    handleInputChange();
    const res = unequipInventoryItem(current, itemId);
    updateInventory({ items: res.items });
    updateEncumbraceRating();
    saveCharacter();

    toast.success(
      res.stacked
        ? `"${source.name || "Item"}" desequipado e empilhado em Itens.`
        : `"${source.name || "Item"}" movido para Itens.`,
    );
  }

  function handleConsumeUse(itemId: string) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    const nextItems = current.map((entry) =>
      entry.id === itemId ? decrementItemUses(entry) : entry,
    );
    updateInventory({ items: nextItems });
    saveCharacter();
  }

  function deleteItem(id: string) {
    handleInputChange();
    const nextItems = useInventoryStore
      .getState()
      .items.filter((item) => item.id !== id);
    updateInventory({
      items: nextItems,
    });
    updateEncumbraceRating();
    saveCharacter();
  }

  function reorderById<T extends { id: string }>(
    list: T[],
    sourceId: string,
    targetId: string,
  ) {
    const sourceIndex = list.findIndex((item) => item.id === sourceId);
    const targetIndex = list.findIndex((item) => item.id === targetId);

    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
      return list;
    }

    const nextList = [...list];
    const [movedItem] = nextList.splice(sourceIndex, 1);
    nextList.splice(targetIndex, 0, movedItem);
    return nextList;
  }

  function handleItemDragStart(id: string) {
    setDraggedItemId(id);
  }

  function handleDropOnBagItem(targetId: string) {
    if (!draggedItemId) return;
    const current = useInventoryStore.getState().items;
    const source = current.find((entry) => entry.id === draggedItemId);
    if (!source) {
      handleItemDragEnd();
      return;
    }

    if (source.equipped) {
      unequipByDrag(draggedItemId);
      handleItemDragEnd();
      return;
    }

    if (draggedItemId !== targetId && bagSearch.trim().length === 0) {
      const nextItems = reorderById(current, draggedItemId, targetId);
      if (nextItems !== current) {
        handleInputChange();
        updateInventory({ ...inventory, items: nextItems });
        saveCharacter();
      }
    }
    handleItemDragEnd();
  }

  function handleDropOnEquippedItem(
    targetId: string,
    sectionSlot: CombatEquipSlot,
  ) {
    if (!draggedItemId) return;
    const current = useInventoryStore.getState().items;
    const source = current.find((entry) => entry.id === draggedItemId);
    if (!source) {
      handleItemDragEnd();
      return;
    }

    if (!source.equipped || inferEquipSlot(source) !== sectionSlot) {
      equipByDrag(draggedItemId, sectionSlot);
      handleItemDragEnd();
      return;
    }

    if (draggedItemId !== targetId) {
      const nextItems = reorderById(current, draggedItemId, targetId);
      if (nextItems !== current) {
        handleInputChange();
        updateInventory({ ...inventory, items: nextItems });
        saveCharacter();
      }
    }
    handleItemDragEnd();
  }

  function handleDropOnZone(zone: DropZoneId) {
    if (!draggedItemId) return;
    if (zone === "bag") {
      unequipByDrag(draggedItemId);
    } else if (zone === "equipped-auto") {
      equipByDrag(draggedItemId);
    } else {
      equipByDrag(draggedItemId, zone);
    }
    handleItemDragEnd();
  }

  function handleItemDragEnd() {
    setDraggedItemId(null);
    setActiveDropZone(null);
  }

  const equippedCount =
    equippedWeapons.length +
    equippedEquipments.length +
    equippedConsumables.length;

  const isDraggingBagItem = Boolean(draggedItem && !draggedItem.equipped);
  const isDraggingEquippedItem = Boolean(draggedItem?.equipped);

  return (
    <div
      id="Inventory"
      className="flex flex-col gap-3 h-full pb-2 lg:overflow-y-auto px-0.5 text-left"
    >
      {/* Zona 1: Equipados (Armas + Equipamentos + Consumíveis) */}
      <section className="rounded-xl border border-amber-500/20 bg-muted/25 overflow-hidden shrink-0">
        <button
          type="button"
          onClick={() => setIsEquippedOpen((prev) => !prev)}
          onDragOver={(event) => {
            if (!isDraggingBagItem) return;
            event.preventDefault();
            setActiveDropZone("equipped-auto");
          }}
          onDragLeave={() => {
            if (activeDropZone === "equipped-auto") setActiveDropZone(null);
          }}
          onDrop={(event) => {
            event.preventDefault();
            handleDropOnZone("equipped-auto");
          }}
          className={cn(
            "w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent/40 transition-colors cursor-pointer",
            activeDropZone === "equipped-auto" &&
              "bg-primary/15 ring-2 ring-inset ring-primary/60",
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isEquippedOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            <span className="text-sm font-bold tracking-tight">Equipados</span>
            <Badge
              variant="secondary"
              className="text-[11px] h-5 px-1.5 tabular-nums"
            >
              {equippedCount}
            </Badge>
            {isDraggingBagItem && (
              <span className="text-[11px] text-primary font-medium hidden sm:inline">
                Solte aqui para equipar
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground shrink-0">
            <span className="inline-flex items-center gap-1" title="Armas">
              <Swords className="h-3 w-3 text-primary" />
              {equippedWeapons.length}
            </span>
            <span
              className="inline-flex items-center gap-1"
              title="Equipamentos"
            >
              <Shield className="h-3 w-3 text-primary" />
              {equippedEquipments.length}
            </span>
            <span
              className="inline-flex items-center gap-1"
              title="Consumíveis"
            >
              <Flame className="h-3 w-3 text-primary" />
              {equippedConsumables.length}
            </span>
          </div>
        </button>

        {isEquippedOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5 pt-2 border-t border-border/60">
            {/* Subseção Armas: >=768 container em 2 cols (1 col interna), >=1200 2 cols internas, >=1600 3 cols internas */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: Zona de drop para equipar armas */}
            <div
              onDragOver={(event) => {
                if (!draggedItemId) return;
                event.preventDefault();
                setActiveDropZone("weapon");
              }}
              onDragLeave={() => {
                if (activeDropZone === "weapon") setActiveDropZone(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDropOnZone("weapon");
              }}
              className={cn(
                "rounded-lg border bg-card/80 p-2 flex flex-col gap-1.5 transition-colors",
                activeDropZone === "weapon" &&
                  "border-primary bg-primary/5 ring-2 ring-primary/40",
                isDraggingBagItem &&
                  activeDropZone !== "weapon" &&
                  "border-dashed border-amber-500/40",
              )}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <Swords className="h-3.5 w-3.5 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground/90">
                    Armas
                  </h3>
                </div>
                {equippedWeapons.length > 0 && (
                  <div className="flex min-[1200px]:hidden items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground pr-1">
                    <span className="min-w-9 text-center">BA</span>
                    <span className="min-w-11 text-center">Dano</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 min-[1200px]:grid-cols-2 min-[1600px]:grid-cols-3 gap-1.5 p-1 -m-1">
                {equippedWeapons.length === 0 ? (
                  <p className="col-span-full text-[11px] text-muted-foreground text-center py-4 px-2">
                    Nenhuma arma equipada. Arraste uma arma de{" "}
                    <strong>Itens</strong> para cá ou abra e clique em{" "}
                    <strong>Equipar</strong>.
                  </p>
                ) : (
                  equippedWeapons.map((entry) => {
                    const iconSrc = resolveSheetEntryIcon(
                      entry,
                      items,
                      "weapon",
                    );
                    const baStr =
                      entry.attackBonus !== undefined &&
                      entry.attackBonus !== null
                        ? String(entry.attackBonus)
                        : "";
                    const dmgStr = entry.customDamage?.trim() ?? "";

                    return (
                      // biome-ignore lint/a11y/noStaticElementInteractions: Item equipado arrastável
                      <div
                        key={entry.id}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", entry.id);
                          handleItemDragStart(entry.id);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          handleDropOnEquippedItem(entry.id, "weapon");
                        }}
                        onDragEnd={handleItemDragEnd}
                        className="flex items-center gap-1 min-w-0"
                      >
                        <div
                          aria-hidden="true"
                          className="w-4 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground"
                        >
                          <GripVertical size={13} />
                        </div>

                        <div className="flex-1 min-w-0 flex items-center gap-1.5 rounded-md border bg-background/70 hover:bg-accent/50 px-2 py-1 text-left transition">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailTarget({ kind: "item", entry })
                            }
                            title={
                              entry.name ||
                              "Clique para ver detalhes ou arraste para Itens para desequipar"
                            }
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <ItemQualityThumbnail
                              src={iconSrc}
                              alt={entry.name || "Arma"}
                              classification={entry.classification}
                            />
                            <div className="flex-1 min-w-0 flex items-center gap-1">
                              <span className="truncate text-xs sm:text-sm font-medium">
                                {entry.name || "Sem nome"}
                              </span>
                              <ItemQualityBadge
                                classification={entry.classification}
                              />
                            </div>
                          </button>

                          <EquippedUsesControl
                            item={entry}
                            onUse={handleConsumeUse}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setRollDice(
                                buildD20Formula(baStr),
                                `${entry.name || "Arma"} (Ataque)`,
                              )
                            }
                            title={`Rolar ataque (${buildD20Formula(baStr)})`}
                            className="cursor-pointer shrink-0"
                          >
                            <Badge
                              variant="outline"
                              className="text-xs tabular-nums min-w-9 justify-center hover:bg-primary hover:text-primary-foreground transition"
                            >
                              {formatBth(entry.attackBonus)}
                            </Badge>
                          </button>

                          <button
                            type="button"
                            disabled={!dmgStr}
                            onClick={() => {
                              if (dmgStr) {
                                setRollDice(
                                  dmgStr,
                                  `${entry.name || "Arma"} (Dano)`,
                                );
                              }
                            }}
                            title={
                              dmgStr
                                ? `Rolar dano (${dmgStr})`
                                : "Sem fórmula de dano"
                            }
                            className="cursor-pointer shrink-0 disabled:cursor-default"
                          >
                            <Badge
                              variant="secondary"
                              className="text-xs font-semibold tabular-nums whitespace-nowrap min-w-11 justify-center hover:bg-primary hover:text-primary-foreground transition"
                            >
                              {dmgStr || "-"}
                            </Badge>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Subseção Equipamentos: >=768 container em 2 cols (1 col interna), >=1200 2 cols internas, >=1600 3 cols internas */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: Zona de drop para equipar equipamentos */}
            <div
              onDragOver={(event) => {
                if (!draggedItemId) return;
                event.preventDefault();
                setActiveDropZone("equipment");
              }}
              onDragLeave={() => {
                if (activeDropZone === "equipment") setActiveDropZone(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDropOnZone("equipment");
              }}
              className={cn(
                "rounded-lg border bg-card/80 p-2 flex flex-col gap-1.5 transition-colors",
                activeDropZone === "equipment" &&
                  "border-primary bg-primary/5 ring-2 ring-primary/40",
                isDraggingBagItem &&
                  activeDropZone !== "equipment" &&
                  "border-dashed border-amber-500/40",
              )}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground/90">
                    Equipamentos
                  </h3>
                </div>
                {equippedEquipments.length > 0 && (
                  <span className="min-[1200px]:hidden text-[10px] uppercase tracking-wider text-muted-foreground pr-1">
                    CA / Cap.
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 min-[1200px]:grid-cols-2 min-[1600px]:grid-cols-3 gap-1.5 p-1 -m-1">
                {equippedEquipments.length === 0 ? (
                  <p className="col-span-full text-[11px] text-muted-foreground text-center py-4 px-2">
                    Nenhum equipamento equipado. Arraste um item de{" "}
                    <strong>Itens</strong> para cá ou abra e clique em{" "}
                    <strong>Equipar</strong>.
                  </p>
                ) : (
                  equippedEquipments.map((entry) => {
                    const iconSrc = resolveSheetEntryIcon(
                      entry,
                      items,
                      "equipment",
                    );
                    const hasCapacity =
                      entry.capacity !== undefined &&
                      entry.capacity !== null &&
                      Number(entry.capacity) !== 0;

                    return (
                      // biome-ignore lint/a11y/noStaticElementInteractions: Equipamento arrastável
                      <div
                        key={entry.id}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", entry.id);
                          handleItemDragStart(entry.id);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          handleDropOnEquippedItem(entry.id, "equipment");
                        }}
                        onDragEnd={handleItemDragEnd}
                        className="flex items-center gap-1 min-w-0"
                      >
                        <div
                          aria-hidden="true"
                          className="w-4 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground"
                        >
                          <GripVertical size={13} />
                        </div>

                        <div className="flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/70 hover:bg-accent/50 px-2 py-1 text-left transition">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailTarget({ kind: "item", entry })
                            }
                            title={
                              entry.name ||
                              "Clique para ver detalhes ou arraste para Itens para desequipar"
                            }
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <ItemQualityThumbnail
                              src={iconSrc}
                              alt={entry.name || "Equipamento"}
                              classification={entry.classification}
                            />
                            <div className="flex-1 min-w-0 flex items-center gap-1">
                              <span className="truncate text-xs sm:text-sm font-medium">
                                {entry.name || "Sem nome"}
                              </span>
                              <ItemQualityBadge
                                classification={entry.classification}
                              />
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <EquippedUsesControl
                              item={entry}
                              onUse={handleConsumeUse}
                            />
                            {hasCapacity && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 tabular-nums border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              >
                                {Number(entry.capacity) > 0
                                  ? `+${entry.capacity}`
                                  : entry.capacity}{" "}
                                EV
                              </Badge>
                            )}
                            {entry.customArmorClass !== undefined &&
                              entry.customArmorClass !== null && (
                                <Badge
                                  variant="secondary"
                                  className="text-xs font-semibold tabular-nums"
                                >
                                  CA {formatAc(entry.customArmorClass)}
                                </Badge>
                              )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Subseção Consumíveis (largura total abaixo de Armas e Equipamentos: >=768 2 cols, >=1200 3 cols, >=1600 4 cols) */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: Zona de drop para equipar consumíveis */}
            <div
              onDragOver={(event) => {
                if (!draggedItemId) return;
                event.preventDefault();
                setActiveDropZone("consumable");
              }}
              onDragLeave={() => {
                if (activeDropZone === "consumable") setActiveDropZone(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDropOnZone("consumable");
              }}
              className={cn(
                "md:col-span-2 rounded-lg border bg-card/80 p-2 flex flex-col gap-1.5 transition-colors",
                activeDropZone === "consumable" &&
                  "border-primary bg-primary/5 ring-2 ring-primary/40",
                isDraggingBagItem &&
                  activeDropZone !== "consumable" &&
                  "border-dashed border-amber-500/40",
              )}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground/90">
                    Consumíveis
                  </h3>
                </div>
                {equippedConsumables.length > 0 && (
                  <span className="md:hidden text-[10px] uppercase tracking-wider text-muted-foreground pr-1">
                    Usos
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 min-[1200px]:grid-cols-3 min-[1600px]:grid-cols-4 gap-1.5 p-1 -m-1">
                {equippedConsumables.length === 0 ? (
                  <p className="col-span-full text-[11px] text-muted-foreground text-center py-3 px-2">
                    Nenhum consumível equipado (munições, cargas, tochas).
                    Arraste um consumível de <strong>Itens</strong> para cá ou
                    abra e clique em <strong>Equipar</strong>.
                  </p>
                ) : (
                  equippedConsumables.map((entry) => {
                    const iconSrc = resolveSheetEntryIcon(
                      entry,
                      items,
                      "consumable",
                    );
                    const uses = getItemUsesState(entry);
                    const isDepleted = uses ? uses.current <= 0 : false;

                    return (
                      // biome-ignore lint/a11y/noStaticElementInteractions: Consumível arrastável
                      <div
                        key={entry.id}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", entry.id);
                          handleItemDragStart(entry.id);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          handleDropOnEquippedItem(entry.id, "consumable");
                        }}
                        onDragEnd={handleItemDragEnd}
                        className="flex items-center gap-1 min-w-0"
                      >
                        <div
                          aria-hidden="true"
                          className="w-4 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground"
                        >
                          <GripVertical size={13} />
                        </div>

                        <div
                          className={cn(
                            "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/70 hover:bg-accent/50 px-2 py-1 text-left transition",
                            isDepleted && "opacity-75",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setDetailTarget({ kind: "item", entry })
                            }
                            title={
                              entry.name ||
                              "Clique para ver detalhes ou arraste para Itens para desequipar"
                            }
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <ItemQualityThumbnail
                              src={iconSrc}
                              alt={entry.name || "Consumível"}
                              classification={entry.classification}
                            />
                            <div className="flex-1 min-w-0 flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "truncate text-xs sm:text-sm font-medium",
                                  isDepleted &&
                                    "line-through text-muted-foreground",
                                )}
                              >
                                {entry.name || "Sem nome"}
                              </span>
                              <ItemQualityBadge
                                classification={entry.classification}
                              />
                            </div>
                          </button>

                          <EquippedUsesControl
                            item={entry}
                            onUse={handleConsumeUse}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Zona 2: Itens (apenas itens na mochila — itens equipados saem daqui sem duplicar) */}
      <section
        aria-label="Itens da mochila"
        onDragOver={(event) => {
          if (!isDraggingEquippedItem) return;
          event.preventDefault();
          setActiveDropZone("bag");
        }}
        onDragLeave={() => {
          if (activeDropZone === "bag") setActiveDropZone(null);
        }}
        onDrop={(event) => {
          event.preventDefault();
          handleDropOnZone("bag");
        }}
        className={cn(
          "flex flex-col gap-2 flex-1 min-h-0 rounded-xl transition-colors",
          activeDropZone === "bag" &&
            "bg-primary/5 ring-2 ring-primary/40 p-2 -m-2",
          isDraggingEquippedItem &&
            activeDropZone !== "bag" &&
            "border border-dashed border-amber-500/40 p-2 -m-2",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-border/70">
          <div className="flex items-center gap-2">
            <Backpack className="h-4 w-4 text-primary" />
            <h2 className="font-bold text-base sm:text-lg tracking-tight">
              Itens
            </h2>
            <Badge
              variant="secondary"
              className="text-[11px] h-5 px-1.5 tabular-nums"
            >
              {bagItems.length}
            </Badge>
            {isDraggingEquippedItem && (
              <span className="text-[11px] text-primary font-medium hidden sm:inline">
                Solte aqui para desequipar
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTreasureOpen(true)}
              title="Editar moedas e tesouro do personagem"
              className="h-8 gap-1.5 px-2.5 cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 hover:text-amber-800 dark:hover:text-amber-200 font-semibold tabular-nums text-xs"
            >
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span>{formatGoldSummary(totalGold)} PO</span>
            </Button>

            {character.id && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() =>
                  router.push(`/itens?characterId=${character.id}`)
                }
                title="Comprar na loja para este personagem"
                aria-label="Comprar na loja para este personagem"
                className="cursor-pointer"
              >
                <ShoppingBasket className="h-4 w-4" />
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={() => setIsItemSearchOpen(true)}
              title="Buscar item no catálogo ou criar item personalizado"
              className="h-8 gap-1 px-2.5 cursor-pointer text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Adicionar</span>
            </Button>
          </div>
        </div>

        {/* Busca rápida na mochila */}
        {bagItems.length > 0 && (
          <div className="relative max-w-md">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={bagSearch}
              onChange={(event) => setBagSearch(event.target.value)}
              placeholder="Filtrar itens na mochila..."
              className="h-8 pl-8 pr-7 text-xs bg-background/80"
            />
            {bagSearch && (
              <button
                type="button"
                onClick={() => setBagSearch("")}
                aria-label="Limpar filtro"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Lista de itens em grid responsivo (>=768 2 cols, >=1200 3 cols, >=1600 4 cols) */}
        <div className="flex-1 min-h-40 lg:overflow-y-auto p-1 -m-1">
          {bagItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-8 px-4 text-center">
              <Backpack className="h-6 w-6 text-muted-foreground/60" />
              <p className="text-xs text-muted-foreground max-w-xs">
                {equippedCount > 0
                  ? "Todos os seus itens estão equipados. Arraste um item equipado para cá para guardá-lo na mochila ou clique em Adicionar."
                  : "Nenhum item no inventário. Use Adicionar para buscar no catálogo ou criar um item personalizado."}
              </p>
            </div>
          ) : filteredBagItems.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              Nenhum item encontrado para o filtro atual.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 min-[1200px]:grid-cols-3 min-[1600px]:grid-cols-4 gap-1.5">
              {filteredBagItems.map((data) => (
                <Item
                  key={data.id}
                  data={data}
                  iconSrc={resolveSheetEntryIcon(
                    data,
                    items,
                    inferEquipSlot(data),
                  )}
                  onSelect={(entry) => setDetailTarget({ kind: "item", entry })}
                  onDragStart={handleItemDragStart}
                  onDrop={handleDropOnBagItem}
                  onDragEnd={handleItemDragEnd}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <TreasureModal open={isTreasureOpen} onOpenChange={setIsTreasureOpen} />

      <ItemSearchModal
        open={isItemSearchOpen}
        onOpenChange={setIsItemSearchOpen}
        onSelectItem={handleSelectItem}
        onCreateCustomItem={(initialName) => {
          setIsItemSearchOpen(false);
          openNewItemModal(initialName);
        }}
        items={items}
        title="Buscar Item"
      />

      <SheetEntryDetailModal
        target={detailTarget}
        catalogItems={items}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        onSaveItem={handleSaveItem}
        onToggleEquip={handleToggleEquip}
        onDelete={(_kind, entryId) => deleteItem(entryId)}
        transferSource={
          character.id ? { kind: "sheet", sheetId: character.id } : undefined
        }
      />
    </div>
  );
}

export default Inventory;
