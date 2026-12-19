import type { Monster } from "@/modules/compendium/use-monsters";
import type { Item } from "@/modules/itens/use-items";
import {
  type AbilityEntity,
  type ClassEntity,
  type CompendiumEntity,
  getSpellClasses,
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
    thumbnail?: string;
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
      thumbnail?: string;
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
    ...(entity.classification ? { classification: entity.classification } : {}),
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
  const primary = getSpellClasses(entity)[0];
  return {
    id: entity.id,
    name: entity.name,
    level: primary.level,
    shortDescription: entity.shortDescription,
    completeDescription: entity.completeDescription,
    type: primary.type,
  };
}

export function spellEntityToLegacySpells(entity: SpellEntity): LegacySpell[] {
  const classes = getSpellClasses(entity);
  return classes.map((cls, idx) => ({
    id: idx === 0 ? entity.id : `${entity.id}-${cls.type}-${cls.level}`,
    name: entity.name,
    level: cls.level,
    shortDescription: entity.shortDescription,
    completeDescription: entity.completeDescription,
    type: cls.type,
  }));
}

export function raceEntitiesToLegacyRaces(
  entities: CompendiumEntity[],
): LegacyRace[] {
  const allAbilities: AbilityEntity[] = [];
  const abilitiesById = new Map<string, AbilityEntity>();
  for (const entity of entities) {
    if (entity.category === "habilidades") {
      allAbilities.push(entity);
      abilitiesById.set(entity.id, entity);
      if (entity.originId) abilitiesById.set(entity.originId, entity);
    }
  }

  return entities
    .filter((entity): entity is RaceEntity => entity.category === "raças")
    .map((race) => {
      const raceSlug = slugify(race.name);
      const seenIds = new Set<string>();
      const collected: AbilityEntity[] = [];

      for (const traitId of race.traits) {
        const ability = abilitiesById.get(traitId);
        if (ability && !seenIds.has(ability.id)) {
          seenIds.add(ability.id);
          collected.push(ability);
        }
      }

      // Também inclui habilidades do Compendium cujo type corresponda à raça
      for (const ability of allAbilities) {
        if (seenIds.has(ability.id)) continue;
        const typeSlug = slugify(ability.type);
        if (typeSlug && typeSlug === raceSlug) {
          seenIds.add(ability.id);
          collected.push(ability);
        }
      }

      return {
        id: race.id,
        slug: raceSlug,
        name: race.name,
        languages: race.languages.join(", "),
        size: race.size,
        movement: race.movement,
        typicalClasses: race.typicalClasses,
        attributeMod: race.attributes,
        classMod: race.classMod,
        vision: race.vision,
        traits: collected.map((ability) => ({
          id: ability.id,
          title: ability.name,
          description:
            ability.completeDescription || ability.shortDescription || "",
          thumbnail: ability.thumbnail || "",
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function classEntitiesToLegacyClasses(
  entities: CompendiumEntity[],
): LegacyCharClass[] {
  const allAbilities: AbilityEntity[] = [];
  const abilitiesById = new Map<string, AbilityEntity>();
  for (const entity of entities) {
    if (entity.category === "habilidades") {
      allAbilities.push(entity);
      abilitiesById.set(entity.id, entity);
      if (entity.originId) abilitiesById.set(entity.originId, entity);
    }
  }

  return entities
    .filter((entity): entity is ClassEntity => entity.category === "classes")
    .map((cls) => {
      const classSlug = slugify(cls.name);
      const seenIds = new Set<string>();
      const abilitiesByLevel = new Map<number, AbilityEntity[]>();

      const addAbility = (ability: AbilityEntity) => {
        if (seenIds.has(ability.id)) return;
        seenIds.add(ability.id);
        const levelMatch = ability.type.match(/-(\d+)$/);
        const levelNum = levelMatch ? Number.parseInt(levelMatch[1], 10) : 1;
        const list = abilitiesByLevel.get(levelNum) ?? [];
        list.push(ability);
        abilitiesByLevel.set(levelNum, list);
      };

      for (const traitId of cls.traits) {
        const ability = abilitiesById.get(traitId);
        if (ability) addAbility(ability);
      }

      // Também inclui habilidades criadas no Compendium com type "<classe>" ou "<classe>-<nivel>"
      for (const ability of allAbilities) {
        if (seenIds.has(ability.id)) continue;
        const rawTypeBase = ability.type.replace(/-\d+$/, "").trim();
        const typeSlug = slugify(rawTypeBase);
        if (typeSlug && typeSlug === classSlug) {
          addAbility(ability);
        }
      }

      const baseLevels =
        cls.levels.length > 0
          ? cls.levels
          : Array.from(abilitiesByLevel.keys())
              .sort((a, b) => a - b)
              .map((lvl) => ({
                level: lvl,
                newHP: cls.hitDice || "",
                attackBonus: 0,
                experience: 0,
              }));

      return {
        id: cls.id,
        slug: classSlug,
        name: cls.name,
        hitDice: cls.hitDice,
        disposition: cls.disposition,
        primaryAttribute: cls.primaryAttribute,
        armas: cls.weapons,
        armaduras: cls.armor,
        levels: baseLevels.map((lvl) => ({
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
            thumbnail: ab.thumbnail || "",
          })),
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
