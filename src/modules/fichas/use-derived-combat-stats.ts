"use client";

import { useEffect, useMemo } from "react";
import { useCompendiumRacesAndClasses } from "@/modules/compendium-v2/data/use-compendium-catalog";
import {
  calculateDynamicAc,
  calculateDynamicBa,
  calculateDynamicSpeed,
  getEncumbranceLevel,
} from "./combat-stats-utils";
import {
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
} from "./inventory-utils";
import { saveCharacter, useCharacterStore } from "./stores/character";
import { useInventoryStore } from "./stores/inventory";

/**
 * Calcula CA, BA, Velocidade e Carga dinamicamente a partir dos atributos,
 * classe/nível, itens equipados e carga atual — e mantém os campos de resumo
 * (`ac.main`, `stats.bth`, `stats.speed`) sincronizados para fichas de Personagem/NPC.
 */
export function useDerivedCombatStats() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const inventory = useInventoryStore();
  const { classes: charClasses } = useCompendiumRacesAndClasses();

  const encumbranceTotal = useMemo(
    () => calculateInventoryEncumbranceTotal(inventory, character.treasure),
    [inventory, character.treasure],
  );

  const encumbranceBreakdown = useMemo(
    () => calculateEncumbranceBreakdown(character, inventory.items),
    [character, inventory.items],
  );

  const encumbranceLevel = getEncumbranceLevel(
    encumbranceTotal,
    encumbranceBreakdown.rating,
    encumbranceBreakdown.enc3x,
  );

  const ac = useMemo(
    () => calculateDynamicAc(character, inventory.items, encumbranceLevel),
    [character, inventory.items, encumbranceLevel],
  );

  const ba = useMemo(
    () => calculateDynamicBa(character, charClasses),
    [character, charClasses],
  );

  const speed = useMemo(
    () => calculateDynamicSpeed(character, encumbranceLevel),
    [character, encumbranceLevel],
  );

  // Mantém os valores calculados sincronizados no store e no resumo de /fichas
  useEffect(() => {
    if (!character.id || character.sheetType === "monstro") return;

    const acChanged = character.ac.main !== ac.total;
    const baChanged = character.stats.bth !== ba.total;
    const speedChanged = character.stats.speed !== speed.combined;
    const needsSpeedBaseInit =
      speedChanged &&
      (character.stats.speedBaseFt === undefined ||
        character.stats.speedBaseFt === null);

    if (!acChanged && !baChanged && !speedChanged) return;

    const current = useCharacterStore.getState();
    updateCharacter({
      ...(acChanged ? { ac: { ...current.ac, main: ac.total } } : {}),
      ...(baChanged || speedChanged
        ? {
            stats: {
              ...current.stats,
              ...(baChanged ? { bth: ba.total } : {}),
              ...(speedChanged ? { speed: speed.combined } : {}),
              ...(needsSpeedBaseInit ? { speedBaseFt: speed.baseFt } : {}),
            },
          }
        : {}),
    });
    saveCharacter();
  }, [
    character.id,
    character.sheetType,
    character.ac.main,
    character.stats.bth,
    character.stats.speed,
    character.stats.speedBaseFt,
    ac.total,
    ba.total,
    speed.combined,
    speed.baseFt,
    updateCharacter,
  ]);

  return {
    ac,
    ba,
    speed,
    encumbrance: {
      total: encumbranceTotal,
      breakdown: encumbranceBreakdown,
      level: encumbranceLevel,
    },
  };
}
