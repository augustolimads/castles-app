import {
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
} from "./inventory-utils";
import { useCharacterStore } from "./stores/character";
import { useInventoryStore } from "./stores/inventory";

export function setAttributeMod(value: number) {
  const scoreValue = Number(value);
  if (scoreValue === 1) {
    return "-4";
  }
  if (scoreValue >= 2 && scoreValue <= 3) {
    return "-3";
  }
  if (scoreValue >= 4 && scoreValue <= 5) {
    return "-2";
  }
  if (scoreValue >= 6 && scoreValue <= 8) {
    return "-1";
  }
  if (scoreValue >= 9 && scoreValue <= 12) {
    return "+0";
  }
  if (scoreValue >= 13 && scoreValue <= 15) {
    return "+1";
  }
  if (scoreValue >= 16 && scoreValue <= 17) {
    return "+2";
  }
  if (scoreValue >= 18) {
    return "+3";
  }
  return "0";
}

export type TAttr = "str" | "dex" | "con" | "int" | "wis" | "cha";

export function updateAttr(id: TAttr, newValue: string) {
  if (
    id === "str" ||
    id === "dex" ||
    id === "con" ||
    id === "int" ||
    id === "wis" ||
    id === "cha"
  ) {
    const character = useCharacterStore.getState();
    useCharacterStore.getState().updateCharacter({
      attr: {
        ...character.attr,
        [id]: {
          ...character.attr[id],
          value: Number.parseInt(newValue),
        },
      },
    });

    updateEncumbraceRating();
  }
}

export function updateEncumbraceRating() {
  const character = useCharacterStore.getState();
  const inventory = useInventoryStore.getState();
  const breakdown = calculateEncumbranceBreakdown(character, inventory.items);
  const total = calculateInventoryEncumbranceTotal(
    inventory,
    character.treasure,
  );

  useCharacterStore.getState().updateCharacter({
    encumbrance: {
      ...character.encumbrance,
      total,
      rating: breakdown.rating,
      enc3x: breakdown.enc3x,
    },
  });
}
