"use client";

import {
  addLootToContainerInStorage,
  type ContainerItem,
  type ContainerTreasure,
  calculateContainerCoinsTotalGold,
  loadContainersFromStorage,
  normalizeContainerTreasure,
  saveContainersToStorage,
} from "@/modules/containers/use-containers";
import { setAttributeMod } from "@/modules/fichas/attributeLogic";
import {
  addOrStackBagItem,
  buildItemFromCatalogData,
  calculateInventoryEncumbranceTotal,
  calculateTreasureTotalInGold,
  formatGoldSummary,
  normalizeInventoryForSheet,
} from "@/modules/fichas/inventory-utils";
import {
  loadCharacterData,
  saveCharacterToStorage,
  useCharacterStore,
} from "@/modules/fichas/stores/character";
import { useInventoryStore } from "@/modules/fichas/stores/inventory";
import { useSpellsStore } from "@/modules/fichas/stores/spell";
import type {
  CombatEquipSlot,
  IItem,
  ISpell,
  ItemClassification,
} from "@/modules/fichas/types";
import { ensureGroupContainer } from "@/modules/fichas/use-sheet-groups";

export type WorkshopDestination =
  | { kind: "sheet"; id: string }
  | { kind: "group"; groupId: string }
  | { kind: "container"; id: string };

export interface OwnedItemOption {
  itemId: string;
  sourceKind: "sheet" | "container";
  sourceId: string;
  name: string;
  gold: number;
  ev: number;
  itemType: string;
  description: string;
  icon: string;
  attackBonus?: number;
  customDamage?: string;
  customArmorClass?: number;
  classification?: ItemClassification;
  equipSlot?: CombatEquipSlot;
  usesCurrent?: number;
  usesMax?: number;
}

export interface WorkshopCraftedItemPayload {
  name: string;
  type: string;
  gold: number;
  ev: number;
  description: string;
  icon?: string;
  quantity?: number;
  attackBonus?: number;
  customDamage?: string;
  customArmorClass?: number;
  classification?: ItemClassification;
  equipSlot?: CombatEquipSlot;
  usesCurrent?: number;
  usesMax?: number;
}

export interface WorkshopApplyResult {
  ok: boolean;
  message: string;
  targetName?: string;
  debitedPo?: number;
  remainingPo?: number;
}

/**
 * Desconta um valor em PO de um tesouro (PL/PO/PP/PC):
 * - Se `gold` já cobre o custo, subtrai direto de `gold`.
 * - Caso contrário, verifica o total convertido em PO; se suficiente,
 *   converte o restante para o equivalente limpo em PO (e troco em PP/PC).
 */
export function deductGoldFromTreasury(
  treasure: ContainerTreasure,
  costPo: number,
):
  | { ok: true; nextTreasure: ContainerTreasure; remainingTotalPo: number }
  | { ok: false; availableTotalPo: number } {
  const safe = normalizeContainerTreasure(treasure);
  const safeCost = Math.max(0, Number(costPo || 0));

  if (safeCost === 0) {
    return {
      ok: true,
      nextTreasure: safe,
      remainingTotalPo: calculateTreasureTotalInGold(safe),
    };
  }

  if (safe.gold >= safeCost) {
    const nextTreasure: ContainerTreasure = {
      ...safe,
      gold: Number((safe.gold - safeCost).toFixed(2)),
    };
    return {
      ok: true,
      nextTreasure,
      remainingTotalPo: calculateTreasureTotalInGold(nextTreasure),
    };
  }

  const totalAvailablePo = calculateTreasureTotalInGold(safe);
  if (totalAvailablePo + 0.0001 < safeCost) {
    return { ok: false, availableTotalPo: totalAvailablePo };
  }

  const remainingCents = Math.max(
    0,
    Math.round((totalAvailablePo - safeCost) * 100),
  );
  const nextGold = Math.floor(remainingCents / 100);
  const remAfterGold = remainingCents % 100;
  const nextSilver = Math.floor(remAfterGold / 10);
  const nextCopper = remAfterGold % 10;

  const nextTreasure: ContainerTreasure = {
    platinum: 0,
    gold: nextGold,
    silver: nextSilver,
    copper: nextCopper,
  };

  return {
    ok: true,
    nextTreasure,
    remainingTotalPo: calculateTreasureTotalInGold(nextTreasure),
  };
}

export function getDestinationSummary(
  destination: WorkshopDestination | null,
): {
  availablePo: number;
  label: string;
  resolvedContainerId?: string;
  items: OwnedItemOption[];
} {
  if (!destination) {
    return { availablePo: 0, label: "", items: [] };
  }

  if (destination.kind === "sheet") {
    const data = loadCharacterData(destination.id);
    if (!data) return { availablePo: 0, label: "", items: [] };
    const isMonster = data.character.sheetType === "monstro";
    const { inventory } = normalizeInventoryForSheet(data.inventory, isMonster);

    return {
      availablePo: calculateTreasureTotalInGold(data.character.treasure),
      label: data.character.name || "Personagem",
      items: inventory.items.map((entry) => ({
        itemId: entry.id,
        sourceKind: "sheet",
        sourceId: destination.id,
        name: entry.name || "Item sem nome",
        gold: Number(entry.gold ?? 0),
        ev: Number(entry.ev ?? 0),
        itemType: entry.itemType || "equipamento",
        description: entry.description || "",
        icon: entry.icon || "",
        attackBonus: entry.attackBonus,
        customDamage: entry.customDamage,
        customArmorClass: entry.customArmorClass,
        classification: entry.classification,
        equipSlot: entry.equipSlot,
        usesCurrent: entry.usesCurrent,
        usesMax: entry.usesMax,
      })),
    };
  }

  const containers = loadContainersFromStorage();
  const container =
    destination.kind === "container"
      ? containers.find((c) => c.id === destination.id)
      : containers.find((c) => c.groupId === destination.groupId);

  if (!container) {
    return { availablePo: 0, label: "Bagagem do grupo", items: [] };
  }

  return {
    availablePo: calculateContainerCoinsTotalGold(container.treasure),
    label: container.name,
    resolvedContainerId: container.id,
    items: container.items.map((entry) => ({
      itemId: entry.id,
      sourceKind: "container",
      sourceId: container.id,
      name: entry.name || "Item sem nome",
      gold: Number(entry.gold ?? 0),
      ev: Number(entry.ev ?? 0),
      itemType: entry.type || "equipamento",
      description: entry.effect || entry.obs || "",
      icon: entry.image || entry.icon || "",
      attackBonus: entry.attackBonus,
      customDamage: entry.customDamage,
      customArmorClass: entry.customArmorClass,
      classification: entry.classification,
      equipSlot: entry.equipSlot,
      usesCurrent: entry.usesCurrent,
      usesMax: entry.usesMax,
    })),
  };
}

export function getSheetCasterProfile(sheetId: string): {
  name: string;
  level: number;
  intMod: number;
  wisMod: number;
  intPrimary: boolean;
  wisPrimary: boolean;
} | null {
  const data = loadCharacterData(sheetId);
  if (!data) return null;
  return {
    name: data.character.name || "Personagem",
    level: Math.max(1, Number(data.character.info?.level || 1)),
    intMod: Number.parseInt(
      setAttributeMod(Number(data.character.attr?.int?.value ?? 10)),
      10,
    ),
    wisMod: Number.parseInt(
      setAttributeMod(Number(data.character.attr?.wis?.value ?? 10)),
      10,
    ),
    intPrimary: data.character.attr?.int?.type === 1,
    wisPrimary: data.character.attr?.wis?.type === 1,
  };
}

function resolveTargetContainerId(
  destination: WorkshopDestination,
): string | null {
  if (destination.kind === "container") return destination.id;
  if (destination.kind === "group") {
    const ensured = ensureGroupContainer(destination.groupId);
    return ensured?.id ?? null;
  }
  return null;
}

/**
 * Entrega um item criado ou aplica um melhoramento in-place em uma ficha ou container,
 * com desconto opcional do custo em PO.
 */
export function deliverWorkshopItem(params: {
  destination: WorkshopDestination;
  payload: WorkshopCraftedItemPayload;
  costPo: number;
  deductGold: boolean;
  upgradeInPlaceItemId?: string | null;
}): WorkshopApplyResult {
  const { destination, payload, costPo, deductGold, upgradeInPlaceItemId } =
    params;

  if (destination.kind === "sheet") {
    const data = loadCharacterData(destination.id);
    if (!data) {
      return { ok: false, message: "Ficha de destino não encontrada." };
    }

    let nextTreasure = normalizeContainerTreasure(data.character.treasure);
    if (deductGold && costPo > 0) {
      const deduction = deductGoldFromTreasury(nextTreasure, costPo);
      if (!deduction.ok) {
        return {
          ok: false,
          message: `${data.character.name || "Personagem"} não possui ouro suficiente. Necessário: ${formatGoldSummary(costPo)} PO · Disponível: ${formatGoldSummary(deduction.availableTotalPo)} PO.`,
        };
      }
      nextTreasure = deduction.nextTreasure;
    }

    const isMonster = data.character.sheetType === "monstro";
    const { inventory: normalized } = normalizeInventoryForSheet(
      data.inventory,
      isMonster,
    );

    let nextItems: IItem[];
    const existingIdx = upgradeInPlaceItemId
      ? normalized.items.findIndex((i) => i.id === upgradeInPlaceItemId)
      : -1;

    if (existingIdx >= 0) {
      const original = normalized.items[existingIdx];
      const updatedItem: IItem = {
        ...original,
        name: payload.name,
        ev: payload.ev,
        gold: payload.gold,
        description: payload.description,
        ...(payload.icon ? { icon: payload.icon } : {}),
        ...(payload.type ? { itemType: payload.type } : {}),
        ...(payload.attackBonus !== undefined
          ? { attackBonus: payload.attackBonus }
          : {}),
        ...(payload.customDamage !== undefined
          ? { customDamage: payload.customDamage }
          : {}),
        ...(payload.customArmorClass !== undefined
          ? { customArmorClass: payload.customArmorClass }
          : {}),
        ...(payload.classification !== undefined
          ? { classification: payload.classification }
          : {}),
        ...(payload.equipSlot !== undefined
          ? { equipSlot: payload.equipSlot }
          : {}),
        ...(payload.usesMax !== undefined ? { usesMax: payload.usesMax } : {}),
        ...(payload.usesCurrent !== undefined
          ? { usesCurrent: payload.usesCurrent }
          : {}),
      };
      nextItems = normalized.items.map((entry, idx) =>
        idx === existingIdx ? updatedItem : entry,
      );
    } else {
      const built = buildItemFromCatalogData({
        name: payload.name,
        type: payload.type,
        effect: payload.description,
        ev: payload.ev,
        gold: payload.gold,
        icon: payload.icon,
        image: payload.icon,
        quantity: payload.quantity ?? 1,
        attackBonus: payload.attackBonus,
        customDamage: payload.customDamage,
        customArmorClass: payload.customArmorClass,
        classification: payload.classification,
        equipSlot: payload.equipSlot,
        usesMax: payload.usesMax,
        usesCurrent: payload.usesCurrent,
      });
      nextItems = addOrStackBagItem(normalized.items, built);
    }

    const nextInventory = {
      ...normalized,
      items: nextItems,
    };

    const nextCharacter = {
      ...data.character,
      treasure: nextTreasure,
      encumbrance: {
        ...data.character.encumbrance,
        total: calculateInventoryEncumbranceTotal(nextInventory, nextTreasure),
      },
    };

    saveCharacterToStorage(nextCharacter, data.spells, nextInventory);

    if (useCharacterStore.getState().id === destination.id) {
      useInventoryStore.getState().setInventory(nextInventory);
      useCharacterStore.getState().updateCharacter({
        treasure: nextTreasure,
        encumbrance: nextCharacter.encumbrance,
      });
    }

    const remainingPo = calculateTreasureTotalInGold(nextTreasure);
    return {
      ok: true,
      targetName: data.character.name || "Personagem",
      debitedPo: deductGold ? costPo : 0,
      remainingPo,
      message:
        existingIdx >= 0
          ? `"${payload.name}" atualizado na ficha de ${data.character.name || "Personagem"}.`
          : `"${payload.name}" adicionado à ficha de ${data.character.name || "Personagem"}.`,
    };
  }

  // Container ou Bagagem de Grupo
  const containerId = resolveTargetContainerId(destination);
  if (!containerId) {
    return {
      ok: false,
      message: "Container/Bagagem de destino não encontrado.",
    };
  }

  const containers = loadContainersFromStorage();
  const target = containers.find((c) => c.id === containerId);
  if (!target) {
    return {
      ok: false,
      message: "Container/Bagagem de destino não encontrado.",
    };
  }

  let nextTreasure = normalizeContainerTreasure(target.treasure);
  if (deductGold && costPo > 0) {
    const deduction = deductGoldFromTreasury(nextTreasure, costPo);
    if (!deduction.ok) {
      return {
        ok: false,
        message: `A bagagem "${target.name}" não possui ouro suficiente. Necessário: ${formatGoldSummary(costPo)} PO · Disponível: ${formatGoldSummary(deduction.availableTotalPo)} PO.`,
      };
    }
    nextTreasure = deduction.nextTreasure;
  }

  const existingIdx = upgradeInPlaceItemId
    ? target.items.findIndex((i) => i.id === upgradeInPlaceItemId)
    : -1;

  if (existingIdx >= 0) {
    const original = target.items[existingIdx];
    const updatedItem: ContainerItem = {
      ...original,
      name: payload.name,
      ev: payload.ev,
      gold: payload.gold,
      effect: payload.description,
      ...(payload.type ? { type: payload.type } : {}),
      ...(payload.icon ? { icon: payload.icon, image: payload.icon } : {}),
      ...(payload.attackBonus !== undefined
        ? { attackBonus: payload.attackBonus }
        : {}),
      ...(payload.customDamage !== undefined
        ? { customDamage: payload.customDamage }
        : {}),
      ...(payload.customArmorClass !== undefined
        ? { customArmorClass: payload.customArmorClass }
        : {}),
      ...(payload.classification !== undefined
        ? { classification: payload.classification }
        : {}),
      ...(payload.equipSlot !== undefined
        ? { equipSlot: payload.equipSlot }
        : {}),
      ...(payload.usesMax !== undefined ? { usesMax: payload.usesMax } : {}),
      ...(payload.usesCurrent !== undefined
        ? { usesCurrent: payload.usesCurrent }
        : {}),
    };

    const nextContainers = containers.map((c) =>
      c.id === containerId
        ? {
            ...c,
            treasure: nextTreasure,
            items: c.items.map((item, idx) =>
              idx === existingIdx ? updatedItem : item,
            ),
          }
        : c,
    );
    saveContainersToStorage(nextContainers);

    return {
      ok: true,
      targetName: target.name,
      debitedPo: deductGold ? costPo : 0,
      remainingPo: calculateTreasureTotalInGold(nextTreasure),
      message: `"${payload.name}" atualizado em "${target.name}".`,
    };
  }

  // Novo item no container (com desconto de ouro aplicado antes)
  if (deductGold && costPo > 0) {
    const updatedWithGold = containers.map((c) =>
      c.id === containerId ? { ...c, treasure: nextTreasure } : c,
    );
    saveContainersToStorage(updatedWithGold);
  }

  const newContainerItem: ContainerItem = {
    id: `craft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: payload.name,
    type: payload.type || "equipamento",
    gold: payload.gold,
    ev: payload.ev,
    obs: "",
    effect: payload.description,
    proficience: [],
    icon: payload.icon || "",
    tags: "oficina",
    image: payload.icon || "",
    quantity: Math.max(1, Math.round(payload.quantity ?? 1)),
    attackBonus: payload.attackBonus,
    customDamage: payload.customDamage,
    customArmorClass: payload.customArmorClass,
    classification: payload.classification,
    equipSlot: payload.equipSlot,
    usesMax: payload.usesMax,
    usesCurrent: payload.usesCurrent,
  };

  addLootToContainerInStorage(containerId, { items: [newContainerItem] });

  return {
    ok: true,
    targetName: target.name,
    debitedPo: deductGold ? costPo : 0,
    remainingPo: calculateTreasureTotalInGold(nextTreasure),
    message: `"${payload.name}" adicionado à bagagem "${target.name}".`,
  };
}

/**
 * Adiciona um feitiço recém-criado diretamente na ficha de um personagem conjurador,
 * com desconto opcional do custo em PO.
 */
export function deliverWorkshopSpellToSheet(params: {
  sheetId: string;
  spell: {
    name: string;
    level: number;
    description: string;
    shortDescription?: string;
  };
  costPo: number;
  deductGold: boolean;
}): WorkshopApplyResult {
  const { sheetId, spell, costPo, deductGold } = params;
  const data = loadCharacterData(sheetId);
  if (!data) {
    return { ok: false, message: "Ficha do conjurador não encontrada." };
  }

  let nextTreasure = normalizeContainerTreasure(data.character.treasure);
  if (deductGold && costPo > 0) {
    const deduction = deductGoldFromTreasury(nextTreasure, costPo);
    if (!deduction.ok) {
      return {
        ok: false,
        message: `${data.character.name || "Personagem"} não possui ouro suficiente. Necessário: ${formatGoldSummary(costPo)} PO · Disponível: ${formatGoldSummary(deduction.availableTotalPo)} PO.`,
      };
    }
    nextTreasure = deduction.nextTreasure;
  }

  const newSpell: ISpell = {
    id: `spell-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: spell.name.trim() || "Novo Feitiço",
    level: Math.max(0, Math.min(9, Math.round(spell.level))),
    slots: 1,
    description: spell.description.trim(),
    shortDescription: spell.shortDescription?.trim() || undefined,
  };

  const nextSpells = {
    ...data.spells,
    known: [...(data.spells.known ?? []), newSpell],
  };

  const nextCharacter = {
    ...data.character,
    treasure: nextTreasure,
    encumbrance: {
      ...data.character.encumbrance,
      total: calculateInventoryEncumbranceTotal(data.inventory, nextTreasure),
    },
  };

  saveCharacterToStorage(nextCharacter, nextSpells, data.inventory);

  if (useCharacterStore.getState().id === sheetId) {
    useSpellsStore.getState().updateSpells(nextSpells);
    useCharacterStore.getState().updateCharacter({
      treasure: nextTreasure,
      encumbrance: nextCharacter.encumbrance,
    });
  }

  return {
    ok: true,
    targetName: data.character.name || "Personagem",
    debitedPo: deductGold ? costPo : 0,
    remainingPo: calculateTreasureTotalInGold(nextTreasure),
    message: `Feitiço "${newSpell.name}" (Nv. ${newSpell.level}) adicionado à ficha de ${data.character.name || "Personagem"}.`,
  };
}
