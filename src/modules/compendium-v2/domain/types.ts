import type { ItemClassification } from "@/modules/fichas/types";
import type { TaleSpireMiniData } from "@/modules/talespire/types";

export const COMPENDIUM_CATEGORIES = [
  "regras",
  "raças",
  "classes",
  "habilidades",
  "feitiços",
  "itens",
  "monstros",
  "listas",
] as const;

export type CompendiumCategory = (typeof COMPENDIUM_CATEGORIES)[number];

export const COMPENDIUM_CATEGORY_LABELS: Record<CompendiumCategory, string> = {
  regras: "Regras",
  raças: "Raças",
  classes: "Classes",
  habilidades: "Habilidades",
  feitiços: "Feitiços",
  itens: "Itens",
  monstros: "Monstros",
  listas: "Listas",
};

export const COMPENDIUM_ID_PREFIX: Record<CompendiumCategory, string> = {
  regras: "rule",
  itens: "item",
  feitiços: "spell",
  raças: "race",
  habilidades: "ability",
  monstros: "monster",
  classes: "class",
  listas: "list",
};

export const ITEM_TYPES = [
  "alojamento",
  "equipamento",
  "armadura",
  "arma",
  "transporte",
  "roupas",
  "provisoes",
  "municao",
  "distancia",
  "elmo",
  "escudo",
  "estabulo",
  "tesouro",
] as const;

export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  alojamento: "Alojamentos",
  arma: "Armas",
  armadura: "Armaduras",
  distancia: "Armas de projétil",
  elmo: "Elmos",
  equipamento: "Equipamentos",
  escudo: "Escudos",
  estabulo: "Estábulos",
  municao: "Munição",
  provisoes: "Provisões",
  roupas: "Roupas",
  tesouro: "Tesouros",
  transporte: "Transporte",
};

export const SPELL_TYPES = [
  "clerigo",
  "druida",
  "mago",
  "ilusionista",
] as const;

export type SpellType = (typeof SPELL_TYPES)[number];

export const SPELL_TYPE_LABELS: Record<SpellType, string> = {
  clerigo: "Clérigo",
  druida: "Druida",
  mago: "Mago",
  ilusionista: "Ilusionista",
};

export const SAVING_THROWS = ["mental", "físico"] as const;
export type SavingThrowType = (typeof SAVING_THROWS)[number];

export interface BaseCompendiumEntity {
  id: string;
  category: CompendiumCategory;
  dmScreen: boolean;
  name: string;
  shortDescription: string;
  tags: string[];
  thumbnail: string;
  completeDescription: string;
  scope: "global" | "user";
  originId?: string | null;
  isModified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RuleEntity extends BaseCompendiumEntity {
  category: "regras";
}

export interface ItemEntity extends BaseCompendiumEntity {
  category: "itens";
  type: string;
  effect: string;
  gold: number;
  ev: number | null;
  classification?: ItemClassification;
}

export interface SpellClassLevel {
  type: SpellType;
  level: number;
}

export interface SpellEntity extends BaseCompendiumEntity {
  category: "feitiços";
  /** Nível primário (derivado de classes[0].level para compatibilidade) */
  level: number;
  /** Classe primária (derivada de classes[0].type para compatibilidade) */
  type: SpellType;
  /** Todas as classes conjuradoras e níveis em que este feitiço está disponível */
  classes: SpellClassLevel[];
}

export interface RaceEntity extends BaseCompendiumEntity {
  category: "raças";
  attributes: string;
  languages: string[];
  size: string;
  movement: string;
  typicalClasses: string;
  classMod: string;
  vision: string;
  traits: string[];
}

export interface AbilityEntity extends BaseCompendiumEntity {
  category: "habilidades";
  type: string;
}

export interface MonsterEntity extends BaseCompendiumEntity {
  category: "monstros";
  level: number;
  ac: number;
  hp: number;
  mr: number;
  savingThrow: SavingThrowType;
  inteligencia: string;
  movement: string;
  disposition: string;
  sanity: string;
  weather: string;
  biome: string;
  xp: string;
  treasure: string;
  quantity: string;
  traits: string[];
  taleSpireMini?: TaleSpireMiniData;
}

export interface ClassLevel {
  level: number;
  newHP: string;
  attackBonus: number;
  experience: number;
}

export interface ClassEntity extends BaseCompendiumEntity {
  category: "classes";
  hitDice: string;
  disposition: string;
  primaryAttribute: string;
  weapons: string;
  armor: string;
  levels: ClassLevel[];
  traits: string[];
}

export interface ListEntity extends BaseCompendiumEntity {
  category: "listas";
  listTag: string;
}

export type CompendiumEntity =
  | RuleEntity
  | ItemEntity
  | SpellEntity
  | RaceEntity
  | AbilityEntity
  | MonsterEntity
  | ClassEntity
  | ListEntity;

export interface ListSummaryStats {
  totalEv: number;
  totalGold: number;
  totalItems: number;
}

export type CompendiumListItem = CompendiumEntity & {
  listStats?: ListSummaryStats;
};

export interface CompendiumDetailResponse {
  entry: CompendiumEntity;
  resolvedTraits?: AbilityEntity[];
  listMembers?: CompendiumEntity[];
  listStats?: ListSummaryStats;
}

export interface CompendiumListResponse {
  items: CompendiumListItem[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type CompendiumUpsertInput = DistributiveOmit<
  CompendiumEntity,
  "id" | "scope" | "originId" | "isModified" | "createdAt" | "updatedAt"
> & {
  id?: string;
  targetScope?: "global" | "user";
};

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function generateEntityId(
  category: CompendiumCategory,
  name: string,
  shortId?: string,
): string {
  const prefix = COMPENDIUM_ID_PREFIX[category];
  const slug = slugify(name) || "sem-nome";
  const suffix =
    shortId ??
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10));
  return `${prefix}-${slug}-${suffix}`;
}

export function isCompendiumCategory(
  value: string,
): value is CompendiumCategory {
  return COMPENDIUM_CATEGORIES.includes(value as CompendiumCategory);
}

export function isSpellType(value: string): value is SpellType {
  return SPELL_TYPES.includes(value as SpellType);
}

export function normalizeSpellType(value: unknown): SpellType | null {
  if (typeof value !== "string") return null;
  const norm = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (norm === "clerigo") return "clerigo";
  if (norm === "druida") return "druida";
  if (norm === "mago") return "mago";
  if (norm === "ilusionista") return "ilusionista";
  return null;
}

export function normalizeSpellClasses(
  rawClasses: unknown,
  fallbackType?: unknown,
  fallbackLevel?: unknown,
): SpellClassLevel[] {
  const byType = new Map<SpellType, number>();

  if (Array.isArray(rawClasses)) {
    for (const item of rawClasses) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const type = normalizeSpellType(record.type);
      if (!type) continue;
      const rawLvl =
        typeof record.level === "number"
          ? record.level
          : typeof record.level === "string"
            ? Number.parseInt(record.level, 10)
            : 0;
      const level = Number.isFinite(rawLvl)
        ? Math.max(0, Math.min(9, Math.round(rawLvl)))
        : 0;
      if (!byType.has(type)) {
        byType.set(type, level);
      }
    }
  }

  if (byType.size === 0) {
    const type = normalizeSpellType(fallbackType) ?? "mago";
    const rawLvl =
      typeof fallbackLevel === "number"
        ? fallbackLevel
        : typeof fallbackLevel === "string"
          ? Number.parseInt(fallbackLevel, 10)
          : 0;
    const level = Number.isFinite(rawLvl)
      ? Math.max(0, Math.min(9, Math.round(rawLvl)))
      : 0;
    byType.set(type, level);
  }

  return Array.from(byType.entries()).map(([type, level]) => ({ type, level }));
}

export function getSpellClasses(
  entity: Pick<SpellEntity, "type" | "level" | "classes">,
): SpellClassLevel[] {
  if (Array.isArray(entity.classes) && entity.classes.length > 0) {
    return entity.classes;
  }
  return [{ type: entity.type, level: entity.level }];
}

export function normalizeTag(tag: string): string {
  return `${tag}`.trim().toLowerCase();
}

export function parseTagsInput(value: string): string[] {
  return value
    .split(",")
    .map((tag) => normalizeTag(tag))
    .filter(Boolean)
    .filter((tag, index, list) => list.indexOf(tag) === index);
}

export function normalizeTags(tags?: string[] | null): string[] {
  if (!Array.isArray(tags)) return [];

  return tags
    .map((tag) => normalizeTag(tag))
    .filter(Boolean)
    .filter((tag, index, list) => list.indexOf(tag) === index);
}

export function parseListInput(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item, index, list) => list.indexOf(item) === index);
}

export function resolveThumbnailSrc(thumbnail?: string | null): string | null {
  const value = thumbnail?.trim();
  if (!value || value === "undefined") return null;
  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("/")
  ) {
    return value;
  }
  return `/icons/${value}.webp`;
}

export function computeListStats(
  entities: CompendiumEntity[],
): ListSummaryStats {
  let totalEv = 0;
  let totalGold = 0;

  for (const entity of entities) {
    if (entity.category === "itens") {
      if (typeof entity.ev === "number" && !Number.isNaN(entity.ev)) {
        totalEv += entity.ev;
      }
      if (typeof entity.gold === "number" && !Number.isNaN(entity.gold)) {
        totalGold += entity.gold;
      }
    }
  }

  return {
    totalEv: Number(totalEv.toFixed(2)),
    totalGold: Number(totalGold.toFixed(2)),
    totalItems: entities.length,
  };
}
