import type { Monster } from "@/modules/compendium/use-monsters";
import type { Item } from "@/modules/itens/use-items";
import {
  type AbilityEntity,
  type ClassEntity,
  type CompendiumEntity,
  type ItemEntity,
  type MonsterEntity,
  type RaceEntity,
  resolveThumbnailSrc,
  type SpellEntity,
  slugify,
} from "../domain/types";

export interface StoreItem extends Item {
  tagList: string[];
  thumbnail?: string;
  isModified?: boolean;
  scope?: "global" | "user";
  shortDescription?: string;
}

export interface LegacySpell {
  id: string;
  name: string;
  level: number;
  shortDescription: string;
  completeDescription: string;
  type: "mago" | "clerigo" | "druida" | "ilusionista";
}

export interface LegacyRace {
  id: string;
  slug: string;
  name: string;
  languages: string;
  size: string;
  movement: string;
  typicalClasses: string;
  attributeMod: string;
  classMod: string;
  vision: string;
  traits: {
    id: string;
    title: string;
    description: string;
  }[];
}

export interface LegacyCharClass {
  id: string;
  slug: string;
  name: string;
  hitDice: string;
  disposition: string;
  primaryAttribute: string;
  armas: string;
  armaduras: string;
  levels: {
    level: number;
    hp: string;
    attackBonus: string;
    experience: number;
    abilities: {
      id: string;
      name: string;
      description: string;
      check: string;
    }[];
  }[];
}

function extractIconName(thumbnail?: string): string {
  if (!thumbnail) return "torch";
  if (
    thumbnail.startsWith("/new-icons/") ||
    thumbnail.startsWith("http://") ||
    thumbnail.startsWith("https://")
  ) {
    return thumbnail;
  }
  const match = thumbnail.match(/\/icons\/([^/.]+)\.\w+$/);
  if (match) return match[1];
  if (!thumbnail.startsWith("/")) {
    return thumbnail;
  }
  return thumbnail;
}

export function itemEntityToStoreItem(entity: ItemEntity): StoreItem {
  const resolvedThumb = resolveThumbnailSrc(entity.thumbnail) ?? "";
  return {
    id: entity.id,
    type: entity.type,
    name: entity.name,
    gold: entity.gold,
    ev: entity.ev,
    obs: entity.shortDescription,
    effect: entity.effect,
    proficience: [],
    icon: extractIconName(entity.thumbnail),
    tags: entity.tags.join(", "),
    image: resolvedThumb,
    tagList: entity.tags,
    thumbnail: resolvedThumb,
    isModified: entity.isModified,
    scope: entity.scope,
    shortDescription: entity.shortDescription,
  };
}

export function monsterEntityToLegacyMonster(entity: MonsterEntity): Monster {
  return {
    id: entity.id,
    nome: entity.name,
    nivel: String(entity.level),
    pv: String(entity.hp),
    numero: entity.quantity,
    ca: String(entity.ac),
    rm: String(entity.mr),
    tamanho: entity.shortDescription || "-",
    jp: entity.savingThrow === "mental" ? "Mental" : "Físico",
    inteligencia: entity.inteligencia,
    movimento: entity.movement,
    disposicao: entity.disposition,
    sanidade: entity.sanity,
    clima: entity.weather,
    ataques: entity.shortDescription || "-",
    bioma: entity.biome,
    xp: entity.xp,
    tesouros: entity.treasure,
    habilidades: entity.tags.join(", "),
    pag: "-",
    bloco: 1,
  };
}

export function spellEntityToLegacySpell(entity: SpellEntity): LegacySpell {
  return {
    id: entity.id,
    name: entity.name,
    level: entity.level,
    shortDescription: entity.shortDescription,
    completeDescription: entity.completeDescription,
    type: entity.type,
  };
}

export function raceEntitiesToLegacyRaces(
  entities: CompendiumEntity[],
): LegacyRace[] {
  const abilitiesById = new Map<string, AbilityEntity>();
  for (const entity of entities) {
    if (entity.category === "habilidades") {
      abilitiesById.set(entity.id, entity);
      if (entity.originId) abilitiesById.set(entity.originId, entity);
    }
  }

  return entities
    .filter((entity): entity is RaceEntity => entity.category === "raças")
    .map((race) => ({
      id: race.id,
      slug: slugify(race.name),
      name: race.name,
      languages: race.languages.join(", "),
      size: race.size,
      movement: race.movement,
      typicalClasses: race.typicalClasses,
      attributeMod: race.attributes,
      classMod: race.classMod,
      vision: race.vision,
      traits: race.traits
        .map((traitId) => abilitiesById.get(traitId))
        .filter((ability): ability is AbilityEntity => Boolean(ability))
        .map((ability) => ({
          id: ability.id,
          title: ability.name,
          description:
            ability.completeDescription || ability.shortDescription || "",
        })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function classEntitiesToLegacyClasses(
  entities: CompendiumEntity[],
): LegacyCharClass[] {
  const abilitiesById = new Map<string, AbilityEntity>();
  for (const entity of entities) {
    if (entity.category === "habilidades") {
      abilitiesById.set(entity.id, entity);
      if (entity.originId) abilitiesById.set(entity.originId, entity);
    }
  }

  return entities
    .filter((entity): entity is ClassEntity => entity.category === "classes")
    .map((cls) => {
      const abilitiesByLevel = new Map<number, AbilityEntity[]>();
      for (const traitId of cls.traits) {
        const ability = abilitiesById.get(traitId);
        if (!ability) continue;
        const levelMatch = ability.type.match(/-(\d+)$/);
        const levelNum = levelMatch ? Number.parseInt(levelMatch[1], 10) : 1;
        const list = abilitiesByLevel.get(levelNum) ?? [];
        list.push(ability);
        abilitiesByLevel.set(levelNum, list);
      }

      return {
        id: cls.id,
        slug: slugify(cls.name),
        name: cls.name,
        hitDice: cls.hitDice,
        disposition: cls.disposition,
        primaryAttribute: cls.primaryAttribute,
        armas: cls.weapons,
        armaduras: cls.armor,
        levels: cls.levels.map((lvl) => ({
          level: lvl.level,
          hp: lvl.newHP,
          attackBonus:
            lvl.attackBonus >= 0
              ? `+${lvl.attackBonus}`
              : String(lvl.attackBonus),
          experience: lvl.experience,
          abilities: (abilitiesByLevel.get(lvl.level) ?? []).map((ab) => ({
            id: ab.id,
            name: ab.name,
            description: ab.completeDescription || ab.shortDescription || "",
            check: ab.shortDescription || "-",
          })),
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
