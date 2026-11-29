import { unstable_cache } from "next/cache";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { ServerAuthUser } from "@/lib/firebase/server-auth";
import {
  type AbilityEntity,
  type ClassEntity,
  type ClassLevel,
  type CompendiumCategory,
  type CompendiumDetailResponse,
  type CompendiumEntity,
  type CompendiumListItem,
  type CompendiumListResponse,
  type CompendiumUpsertInput,
  computeListStats,
  generateEntityId,
  type ItemEntity,
  isCompendiumCategory,
  isSpellType,
  type ListEntity,
  type MonsterEntity,
  normalizeTag,
  normalizeTags,
  type RaceEntity,
  type RuleEntity,
  type SpellEntity,
  slugify,
} from "../domain/types";

export const GLOBAL_COLLECTION = "compendiumGlobal";
export const USER_COMPENDIUM_SUBCOLLECTION = "compendium";

export type CompendiumListSort =
  | "updated_desc"
  | "name_asc"
  | "name_desc"
  | "category_asc"
  | "category_desc";

export interface ListQuery {
  page: number;
  perPage: number;
  search?: string;
  category?: CompendiumCategory;
  tags?: string[];
  listTag?: string;
  dmScreen?: boolean;
  itemType?: string;
  spellType?: string;
  abilityType?: string;
  scope?: "global" | "user";
  sort?: CompendiumListSort;
}

function getGlobalCollection() {
  return getAdminDb().collection(GLOBAL_COLLECTION);
}

function getUserCollection(userId: string) {
  return getAdminDb()
    .collection("users")
    .doc(userId)
    .collection(USER_COMPENDIUM_SUBCOLLECTION);
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizeLevels(value: unknown): ClassLevel[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object"),
    )
    .map((item, index) => ({
      level: Math.max(1, Math.min(24, toNumber(item.level, index + 1))),
      newHP: String(item.newHP ?? ""),
      attackBonus: toNumber(item.attackBonus, 0),
      experience: toNumber(item.experience, 0),
    }))
    .sort((a, b) => a.level - b.level);
}

export function sanitizeEntityDocument(
  id: string,
  raw: Record<string, unknown>,
  scope: "global" | "user",
): CompendiumEntity | null {
  const category = String(raw.category ?? "");
  if (!isCompendiumCategory(category)) return null;

  const nowIso = new Date(0).toISOString();
  const base = {
    id,
    category,
    dmScreen: Boolean(raw.dmScreen),
    name: String(raw.name ?? ""),
    shortDescription: String(raw.shortDescription ?? ""),
    tags: normalizeTags(Array.isArray(raw.tags) ? (raw.tags as string[]) : []),
    thumbnail: String(raw.thumbnail ?? ""),
    completeDescription: String(raw.completeDescription ?? ""),
    scope,
    originId:
      typeof raw.originId === "string" && raw.originId.trim()
        ? raw.originId.trim()
        : null,
    isModified: Boolean(raw.isModified || raw.originId),
    createdAt: String(raw.createdAt ?? nowIso),
    updatedAt: String(raw.updatedAt ?? raw.createdAt ?? nowIso),
  };

  switch (category) {
    case "regras":
      return { ...base, category: "regras" } satisfies RuleEntity;
    case "itens":
      return {
        ...base,
        category: "itens",
        type: String(raw.type ?? "equipamento"),
        effect: String(raw.effect ?? ""),
        gold: toNumber(raw.gold, 0),
        ev: toNullableNumber(raw.ev),
      } satisfies ItemEntity;
    case "feitiços": {
      const rawType = String(raw.type ?? "mago");
      return {
        ...base,
        category: "feitiços",
        level: Math.max(0, Math.min(9, toNumber(raw.level, 0))),
        type: isSpellType(rawType) ? rawType : "mago",
      } satisfies SpellEntity;
    }
    case "raças":
      return {
        ...base,
        category: "raças",
        attributes: String(raw.attributes ?? ""),
        languages: toStringArray(raw.languages),
        size: String(raw.size ?? ""),
        movement: String(raw.movement ?? ""),
        typicalClasses: String(raw.typicalClasses ?? ""),
        classMod: String(raw.classMod ?? ""),
        vision: String(raw.vision ?? ""),
        traits: toStringArray(raw.traits),
      } satisfies RaceEntity;
    case "habilidades":
      return {
        ...base,
        category: "habilidades",
        type: String(raw.type ?? ""),
      } satisfies AbilityEntity;
    case "monstros":
      return {
        ...base,
        category: "monstros",
        level: toNumber(raw.level, 0),
        ac: toNumber(raw.ac, 10),
        hp: toNumber(raw.hp, 1),
        mr: toNumber(raw.mr, 0),
        savingThrow: raw.savingThrow === "mental" ? "mental" : "físico",
        inteligencia: String(raw.inteligencia ?? ""),
        movement: String(raw.movement ?? ""),
        disposition: String(raw.disposition ?? ""),
        sanity: String(raw.sanity ?? ""),
        weather: String(raw.weather ?? ""),
        biome: String(raw.biome ?? ""),
        xp: String(raw.xp ?? ""),
        treasure: String(raw.treasure ?? ""),
        quantity: String(raw.quantity ?? ""),
        traits: toStringArray(raw.traits),
      } satisfies MonsterEntity;
    case "classes":
      return {
        ...base,
        category: "classes",
        hitDice: String(raw.hitDice ?? ""),
        disposition: String(raw.disposition ?? ""),
        primaryAttribute: String(raw.primaryAttribute ?? ""),
        weapons: String(raw.weapons ?? ""),
        armor: String(raw.armor ?? ""),
        levels: normalizeLevels(raw.levels),
        traits: toStringArray(raw.traits),
      } satisfies ClassEntity;
    case "listas": {
      const listTag = normalizeTag(
        String(raw.listTag ?? "") || slugify(base.name) || base.name,
      );
      return {
        ...base,
        category: "listas",
        listTag,
      } satisfies ListEntity;
    }
  }
}

async function fetchGlobalEntriesRaw(): Promise<CompendiumEntity[]> {
  if (!isFirebaseAdminConfigured()) return [];
  const snapshot = await getGlobalCollection().get();
  const entries: CompendiumEntity[] = [];
  for (const item of snapshot.docs) {
    const parsed = sanitizeEntityDocument(
      item.id,
      item.data() as Record<string, unknown>,
      "global",
    );
    if (parsed) entries.push(parsed);
  }
  return entries;
}

async function fetchUserEntriesRaw(
  userId: string,
): Promise<CompendiumEntity[]> {
  if (!isFirebaseAdminConfigured()) return [];
  const snapshot = await getUserCollection(userId).get();
  const entries: CompendiumEntity[] = [];
  for (const item of snapshot.docs) {
    const parsed = sanitizeEntityDocument(
      item.id,
      item.data() as Record<string, unknown>,
      "user",
    );
    if (parsed) entries.push(parsed);
  }
  return entries;
}

const getGlobalEntriesCached = unstable_cache(
  async () => fetchGlobalEntriesRaw(),
  ["compendium-v3-global-all"],
  {
    revalidate: 60,
    tags: ["compendium:global"],
  },
);

async function getUserEntriesCached(
  userId: string,
): Promise<CompendiumEntity[]> {
  const cached = unstable_cache(
    async () => fetchUserEntriesRaw(userId),
    ["compendium-v3-user-all", userId],
    {
      revalidate: 60,
      tags: [`compendium:user:${userId}`],
    },
  );
  return cached();
}

export function mergeGlobalAndUserEntries(
  globalEntries: CompendiumEntity[],
  userEntries: CompendiumEntity[],
): CompendiumEntity[] {
  const overrideByOriginId = new Map<string, CompendiumEntity>();
  const customUserEntries: CompendiumEntity[] = [];

  for (const entry of userEntries) {
    if (entry.originId) {
      overrideByOriginId.set(entry.originId, {
        ...entry,
        scope: "user",
        isModified: true,
      });
    } else {
      customUserEntries.push({
        ...entry,
        scope: "user",
        isModified: false,
      });
    }
  }

  const merged: CompendiumEntity[] = [];

  for (const globalEntry of globalEntries) {
    const override = overrideByOriginId.get(globalEntry.id);
    if (override) {
      merged.push(override);
    } else {
      merged.push({
        ...globalEntry,
        scope: "global",
        isModified: false,
      });
    }
  }

  for (const custom of customUserEntries) {
    merged.push(custom);
  }

  return merged;
}

export async function getCompendiumSyncSnapshot(
  userId?: string | null,
): Promise<{
  global: CompendiumEntity[];
  merged: CompendiumEntity[];
}> {
  const globalEntries = await getGlobalEntriesCached();
  if (!userId) {
    return { global: globalEntries, merged: globalEntries };
  }

  const userEntries = await getUserEntriesCached(userId);
  return {
    global: globalEntries,
    merged: mergeGlobalAndUserEntries(globalEntries, userEntries),
  };
}

export async function getAllMergedCompendiumEntries(
  userId?: string | null,
): Promise<CompendiumEntity[]> {
  const snapshot = await getCompendiumSyncSnapshot(userId);
  return snapshot.merged;
}

export async function listCompendiumEntries(
  userId: string | null | undefined,
  query: ListQuery,
): Promise<CompendiumListResponse> {
  const page = Math.max(1, query.page);
  const perPage = Math.min(Math.max(1, query.perPage), 500);
  const from = (page - 1) * perPage;

  const allMerged = await getAllMergedCompendiumEntries(userId);
  let entries = allMerged;

  if (query.category) {
    entries = entries.filter((entry) => entry.category === query.category);
  }

  if (query.dmScreen !== undefined) {
    entries = entries.filter((entry) => entry.dmScreen === query.dmScreen);
  }

  if (query.scope) {
    entries = entries.filter((entry) => entry.scope === query.scope);
  }

  if (query.itemType?.trim()) {
    const typeLower = query.itemType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "itens" && entry.type.toLowerCase() === typeLower,
    );
  }

  if (query.spellType?.trim()) {
    const typeLower = query.spellType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "feitiços" && entry.type.toLowerCase() === typeLower,
    );
  }

  if (query.abilityType?.trim()) {
    const typeLower = query.abilityType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "habilidades" &&
        entry.type.toLowerCase().includes(typeLower),
    );
  }

  if (query.listTag?.trim()) {
    const targetTag = normalizeTag(query.listTag);
    entries = entries.filter(
      (entry) => entry.category !== "listas" && entry.tags.includes(targetTag),
    );
  }

  const normalizedTags = normalizeTags(query.tags);
  if (normalizedTags.length > 0) {
    entries = entries.filter((entry) =>
      normalizedTags.every((tag) => entry.tags.includes(tag)),
    );
  }

  const searchLower = query.search?.trim().toLowerCase();
  if (searchLower) {
    entries = entries.filter(
      (entry) =>
        entry.name.toLowerCase().includes(searchLower) ||
        entry.shortDescription.toLowerCase().includes(searchLower) ||
        entry.tags.some((tag) => tag.includes(searchLower)),
    );
  }

  const sort = query.sort ?? "name_asc";
  entries = [...entries].sort((a, b) => {
    let primary = 0;
    if (sort === "name_asc") {
      primary = a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    } else if (sort === "name_desc") {
      primary = b.name.localeCompare(a.name, "pt-BR", { sensitivity: "base" });
    } else if (sort === "category_asc") {
      primary = a.category.localeCompare(b.category, "pt-BR", {
        sensitivity: "base",
      });
    } else if (sort === "category_desc") {
      primary = b.category.localeCompare(a.category, "pt-BR", {
        sensitivity: "base",
      });
    } else {
      primary = b.updatedAt.localeCompare(a.updatedAt);
    }

    if (primary !== 0) return primary;
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });

  const total = entries.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const paged = entries.slice(from, from + perPage);

  const nonListEntities = allMerged.filter(
    (entry) => entry.category !== "listas",
  );

  const items: CompendiumListItem[] = paged.map((entry) => {
    if (entry.category === "listas") {
      const members = nonListEntities.filter((candidate) =>
        candidate.tags.includes(entry.listTag),
      );
      return {
        ...entry,
        listStats: computeListStats(members),
      };
    }
    return entry;
  });

  return {
    items,
    page,
    perPage,
    total,
    totalPages,
  };
}

export async function getCompendiumEntryDetail(
  userId: string | null | undefined,
  id: string,
): Promise<CompendiumDetailResponse | null> {
  const allMerged = await getAllMergedCompendiumEntries(userId);
  const entry =
    allMerged.find((item) => item.id === id) ??
    allMerged.find((item) => item.originId === id) ??
    null;

  if (!entry) return null;

  if (entry.category === "listas") {
    const listMembers = allMerged
      .filter(
        (candidate) =>
          candidate.category !== "listas" &&
          candidate.tags.includes(entry.listTag),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );

    return {
      entry,
      listMembers,
      listStats: computeListStats(listMembers),
    };
  }

  if (
    entry.category === "raças" ||
    entry.category === "classes" ||
    entry.category === "monstros"
  ) {
    const abilitiesById = new Map<string, AbilityEntity>();
    const abilitiesByOriginId = new Map<string, AbilityEntity>();

    for (const item of allMerged) {
      if (item.category === "habilidades") {
        abilitiesById.set(item.id, item);
        if (item.originId) {
          abilitiesByOriginId.set(item.originId, item);
        }
      }
    }

    const resolvedTraits: AbilityEntity[] = [];
    for (const traitId of entry.traits) {
      const found =
        abilitiesById.get(traitId) ?? abilitiesByOriginId.get(traitId);
      if (found) resolvedTraits.push(found);
    }

    return {
      entry,
      resolvedTraits,
    };
  }

  return { entry };
}

function buildPersistablePayload(
  id: string,
  input: CompendiumUpsertInput,
  meta: {
    scope: "global" | "user";
    originId: string | null;
    isModified: boolean;
    createdAt: string;
    updatedAt: string;
  },
): CompendiumEntity {
  const raw = {
    ...input,
    ...meta,
  } as Record<string, unknown>;

  const sanitized = sanitizeEntityDocument(id, raw, meta.scope);
  if (!sanitized) {
    throw new Error(`Categoria inválida: ${String(input.category)}`);
  }
  return sanitized;
}

export async function createCompendiumEntry(
  user: ServerAuthUser,
  input: CompendiumUpsertInput,
): Promise<CompendiumEntity> {
  const nowIso = new Date().toISOString();
  const saveAsGlobal = user.isAdmin && input.targetScope === "global";
  const scope: "global" | "user" = saveAsGlobal ? "global" : "user";
  const clientId =
    typeof input.id === "string" && /^[a-z0-9-]{3,100}$/.test(input.id.trim())
      ? input.id.trim()
      : null;
  const id = clientId ?? generateEntityId(input.category, input.name);

  const entity = buildPersistablePayload(id, input, {
    scope,
    originId: null,
    isModified: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  if (saveAsGlobal) {
    await getGlobalCollection().doc(id).set(entity);
  } else {
    await getUserCollection(user.uid).doc(id).set(entity);
  }

  return entity;
}

export async function updateCompendiumEntry(
  user: ServerAuthUser,
  id: string,
  input: Partial<CompendiumUpsertInput>,
): Promise<CompendiumEntity | null> {
  const nowIso = new Date().toISOString();
  const userCol = getUserCollection(user.uid);
  const globalCol = getGlobalCollection();

  // 1. Verificar se já é documento próprio ou override do usuário
  const existingUserSnap = await userCol.doc(id).get();
  if (existingUserSnap.exists) {
    const current = sanitizeEntityDocument(
      existingUserSnap.id,
      existingUserSnap.data() as Record<string, unknown>,
      "user",
    );
    if (!current) return null;

    const mergedInput = {
      ...current,
      ...input,
      category: current.category,
    } as CompendiumUpsertInput;

    const nextEntity = buildPersistablePayload(current.id, mergedInput, {
      scope: "user",
      originId: current.originId ?? null,
      isModified: Boolean(current.originId),
      createdAt: current.createdAt,
      updatedAt: nowIso,
    });

    await userCol.doc(current.id).set(nextEntity);
    return nextEntity;
  }

  // 2. Verificar se é documento global
  const existingGlobalSnap = await globalCol.doc(id).get();
  if (!existingGlobalSnap.exists) {
    return null;
  }

  const currentGlobal = sanitizeEntityDocument(
    existingGlobalSnap.id,
    existingGlobalSnap.data() as Record<string, unknown>,
    "global",
  );
  if (!currentGlobal) return null;

  const mergedInput = {
    ...currentGlobal,
    ...input,
    category: currentGlobal.category,
  } as CompendiumUpsertInput;

  // 2a. Admin editando diretamente o item global (padrão para admin)
  if (user.isAdmin && input.targetScope !== "user") {
    const updatedGlobal = buildPersistablePayload(
      currentGlobal.id,
      mergedInput,
      {
        scope: "global",
        originId: null,
        isModified: false,
        createdAt: currentGlobal.createdAt,
        updatedAt: nowIso,
      },
    );

    await globalCol.doc(currentGlobal.id).set(updatedGlobal);
    return updatedGlobal;
  }

  // 2b. Usuário comum (ou admin optando por cópia pessoal): usar o mesmo ID do global
  // para manter URLs, traits[] e sincronização offline-first 100% estáveis.
  const overrideId = currentGlobal.id;
  const existingOverrideSnap = await userCol.doc(overrideId).get();
  const createdAt = existingOverrideSnap.exists
    ? String(existingOverrideSnap.data()?.createdAt ?? nowIso)
    : nowIso;

  const overrideEntity = buildPersistablePayload(overrideId, mergedInput, {
    scope: "user",
    originId: currentGlobal.id,
    isModified: true,
    createdAt,
    updatedAt: nowIso,
  });

  await userCol.doc(overrideId).set(overrideEntity);
  return overrideEntity;
}

export async function deleteCompendiumEntry(
  user: ServerAuthUser,
  id: string,
): Promise<{
  deleted: boolean;
  restoredOriginal: boolean;
  forbidden?: boolean;
  scope?: "global" | "user";
}> {
  const userCol = getUserCollection(user.uid);
  const existingUserSnap = await userCol.doc(id).get();

  if (existingUserSnap.exists) {
    const data = existingUserSnap.data();
    const restoredOriginal = Boolean(data?.originId);
    await userCol.doc(id).delete();
    return { deleted: true, restoredOriginal, scope: "user" };
  }

  const globalCol = getGlobalCollection();
  const existingGlobalSnap = await globalCol.doc(id).get();
  if (!existingGlobalSnap.exists) {
    return { deleted: false, restoredOriginal: false };
  }

  if (!user.isAdmin) {
    return { deleted: false, restoredOriginal: false, forbidden: true };
  }

  await globalCol.doc(id).delete();
  return { deleted: true, restoredOriginal: false, scope: "global" };
}

export async function toggleEntityListTag(
  user: ServerAuthUser,
  entityId: string,
  listTag: string,
  include: boolean,
): Promise<CompendiumEntity | null> {
  const detail = await getCompendiumEntryDetail(user.uid, entityId);
  if (!detail || detail.entry.category === "listas") return null;

  const normalized = normalizeTag(listTag);
  const currentTags = new Set(detail.entry.tags);

  if (include) {
    currentTags.add(normalized);
  } else {
    currentTags.delete(normalized);
  }

  return updateCompendiumEntry(user, detail.entry.id, {
    tags: Array.from(currentTags),
    targetScope:
      detail.entry.scope === "global" && user.isAdmin ? "global" : "user",
  });
}
