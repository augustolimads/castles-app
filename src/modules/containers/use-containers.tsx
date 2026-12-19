"use client";

import { useEffect, useState } from "react";
import { syncedLocalStorage } from "@/lib/sync";
import type {
  CombatEquipSlot,
  ItemClassification,
} from "@/modules/fichas/types";
import type { Item } from "../itens/use-items";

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
}

export const CONTAINERS_STORAGE_KEY = "containers-data";
export const CONTAINERS_UPDATED_EVENT = "containers-updated";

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

  // Carregar do localStorage e reagir a atualizações externas (ex: transferências)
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
      id: `container-${Date.now()}`,
      name,
      items: [],
      isExpanded: true,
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

    return container.items.reduce((total, item) => {
      const weight = item.ev || 0;
      return total + weight * item.quantity;
    }, 0);
  };

  const getTotalPrice = (containerId: string): number => {
    const container = containers.find((c) => c.id === containerId);
    if (!container) return 0;

    return container.items.reduce((total, item) => {
      return total + (item.gold || 0) * item.quantity;
    }, 0);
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
    addItemToContainer,
    updateItemInContainer,
    addCustomItemToContainer,
    removeItemFromContainer,
    updateItemQuantity,
    moveItemBetweenContainers,
    reorderContainers,
    getTotalWeight,
    getTotalPrice,
  };
}
