"use client";

import {
  type ContainerItem,
  loadContainersFromStorage,
  saveContainersToStorage,
} from "@/modules/containers/use-containers";
import {
  buildItemFromCatalogData,
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
  inferEquipSlot,
  normalizeInventoryForSheet,
} from "./inventory-utils";
import {
  loadCharacterData,
  saveCharacterToStorage,
  useCharacterStore,
} from "./stores/character";
import { useInventoryStore } from "./stores/inventory";
import type { IItem } from "./types";

function buildTransferId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function itemsMatchForStacking(a: IItem, b: IItem): boolean {
  return (
    !a.equipped &&
    !b.equipped &&
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    Number(a.ev || 0) === Number(b.ev || 0) &&
    (a.description || "").trim() === (b.description || "").trim() &&
    (a.attackBonus ?? null) === (b.attackBonus ?? null) &&
    (a.customDamage || "") === (b.customDamage || "") &&
    (a.customArmorClass ?? null) === (b.customArmorClass ?? null) &&
    (a.classification ?? null) === (b.classification ?? null) &&
    (a.capacity ?? null) === (b.capacity ?? null) &&
    (a.usesCurrent ?? null) === (b.usesCurrent ?? null) &&
    (a.usesMax ?? null) === (b.usesMax ?? null) &&
    (a.icon || "") === (b.icon || "")
  );
}

function containerItemsMatchForStacking(
  a: ContainerItem,
  b: ContainerItem,
): boolean {
  return (
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    Number(a.ev || 0) === Number(b.ev || 0) &&
    Number(a.gold || 0) === Number(b.gold || 0) &&
    (a.effect || "").trim() === (b.effect || "").trim() &&
    (a.attackBonus ?? null) === (b.attackBonus ?? null) &&
    (a.customDamage || "") === (b.customDamage || "") &&
    (a.customArmorClass ?? null) === (b.customArmorClass ?? null) &&
    (a.classification ?? null) === (b.classification ?? null) &&
    (a.capacity ?? null) === (b.capacity ?? null) &&
    (a.usesCurrent ?? null) === (b.usesCurrent ?? null) &&
    (a.usesMax ?? null) === (b.usesMax ?? null)
  );
}

export function convertSheetItemToContainerItem(
  item: IItem,
  quantity: number,
): ContainerItem {
  const equipSlot = inferEquipSlot(item);
  return {
    id: buildTransferId(),
    name: item.name,
    type:
      item.itemType ||
      (equipSlot === "weapon"
        ? "arma"
        : equipSlot === "consumable"
          ? "municao"
          : "equipamento"),
    gold: Number(item.gold ?? 0),
    ev: item.ev ?? 0,
    obs: "",
    effect: item.description || "",
    proficience: [],
    icon: item.icon || "",
    tags: "",
    image: item.icon || "",
    quantity: Math.max(1, quantity),
    attackBonus: item.attackBonus,
    customDamage: item.customDamage,
    customArmorClass: item.customArmorClass,
    classification: item.classification,
    capacity: item.capacity,
    usesCurrent: item.usesCurrent,
    usesMax: item.usesMax,
    equipSlot,
  };
}

export function convertContainerItemToSheetItem(
  item: ContainerItem,
  quantity: number,
): IItem {
  return buildItemFromCatalogData({
    name: item.name,
    type: item.type,
    effect: item.effect,
    obs: item.obs,
    ev: item.ev ?? 0,
    gold: item.gold,
    image: item.image,
    icon: item.icon,
    quantity: Math.max(1, quantity),
    attackBonus: item.attackBonus,
    customDamage: item.customDamage,
    customArmorClass: item.customArmorClass,
    classification: item.classification,
    capacity: item.capacity,
    usesCurrent: item.usesCurrent,
    usesMax: item.usesMax,
    equipSlot: item.equipSlot,
  });
}

function addItemToSheetInventory(
  targetSheetId: string,
  incomingItem: IItem,
): { ok: true; targetName: string } | { ok: false; error: string } {
  const targetData = loadCharacterData(targetSheetId);
  if (!targetData) {
    return { ok: false, error: "Ficha de destino não encontrada." };
  }

  const isMonster = targetData.character.sheetType === "monstro";
  const { inventory: normalized } = normalizeInventoryForSheet(
    targetData.inventory,
    isMonster,
  );

  const incomingClean: IItem = {
    ...incomingItem,
    id: buildTransferId(),
    equipped: false,
  };

  const existingIndex = normalized.items.findIndex((existing) =>
    itemsMatchForStacking(existing, incomingClean),
  );

  const nextItems =
    existingIndex >= 0
      ? normalized.items.map((existing, idx) =>
          idx === existingIndex
            ? { ...existing, qtd: (existing.qtd || 1) + incomingClean.qtd }
            : existing,
        )
      : [...normalized.items, incomingClean];

  const nextInventory = {
    ...normalized,
    items: nextItems,
  };

  const nextTotalEnc = calculateInventoryEncumbranceTotal(
    nextInventory,
    targetData.character.treasure,
  );

  const nextCharacter = {
    ...targetData.character,
    encumbrance: {
      ...targetData.character.encumbrance,
      total: nextTotalEnc,
    },
  };

  saveCharacterToStorage(nextCharacter, targetData.spells, nextInventory);

  // Se por acaso a ficha de destino estiver carregada no store ativo, sincroniza em memória
  if (useCharacterStore.getState().id === targetSheetId) {
    useInventoryStore.getState().setInventory(nextInventory);
    useCharacterStore.getState().updateCharacter({
      encumbrance: nextCharacter.encumbrance,
    });
  }

  return { ok: true, targetName: targetData.character.name || "Personagem" };
}

function addItemToContainerStorage(
  targetContainerId: string,
  incomingItem: ContainerItem,
): { ok: true; targetName: string } | { ok: false; error: string } {
  const containers = loadContainersFromStorage();
  const target = containers.find((c) => c.id === targetContainerId);
  if (!target) {
    return { ok: false, error: "Container de destino não encontrado." };
  }

  const nextContainers = containers.map((container) => {
    if (container.id !== targetContainerId) return container;

    const matchIndex = container.items.findIndex((existing) =>
      containerItemsMatchForStacking(existing, incomingItem),
    );

    if (matchIndex >= 0) {
      return {
        ...container,
        items: container.items.map((existing, idx) =>
          idx === matchIndex
            ? {
                ...existing,
                quantity: existing.quantity + incomingItem.quantity,
              }
            : existing,
        ),
      };
    }

    return {
      ...container,
      items: [...container.items, incomingItem],
    };
  });

  saveContainersToStorage(nextContainers);
  return { ok: true, targetName: target.name };
}

function removeQuantityFromActiveSheet(
  sourceSheetId: string,
  itemId: string,
  quantity: number,
):
  | { ok: true; transferred: IItem; remaining: number }
  | { ok: false; error: string } {
  const isActive = useCharacterStore.getState().id === sourceSheetId;
  const stored = loadCharacterData(sourceSheetId);
  const currentItems = isActive
    ? useInventoryStore.getState().items
    : (stored?.inventory.items ?? []);

  const sourceItem = currentItems.find((i) => i.id === itemId);
  if (!sourceItem) {
    return { ok: false, error: "Item não encontrado na ficha de origem." };
  }

  const totalQty = Math.max(1, Number(sourceItem.qtd || 1));
  const qtyToMove = Math.max(1, Math.min(totalQty, Math.floor(quantity)));
  const remaining = totalQty - qtyToMove;

  const nextItems =
    remaining <= 0
      ? currentItems.filter((i) => i.id !== itemId)
      : currentItems.map((i) =>
          i.id === itemId ? { ...i, qtd: remaining } : i,
        );

  const transferredCopy: IItem = {
    ...sourceItem,
    qtd: qtyToMove,
    equipped: false,
  };

  if (isActive) {
    const activeChar = useCharacterStore.getState();
    const activeInv = useInventoryStore.getState();
    const nextInv = {
      weapons: activeInv.weapons,
      equipments: activeInv.equipments,
      items: nextItems,
    };
    useInventoryStore.getState().updateInventory({ items: nextItems });
    const nextEncTotal = calculateInventoryEncumbranceTotal(
      nextInv,
      activeChar.treasure,
    );
    const nextBreakdown = calculateEncumbranceBreakdown(activeChar, nextItems);
    const updatedChar = {
      ...activeChar,
      encumbrance: {
        ...activeChar.encumbrance,
        total: nextEncTotal,
        rating: nextBreakdown.rating,
        enc3x: nextBreakdown.enc3x,
      },
    };
    useCharacterStore.getState().updateCharacter({
      encumbrance: updatedChar.encumbrance,
    });
    const { useSpellsStore } = require("./stores/spell");
    saveCharacterToStorage(updatedChar, useSpellsStore.getState(), nextInv);
  } else if (stored) {
    const nextInv = {
      ...stored.inventory,
      items: nextItems,
    };
    const nextBreakdown = calculateEncumbranceBreakdown(
      stored.character,
      nextItems,
    );
    const nextChar = {
      ...stored.character,
      encumbrance: {
        ...stored.character.encumbrance,
        total: calculateInventoryEncumbranceTotal(
          nextInv,
          stored.character.treasure,
        ),
        rating: nextBreakdown.rating,
        enc3x: nextBreakdown.enc3x,
      },
    };
    saveCharacterToStorage(nextChar, stored.spells, nextInv);
  }

  return { ok: true, transferred: transferredCopy, remaining };
}

export type TransferResult =
  | {
      ok: true;
      itemName: string;
      quantity: number;
      targetName: string;
      wasEquipped: boolean;
    }
  | { ok: false; error: string };

export function transferItemFromSheet(params: {
  sourceSheetId: string;
  itemId: string;
  quantity: number;
  destination:
    | { kind: "sheet"; id: string }
    | { kind: "container"; id: string };
}): TransferResult {
  const { sourceSheetId, itemId, quantity, destination } = params;

  if (destination.kind === "sheet" && destination.id === sourceSheetId) {
    return {
      ok: false,
      error: "Selecione uma ficha diferente da ficha atual.",
    };
  }

  const activeItems =
    useCharacterStore.getState().id === sourceSheetId
      ? useInventoryStore.getState().items
      : (loadCharacterData(sourceSheetId)?.inventory.items ?? []);
  const sourceSnapshot = activeItems.find((i) => i.id === itemId);
  if (!sourceSnapshot) {
    return { ok: false, error: "Item não encontrado." };
  }

  const totalQty = Math.max(1, Number(sourceSnapshot.qtd || 1));
  const qtyToMove = Math.max(1, Math.min(totalQty, Math.floor(quantity)));
  const wasEquipped = Boolean(sourceSnapshot.equipped);

  const incomingForDest: IItem = {
    ...sourceSnapshot,
    qtd: qtyToMove,
    equipped: false,
  };

  // Primeiro adiciona no destino; só remove da origem se o destino tiver sucesso
  const destResult =
    destination.kind === "sheet"
      ? addItemToSheetInventory(destination.id, incomingForDest)
      : addItemToContainerStorage(
          destination.id,
          convertSheetItemToContainerItem(incomingForDest, qtyToMove),
        );

  if (!destResult.ok) {
    return destResult;
  }

  const removeResult = removeQuantityFromActiveSheet(
    sourceSheetId,
    itemId,
    qtyToMove,
  );
  if (!removeResult.ok) {
    return removeResult;
  }

  return {
    ok: true,
    itemName: sourceSnapshot.name || "Item",
    quantity: qtyToMove,
    targetName: destResult.targetName,
    wasEquipped,
  };
}

export function transferItemFromContainer(params: {
  sourceContainerId: string;
  itemId: string;
  quantity: number;
  destination:
    | { kind: "sheet"; id: string }
    | { kind: "container"; id: string };
}): TransferResult {
  const { sourceContainerId, itemId, quantity, destination } = params;

  if (
    destination.kind === "container" &&
    destination.id === sourceContainerId
  ) {
    return {
      ok: false,
      error: "Selecione um container diferente do container atual.",
    };
  }

  const containers = loadContainersFromStorage();
  const sourceContainer = containers.find((c) => c.id === sourceContainerId);
  const sourceItem = sourceContainer?.items.find((i) => i.id === itemId);

  if (!sourceContainer || !sourceItem) {
    return { ok: false, error: "Item não encontrado no container de origem." };
  }

  const totalQty = Math.max(1, Number(sourceItem.quantity || 1));
  const qtyToMove = Math.max(1, Math.min(totalQty, Math.floor(quantity)));
  const remaining = totalQty - qtyToMove;

  if (destination.kind === "sheet") {
    const sheetItem = convertContainerItemToSheetItem(sourceItem, qtyToMove);
    const destResult = addItemToSheetInventory(destination.id, sheetItem);
    if (!destResult.ok) {
      return destResult;
    }

    const updatedContainers = containers.map((container) => {
      if (container.id !== sourceContainerId) return container;
      return {
        ...container,
        items:
          remaining <= 0
            ? container.items.filter((i) => i.id !== itemId)
            : container.items.map((i) =>
                i.id === itemId ? { ...i, quantity: remaining } : i,
              ),
      };
    });
    saveContainersToStorage(updatedContainers);

    return {
      ok: true,
      itemName: sourceItem.name || "Item",
      quantity: qtyToMove,
      targetName: destResult.targetName,
      wasEquipped: false,
    };
  }

  // Container -> Container (com suporte a transferência parcial!)
  const targetContainer = containers.find((c) => c.id === destination.id);
  if (!targetContainer) {
    return { ok: false, error: "Container de destino não encontrado." };
  }

  const incomingCopy: ContainerItem = {
    ...sourceItem,
    id: buildTransferId(),
    quantity: qtyToMove,
  };

  const nextContainers = containers.map((container) => {
    if (container.id === sourceContainerId) {
      return {
        ...container,
        items:
          remaining <= 0
            ? container.items.filter((i) => i.id !== itemId)
            : container.items.map((i) =>
                i.id === itemId ? { ...i, quantity: remaining } : i,
              ),
      };
    }

    if (container.id === destination.id) {
      const matchIndex = container.items.findIndex((existing) =>
        containerItemsMatchForStacking(existing, incomingCopy),
      );
      if (matchIndex >= 0) {
        return {
          ...container,
          items: container.items.map((existing, idx) =>
            idx === matchIndex
              ? { ...existing, quantity: existing.quantity + qtyToMove }
              : existing,
          ),
        };
      }
      return {
        ...container,
        items: [...container.items, incomingCopy],
      };
    }

    return container;
  });

  saveContainersToStorage(nextContainers);

  return {
    ok: true,
    itemName: sourceItem.name || "Item",
    quantity: qtyToMove,
    targetName: targetContainer.name,
    wasEquipped: false,
  };
}
