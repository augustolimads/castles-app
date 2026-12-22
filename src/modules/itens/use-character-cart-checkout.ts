"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  addOrStackBagItem,
  buildItemFromCatalogData,
  calculateInventoryEncumbranceTotal,
  normalizeInventoryForSheet,
} from "@/modules/fichas/inventory-utils";
import {
  loadCharacterData,
  saveCharacterToStorage,
} from "@/modules/fichas/stores/character";
import type { IItem } from "@/modules/fichas/types";
import type { CartItem } from "@/modules/itens/use-cart";

type LinkedCharacter = {
  id: string;
  name: string;
  availableGold: number;
};

function asInventoryItem(item: CartItem): IItem {
  return buildItemFromCatalogData({
    name: item.name,
    type: item.type,
    effect: item.effect || "",
    obs: item.obs || "",
    ev: item.ev ?? 0,
    gold: item.gold,
    image: item.image,
    icon: item.icon,
    quantity: item.quantity,
    classification: item.classification,
  });
}

type PurchaseResult =
  | { success: true; characterName: string; remainingGold: number }
  | { success: false; message: string };

function purchaseForCharacter(
  characterId: string,
  items: CartItem[],
  totalGold: number,
): PurchaseResult {
  const data = loadCharacterData(characterId);
  if (!data) {
    return {
      success: false,
      message: "Não foi possível carregar a ficha vinculada.",
    };
  }

  const availableGold = Number(data.character.treasure.gold || 0);
  if (totalGold > availableGold) {
    return {
      success: false,
      message: `O personagem não possui ouro suficiente. Disponível: ${availableGold.toFixed(2)} PO.`,
    };
  }

  const isMonster = data.character.sheetType === "monstro";
  const { inventory: baseInventory } = normalizeInventoryForSheet(
    data.inventory,
    isMonster,
  );
  let nextItems = [...baseInventory.items];

  for (const item of items) {
    nextItems = addOrStackBagItem(nextItems, asInventoryItem(item));
  }

  const nextInventory = {
    ...baseInventory,
    items: nextItems,
  };

  const nextCharacter = {
    ...data.character,
    treasure: {
      ...data.character.treasure,
      gold: Number((availableGold - totalGold).toFixed(2)),
    },
    encumbrance: {
      ...data.character.encumbrance,
      total: calculateInventoryEncumbranceTotal(nextInventory, {
        ...data.character.treasure,
        gold: Number((availableGold - totalGold).toFixed(2)),
      }),
    },
  };

  saveCharacterToStorage(nextCharacter, data.spells, nextInventory);

  return {
    success: true,
    characterName: data.character.name || "Personagem",
    remainingGold: nextCharacter.treasure.gold,
  };
}

export function useCharacterCartCheckout() {
  const searchParams = useSearchParams();
  const characterId = searchParams.get("characterId")?.trim() || "";
  const [linkedCharacter, setLinkedCharacter] =
    useState<LinkedCharacter | null>(null);

  const refreshLinkedCharacter = useCallback(() => {
    if (!characterId) {
      setLinkedCharacter(null);
      return;
    }

    const data = loadCharacterData(characterId);
    if (!data) {
      setLinkedCharacter(null);
      return;
    }

    setLinkedCharacter({
      id: data.character.id,
      name: data.character.name || "Personagem sem nome",
      availableGold: Number(data.character.treasure.gold || 0),
    });
  }, [characterId]);

  useEffect(() => {
    refreshLinkedCharacter();
  }, [refreshLinkedCharacter]);

  useEffect(() => {
    const handleStorageChange = () => refreshLinkedCharacter();

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("characters-updated", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("characters-updated", handleStorageChange);
    };
  }, [refreshLinkedCharacter]);

  const purchaseForLinkedCharacter = useCallback(
    (items: CartItem[], totalGold: number) => {
      if (!linkedCharacter) {
        toast.error(
          "Abra o mercado a partir de uma ficha para comprar para um personagem.",
        );
        return false;
      }

      if (items.length === 0) {
        toast.error("Seu carrinho está vazio.");
        return false;
      }

      const result = purchaseForCharacter(linkedCharacter.id, items, totalGold);
      if (!result.success) {
        toast.error(result.message);
        return false;
      }

      toast.success(
        `Compra aplicada em ${result.characterName}. Saldo: ${result.remainingGold.toFixed(2)} PO.`,
      );
      refreshLinkedCharacter();
      return true;
    },
    [linkedCharacter, refreshLinkedCharacter],
  );

  return {
    linkedCharacter,
    purchaseForLinkedCharacter,
  };
}
