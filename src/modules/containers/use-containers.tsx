"use client";

import { useEffect, useState } from "react";
import { syncedLocalStorage } from "@/lib/sync";
import {
  calculateCoinsEv,
  calculateTreasureTotalInGold,
} from "@/modules/fichas/inventory-utils";
import type {
  CombatEquipSlot,
  ItemClassification,
} from "@/modules/fichas/types";
import type { Item } from "../itens/use-items";

export interface ContainerTreasure {
  platinum: number;
  gold: number;
  silver: number;
  copper: number;
}

export const EMPTY_CONTAINER_TREASURE: ContainerTreasure = {
  platinum: 0,
  gold: 0,
  silver: 0,
  copper: 0,
};

export interface ContainerItem extends Item {
  quantity: number;
  attackBonus?: number;
  customDamage?: string;
  customArmorClass?: number;
  equipSlot?: CombatEquipSlot;
  classification?: ItemClassification;
  capacity?: number;
  usesCurrent?: number;
  usesMax?: number;
}

export interface Container {
  id: string;
  name: string;
  items: ContainerItem[];
  isExpanded: boolean;
  maxCapacity?: number;
  treasure?: ContainerTreasure;
  groupId?: string;
}

export const CONTAINERS_STORAGE_KEY = "containers-data";
export const CONTAINERS_UPDATED_EVENT = "containers-updated";

export function normalizeContainerTreasure(
  treasure?: Partial<ContainerTreasure> | null,
): ContainerTreasure {
  const safe = (v: unknown) => {
    const n = Number(v ?? 0);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return {
    platinum: safe(treasure?.platinum),
    gold: safe(treasure?.gold),
    silver: safe(treasure?.silver),
    copper: safe(treasure?.copper),
  };
}

export function calculateContainerCoinsEv(
  treasure?: Partial<ContainerTreasure> | null,
): number {
  return calculateCoinsEv(normalizeContainerTreasure(treasure));
}

export function calculateContainerCoinsTotalGold(
  treasure?: Partial<ContainerTreasure> | null,
): number {
  return calculateTreasureTotalInGold(normalizeContainerTreasure(treasure));
}

export function calculateContainerItemsWeight(container: Container): number {
  const sum = container.items.reduce((total, item) => {
    const weight = Number(item.ev || 0);
    return total + weight * Math.max(1, Number(item.quantity || 1));
  }, 0);
  return Number(sum.toFixed(2));
}

export function calculateContainerTotalWeight(container: Container): number {
  const itemsEv = calculateContainerItemsWeight(container);
  const coinsEv = calculateContainerCoinsEv(container.treasure);
  return Number((itemsEv + coinsEv).toFixed(2));
}

export function calculateContainerItemsPrice(container: Container): number {
  const sum = container.items.reduce((total, item) => {
    return (
      total + Number(item.gold || 0) * Math.max(1, Number(item.quantity || 1))
    );
  }, 0);
  return Number(sum.toFixed(2));
}

function generateContainerId(): string {
  return `container-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function containerItemsCanStack(a: ContainerItem, b: ContainerItem): boolean {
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

export function loadContainersFromStorage(): Container[] {
  if (typeof window === "undefined") return [];
  const stored = syncedLocalStorage.getItem(CONTAINERS_STORAGE_KEY);
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as Container[]) : [];
  } catch (error) {
    console.error("Error loading containers:", error);
    return [];
  }
}

export function saveContainersToStorage(containers: Container[]): void {
  if (typeof window === "undefined") return;
  syncedLocalStorage.setItem(
    CONTAINERS_STORAGE_KEY,
    JSON.stringify(containers),
  );
  window.dispatchEvent(new Event(CONTAINERS_UPDATED_EVENT));
}

export function createContainerInStorage(
  name: string,
  options?: { groupId?: string; id?: string },
): Container {
  const newContainer: Container = {
    id: options?.id ?? generateContainerId(),
    name: name.trim() || "Bagagem",
    items: [],
    isExpanded: true,
    treasure: { ...EMPTY_CONTAINER_TREASURE },
    ...(options?.groupId ? { groupId: options.groupId } : {}),
  };
  const current = loadContainersFromStorage();
  saveContainersToStorage([...current, newContainer]);
  return newContainer;
}

export function findGroupContainer(
  containers: Container[],
  group: { id: string; containerId?: string },
): Container | undefined {
  if (group.containerId) {
    const byId = containers.find((c) => c.id === group.containerId);
    if (byId) return byId;
  }
  return containers.find((c) => c.groupId === group.id);
}

/**
 * Garante que um grupo possua um container vinculado em `/containers`.
 * Caso já exista por `containerId` ou `groupId`, retorna (revinculando `groupId` se necessário).
 * Caso contrário, cria um novo container com o mesmo nome do grupo.
 */
export function ensureGroupContainerInStorage(group: {
  id: string;
  name: string;
  containerId?: string;
}): Container {
  const containers = loadContainersFromStorage();
  const existing = findGroupContainer(containers, group);

  if (existing) {
    if (existing.groupId !== group.id) {
      const updated = containers.map((c) =>
        c.id === existing.id ? { ...c, groupId: group.id } : c,
      );
      saveContainersToStorage(updated);
      return { ...existing, groupId: group.id };
    }
    return existing;
  }

  return createContainerInStorage(group.name, { groupId: group.id });
}

export function syncGroupContainerNameInStorage(
  groupId: string,
  containerId: string | undefined,
  newName: string,
): void {
  const trimmed = newName.trim();
  if (!trimmed) return;
  const containers = loadContainersFromStorage();
  const existing = findGroupContainer(containers, { id: groupId, containerId });
  if (!existing || existing.name === trimmed) return;

  const updated = containers.map((c) =>
    c.id === existing.id ? { ...c, name: trimmed } : c,
  );
  saveContainersToStorage(updated);
}

/**
 * Remove apenas o vínculo `groupId` do container quando o grupo é excluído,
 * preservando o container e todos os seus itens e moedas em `/containers`.
 */
export function unlinkGroupContainerInStorage(
  groupId: string,
  containerId?: string,
): void {
  const containers = loadContainersFromStorage();
  const existing = findGroupContainer(containers, { id: groupId, containerId });
  if (!existing || !existing.groupId) return;

  const updated = containers.map((c) => {
    if (c.id !== existing.id) return c;
    const { groupId: _removed, ...rest } = c;
    return rest;
  });
  saveContainersToStorage(updated);
}

export function updateContainerTreasureInStorage(
  containerId: string,
  treasure: ContainerTreasure,
): void {
  const normalized = normalizeContainerTreasure(treasure);
  const containers = loadContainersFromStorage();
  const updated = containers.map((c) =>
    c.id === containerId ? { ...c, treasure: normalized } : c,
  );
  saveContainersToStorage(updated);
}

export function addLootToContainerInStorage(
  containerId: string,
  loot: {
    platinum?: number;
    gold?: number;
    silver?: number;
    copper?: number;
    items?: ContainerItem[];
  },
): {
  ok: boolean;
  containerName: string;
  addedGold: number;
  addedItemsCount: number;
} {
  const containers = loadContainersFromStorage();
  const target = containers.find((c) => c.id === containerId);
  if (!target) {
    return {
      ok: false,
      containerName: "",
      addedGold: 0,
      addedItemsCount: 0,
    };
  }

  const addPl = Math.max(0, Number(loot.platinum || 0));
  const addPo = Math.max(0, Number(loot.gold || 0));
  const addPp = Math.max(0, Number(loot.silver || 0));
  const addPc = Math.max(0, Number(loot.copper || 0));
  const incomingItems = loot.items ?? [];

  const currentTreasure = normalizeContainerTreasure(target.treasure);
  const nextTreasure: ContainerTreasure = {
    platinum: currentTreasure.platinum + addPl,
    gold: currentTreasure.gold + addPo,
    silver: currentTreasure.silver + addPp,
    copper: currentTreasure.copper + addPc,
  };

  let nextItems = [...target.items];
  let addedItemsCount = 0;

  for (const incoming of incomingItems) {
    const qty = Math.max(1, Math.floor(Number(incoming.quantity || 1)));
    const cleanIncoming: ContainerItem = { ...incoming, quantity: qty };
    const matchIndex = nextItems.findIndex((existing) =>
      containerItemsCanStack(existing, cleanIncoming),
    );
    if (matchIndex >= 0) {
      nextItems = nextItems.map((existing, idx) =>
        idx === matchIndex
          ? { ...existing, quantity: existing.quantity + qty }
          : existing,
      );
    } else {
      nextItems.push(cleanIncoming);
    }
    addedItemsCount += qty;
  }

  const nextContainers = containers.map((c) =>
    c.id === containerId
      ? {
          ...c,
          treasure: nextTreasure,
          items: nextItems,
        }
      : c,
  );

  saveContainersToStorage(nextContainers);

  return {
    ok: true,
    containerName: target.name,
    addedGold: addPo,
    addedItemsCount,
  };
}

export function useContainers() {
  const [containers, setContainers] = useState<Container[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const persistContainers = (updater: (prev: Container[]) => Container[]) => {
    setContainers((prev) => {
      const next = updater(prev);
      saveContainersToStorage(next);
      return next;
    });
  };

  // Carregar do localStorage e reagir a atualizações externas (ex: transferências, grupos, /tesouro)
  useEffect(() => {
    const syncFromStorage = () => {
      setContainers(loadContainersFromStorage());
      setIsLoaded(true);
    };

    syncFromStorage();
    window.addEventListener(CONTAINERS_UPDATED_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);

    return () => {
      window.removeEventListener(CONTAINERS_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  const createContainer = (name: string) => {
    const newContainer: Container = {
      id: generateContainerId(),
      name,
      items: [],
      isExpanded: true,
      treasure: { ...EMPTY_CONTAINER_TREASURE },
    };
    persistContainers((prev) => [...prev, newContainer]);
  };

  const deleteContainer = (containerId: string) => {
    persistContainers((prev) => prev.filter((c) => c.id !== containerId));
  };

  const renameContainer = (containerId: string, newName: string) => {
    persistContainers((prev) =>
      prev.map((c) => (c.id === containerId ? { ...c, name: newName } : c)),
    );
  };

  const toggleContainer = (containerId: string) => {
    persistContainers((prev) =>
      prev.map((c) =>
        c.id === containerId ? { ...c, isExpanded: !c.isExpanded } : c,
      ),
    );
  };

  const updateMaxCapacity = (containerId: string, maxCapacity: number) => {
    persistContainers((prev) =>
      prev.map((c) => (c.id === containerId ? { ...c, maxCapacity } : c)),
    );
  };

  const updateContainerTreasure = (
    containerId: string,
    treasure: ContainerTreasure,
  ) => {
    const normalized = normalizeContainerTreasure(treasure);
    persistContainers((prev) =>
      prev.map((c) =>
        c.id === containerId ? { ...c, treasure: normalized } : c,
      ),
    );
  };

  const addItemToContainer = (containerId: string, item: Item) => {
    persistContainers((prev) =>
      prev.map((c) => {
        if (c.id !== containerId) return c;

        const existingItem = c.items.find((i) => i.id === item.id);
        if (existingItem) {
          return {
            ...c,
            items: c.items.map((i) =>
              i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i,
            ),
          };
        }

        return {
          ...c,
          items: [...c.items, { ...item, quantity: 1 }],
        };
      }),
    );
  };

  const updateItemInContainer = (
    containerId: string,
    itemId: string,
    updated: ContainerItem,
  ) => {
    persistContainers((prev) =>
      prev.map((c) =>
        c.id === containerId
          ? {
              ...c,
              items: c.items.map((i) => (i.id === itemId ? updated : i)),
            }
          : c,
      ),
    );
  };

  const removeItemFromContainer = (containerId: string, itemId: string) => {
    persistContainers((prev) =>
      prev.map((c) =>
        c.id === containerId
          ? { ...c, items: c.items.filter((i) => i.id !== itemId) }
          : c,
      ),
    );
  };

  const updateItemQuantity = (
    containerId: string,
    itemId: string,
    quantity: number,
  ) => {
    if (quantity <= 0) {
      removeItemFromContainer(containerId, itemId);
      return;
    }

    persistContainers((prev) =>
      prev.map((c) =>
        c.id === containerId
          ? {
              ...c,
              items: c.items.map((i) =>
                i.id === itemId ? { ...i, quantity } : i,
              ),
            }
          : c,
      ),
    );
  };

  const moveItemBetweenContainers = (
    fromContainerId: string,
    toContainerId: string,
    itemId: string,
  ) => {
    persistContainers((prev) => {
      const fromContainer = prev.find((c) => c.id === fromContainerId);
      const item = fromContainer?.items.find((i) => i.id === itemId);

      if (!item) return prev;

      return prev.map((c) => {
        if (c.id === fromContainerId) {
          return { ...c, items: c.items.filter((i) => i.id !== itemId) };
        }
        if (c.id === toContainerId) {
          const existingItem = c.items.find((i) => i.id === itemId);
          if (existingItem) {
            return {
              ...c,
              items: c.items.map((i) =>
                i.id === itemId
                  ? { ...i, quantity: i.quantity + item.quantity }
                  : i,
              ),
            };
          }
          return { ...c, items: [...c.items, item] };
        }
        return c;
      });
    });
  };

  const reorderContainers = (fromIndex: number, toIndex: number) => {
    persistContainers((prev) => {
      const newContainers = [...prev];
      const [removed] = newContainers.splice(fromIndex, 1);
      newContainers.splice(toIndex, 0, removed);
      return newContainers;
    });
  };

  const getTotalWeight = (containerId: string): number => {
    const container = containers.find((c) => c.id === containerId);
    if (!container) return 0;
    return calculateContainerTotalWeight(container);
  };

  const getCoinsWeight = (containerId: string): number => {
    const container = containers.find((c) => c.id === containerId);
    if (!container) return 0;
    return calculateContainerCoinsEv(container.treasure);
  };

  const getCoinsTotalGold = (containerId: string): number => {
    const container = containers.find((c) => c.id === containerId);
    if (!container) return 0;
    return calculateContainerCoinsTotalGold(container.treasure);
  };

  const getTotalPrice = (containerId: string): number => {
    const container = containers.find((c) => c.id === containerId);
    if (!container) return 0;
    return calculateContainerItemsPrice(container);
  };

  const addCustomItemToContainer = (
    containerId: string,
    item: Item,
    quantity: number,
  ) => {
    persistContainers((prev) =>
      prev.map((c) => {
        if (c.id !== containerId) return c;

        const existingItem = c.items.find((i) => i.id === item.id);
        if (existingItem) {
          return {
            ...c,
            items: c.items.map((i) =>
              i.id === item.id ? { ...i, quantity: i.quantity + quantity } : i,
            ),
          };
        }

        return {
          ...c,
          items: [...c.items, { ...item, quantity }],
        };
      }),
    );
  };

  return {
    containers,
    isLoaded,
    createContainer,
    deleteContainer,
    renameContainer,
    toggleContainer,
    updateMaxCapacity,
    updateContainerTreasure,
    addItemToContainer,
    updateItemInContainer,
    addCustomItemToContainer,
    removeItemFromContainer,
    updateItemQuantity,
    moveItemBetweenContainers,
    reorderContainers,
    getTotalWeight,
    getCoinsWeight,
    getCoinsTotalGold,
    getTotalPrice,
  };
}
