"use client";

import { v4 as uuidv4 } from "uuid";
import { syncedLocalStorage } from "@/lib/sync";
import {
  type AbilityEntity,
  type MonsterEntity,
  resolveThumbnailSrc,
} from "@/modules/compendium-v2/domain/types";
import { getActiveMiniBoardAssetId } from "@/modules/talespire/talespire-creatures-utils";
import { buildMonsterWeaponsFromCompendium } from "./monster-attacks-parser";
import {
  createNewCharacter,
  DEFAULT_CHARACTER_PORTRAIT,
  DEFAULT_MONSTER_STATS,
  saveCharacterToStorage,
} from "./stores/character";
import type {
  CharacterAbility,
  CharacterSheet,
  CharacterState,
  MonsterSheetStats,
} from "./types";
import { assignSheetToDefaultGroup } from "./use-sheet-groups";

const SHEETS_STORAGE_KEY = "castles-character-sheets";
const SHEETS_UPDATED_EVENT = "sheets-updated";

export interface CreateMonsterSheetOptions {
  /** Monstro do Compêndio usado como modelo (opcional; se omitido, cria um monstro em branco) */
  monster?: MonsterEntity;
  /** Habilidades resolvidas do Compêndio para pré-popular as habilidades da ficha */
  resolvedTraits?: AbilityEntity[];
  /** Nome customizado (sobrescreve o nome do monstro do Compêndio) */
  customName?: string;
}

/**
 * Monta o objeto CharacterState de uma ficha de monstro a partir de um MonsterEntity (ou em branco).
 * Função pura (fácil de testar).
 */
export function buildMonsterCharacterState(
  id: string,
  options: CreateMonsterSheetOptions = {},
): CharacterState {
  const { monster, resolvedTraits = [], customName } = options;

  const resolvedName =
    customName?.trim() || monster?.name?.trim() || "Novo Monstro";
  const resolvedPortrait =
    resolveThumbnailSrc(monster?.thumbnail) || DEFAULT_CHARACTER_PORTRAIT;
  const maxHp = Math.max(1, Number(monster?.hp) || 6);
  const acMain = Number(monster?.ac) || 12;
  const level = Number(monster?.level) || 1;

  const monsterStats: MonsterSheetStats = {
    ...DEFAULT_MONSTER_STATS,
    sourceMonsterId: monster?.id,
    shortDescription: monster?.shortDescription ?? "",
    level,
    mr: Number(monster?.mr) || 0,
    savingThrow: monster?.savingThrow === "mental" ? "mental" : "físico",
    inteligencia: monster?.inteligencia ?? "",
    sanity: monster?.sanity ?? "",
    weather: monster?.weather ?? "",
    biome: monster?.biome ?? "",
    xp: monster?.xp ?? "",
    treasure: monster?.treasure ?? "",
    quantity: monster?.quantity ?? "",
  };

  const abilities: CharacterAbility[] = resolvedTraits.map((trait) => ({
    id: uuidv4(),
    title: trait.name,
    description:
      trait.completeDescription?.trim() || trait.shortDescription?.trim() || "",
    origin: trait.type || resolvedName,
    icon: resolveThumbnailSrc(trait.thumbnail) ?? undefined,
  }));

  const inheritedMini = monster?.taleSpireMini
    ? {
        ...monster.taleSpireMini,
        // Padrão em monstros: clonável (isUnique = false) para invocar múltiplos no TaleSpire
        isUnique: false,
      }
    : undefined;

  const base = createNewCharacter({
    id,
    name: resolvedName,
    race: monster?.biome || "",
    charClass: "Monstro",
    level,
    portrait: resolvedPortrait,
  });

  return {
    ...base,
    sheetType: "monstro",
    ac: {
      head: 0,
      main: acMain,
    },
    hp: {
      current: maxHp,
      max: maxHp,
      temp: 0,
    },
    stats: {
      ...base.stats,
      speed: monster?.movement || "30ft",
      bth: level,
    },
    info: {
      ...base.info,
      charClass: "Monstro",
      disposition: monster?.disposition || "",
      level,
    },
    abilities,
    notes: monster?.completeDescription?.trim() || "",
    monster: monsterStats,
    taleSpireMini: inheritedMini,
  };
}

/**
 * Cria, persiste e registra na lista de fichas uma nova Ficha de Monstro editável.
 * Retorna o ID da ficha criada para navegação imediata (/fichas/[id]).
 */
export function createMonsterSheetFromCompendium(
  options: CreateMonsterSheetOptions = {},
): string {
  const id = `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  const character = buildMonsterCharacterState(id, options);

  const newSheet: CharacterSheet = {
    id,
    type: "monstro",
    portrait: character.portrait,
    name: character.name,
    race: character.monster?.biome || "",
    class: "Monstro",
    level: character.monster?.level ?? 1,
    ac: character.ac.main,
    hpCurrent: character.hp.current,
    hpMax: character.hp.max,
    hpTemp: character.hp.temp,
    speed: character.stats.speed,
    createdAt: Date.now(),
    hasTaleSpireMini: Boolean(character.taleSpireMini?.blueprintUrl),
    taleSpireMiniAssetId: getActiveMiniBoardAssetId(character.taleSpireMini),
  };

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(SHEETS_STORAGE_KEY);
      const currentSheets: CharacterSheet[] = stored ? JSON.parse(stored) : [];
      syncedLocalStorage.setItem(
        SHEETS_STORAGE_KEY,
        JSON.stringify([...currentSheets, newSheet]),
      );
      window.dispatchEvent(new Event(SHEETS_UPDATED_EVENT));
      window.dispatchEvent(new Event("storage"));
    } catch (error) {
      console.error("Erro ao registrar ficha de monstro:", error);
    }

    assignSheetToDefaultGroup(id);
  }

  const parsedWeapons = buildMonsterWeaponsFromCompendium(options.monster);

  saveCharacterToStorage(
    character,
    {
      level: {
        lv0: 0,
        lv1: 0,
        lv2: 0,
        lv3: 0,
        lv4: 0,
        lv5: 0,
        lv6: 0,
        lv7: 0,
        lv8: 0,
        lv9: 0,
      },
      known: [],
    },
    {
      weapons: parsedWeapons,
      equipments: [],
      items: [],
    },
  );

  return id;
}
