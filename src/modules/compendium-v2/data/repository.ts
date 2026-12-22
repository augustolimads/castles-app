import { unstable_cache } from "next/cache";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { ServerAuthUser } from "@/lib/firebase/server-auth";
import { normalizeItemClassification } from "@/modules/fichas/item-quality";
import type { TaleSpireMiniData } from "@/modules/talespire/types";
import { resolveEntityTraits } from "../domain/ability-resolution";
import {
  type ClassImportItem,
  normalizeClassLookupKey,
} from "../domain/class-import";
import {
  type ItemImportItem,
  normalizeItemLookupKey,
} from "../domain/item-import";
import {
  type MonsterImportItem,
  normalizeMonsterLookupKey,
} from "../domain/monster-import";
import {
  normalizeRaceLookupKey,
  type RaceImportItem,
} from "../domain/race-import";
import { deduplicateCompendiumEntities } from "../domain/spell-dedup";
import {
  normalizeSpellLookupKey,
  type SpellImportItem,
} from "../domain/spell-import";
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
  getSpellClasses,
  type ItemEntity,
  isCompendiumCategory,
  type ListEntity,
  type MonsterEntity,
  normalizeSpellClasses,
  normalizeTag,
  normalizeTags,
  type RaceEntity,
  type RuleEntity,
  type SpellEntity,
  slugify,
} from "../domain/types";

export const GLOBAL_COLLECTION = "compendiumGlobal";
export const USER_COMPENDIUM_SUBCOLLECTION = "compendium";
export const META_COLLECTION = "compendiumMeta";
const GLOBAL_MANIFEST_DOC = "global-manifest";
const GLOBAL_CHUNK_PREFIX = "global-chunk-";
const MAX_SNAPSHOT_CHUNK_BYTES = 550_000;
const CACHE_TTL_SECONDS = 86_400; // 24 horas (invalidado via revalidateTag nas mutações)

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

function getMetaCollection() {
  return getAdminDb().collection(META_COLLECTION);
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

function normalizeTaleSpireMini(value: unknown): TaleSpireMiniData | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Record<string, unknown>;
  const blueprintUrl =
    typeof candidate.blueprintUrl === "string"
      ? candidate.blueprintUrl.trim()
      : "";
  if (!blueprintUrl) return undefined;

  return {
    blueprintUrl,
    creatureInfo:
      candidate.creatureInfo && typeof candidate.creatureInfo === "object"
        ? (candidate.creatureInfo as TaleSpireMiniData["creatureInfo"])
        : undefined,
    originalName:
      typeof candidate.originalName === "string" &&
      candidate.originalName.trim()
        ? candidate.originalName.trim()
        : undefined,
    isUnique: Boolean(candidate.isUnique),
    linkedAt:
      typeof candidate.linkedAt === "string" && candidate.linkedAt
        ? candidate.linkedAt
        : new Date().toISOString(),
  };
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
    case "itens": {
      const normalizedClassification = normalizeItemClassification(
        typeof raw.classification === "string" ? raw.classification : undefined,
      );
      return {
        ...base,
        category: "itens",
        type: String(raw.type ?? "equipamento"),
        effect: String(raw.effect ?? ""),
        gold: toNumber(raw.gold, 0),
        ev: toNullableNumber(raw.ev),
        ...(normalizedClassification
          ? { classification: normalizedClassification }
          : {}),
      } satisfies ItemEntity;
    }
    case "feitiços": {
      const classes = normalizeSpellClasses(
        raw.classes,
        raw.type,
        toNumber(raw.level, 0),
      );
      const primary = classes[0];
      return {
        ...base,
        category: "feitiços",
        level: primary.level,
        type: primary.type,
        classes,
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
    case "monstros": {
      const taleSpireMini = normalizeTaleSpireMini(raw.taleSpireMini);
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
        ...(taleSpireMini ? { taleSpireMini } : {}),
      } satisfies MonsterEntity;
    }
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

interface GlobalSnapshotBundle {
  entries: CompendiumEntity[];
  version: number;
}

interface UserEntriesBundle {
  entries: CompendiumEntity[];
  version: string;
}

function computeUserVersion(entries: CompendiumEntity[]): string {
  if (entries.length === 0) return "0:empty";
  let latest = "";
  for (const entry of entries) {
    if (entry.updatedAt > latest) {
      latest = entry.updatedAt;
    }
  }
  return `${entries.length}:${latest}`;
}

async function fetchGlobalEntriesFromCollection(): Promise<CompendiumEntity[]> {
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

function splitEntriesIntoSnapshotChunks(entries: CompendiumEntity[]): string[] {
  const chunks: string[] = [];
  let currentBatch: CompendiumEntity[] = [];
  let currentBytes = 2; // "[]"

  for (const entry of entries) {
    const serialized = JSON.stringify(entry);
    const entryBytes = Buffer.byteLength(serialized, "utf8") + 1;

    if (
      currentBatch.length > 0 &&
      currentBytes + entryBytes > MAX_SNAPSHOT_CHUNK_BYTES
    ) {
      chunks.push(JSON.stringify(currentBatch));
      currentBatch = [entry];
      currentBytes = 2 + entryBytes;
    } else {
      currentBatch.push(entry);
      currentBytes += entryBytes;
    }
  }

  if (currentBatch.length > 0 || chunks.length === 0) {
    chunks.push(JSON.stringify(currentBatch));
  }

  return chunks;
}

async function writeGlobalSnapshot(
  entries: CompendiumEntity[],
  version: number,
  previousChunkCount = 0,
): Promise<void> {
  if (!isFirebaseAdminConfigured()) return;
  const db = getAdminDb();
  const metaCol = getMetaCollection();
  const chunks = splitEntriesIntoSnapshotChunks(entries);
  const batch = db.batch();

  for (let i = 0; i < chunks.length; i++) {
    batch.set(metaCol.doc(`${GLOBAL_CHUNK_PREFIX}${i}`), {
      index: i,
      version,
      payload: chunks[i],
    });
  }

  for (let i = chunks.length; i < previousChunkCount; i++) {
    batch.delete(metaCol.doc(`${GLOBAL_CHUNK_PREFIX}${i}`));
  }

  batch.set(metaCol.doc(GLOBAL_MANIFEST_DOC), {
    version,
    chunkCount: chunks.length,
    totalEntries: entries.length,
    updatedAt: new Date(version).toISOString(),
  });

  await batch.commit();

  setInMemoryGlobalSnapshot({ entries, version });
}

interface InMemoryGlobalCache {
  bundle: GlobalSnapshotBundle;
  cachedAt: number;
}

const globalCacheStore = globalThis as typeof globalThis & {
  __compendiumV3GlobalCache?: InMemoryGlobalCache | null;
  __compendiumV3GlobalInFlight?: Promise<GlobalSnapshotBundle> | null;
};

function setInMemoryGlobalSnapshot(bundle: GlobalSnapshotBundle): void {
  if (bundle.version <= 0) return;
  globalCacheStore.__compendiumV3GlobalCache = {
    bundle,
    cachedAt: Date.now(),
  };
}

async function readGlobalManifestVersionRaw(): Promise<number> {
  if (!isFirebaseAdminConfigured()) return 0;
  try {
    const manifestSnap = await getMetaCollection()
      .doc(GLOBAL_MANIFEST_DOC)
      .get();
    if (!manifestSnap.exists) return 0;
    const data = manifestSnap.data() as { version?: number };
    return Number(data?.version ?? 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * Apenas a versão numérica (~60 bytes) vai para o `unstable_cache` do Next.js,
 * evitando o limite rígido de 2 MB do Data Cache e preservando a invalidação
 * automática por `revalidateTag("compendium:global")`.
 */
const getGlobalManifestVersionCached = unstable_cache(
  async () => readGlobalManifestVersionRaw(),
  ["compendium-v3-global-manifest-version"],
  {
    revalidate: CACHE_TTL_SECONDS,
    tags: ["compendium:global"],
  },
);

async function readGlobalSnapshotRaw(): Promise<
  (GlobalSnapshotBundle & { chunkCount: number }) | null
> {
  if (!isFirebaseAdminConfigured()) return null;
  const db = getAdminDb();
  const metaCol = getMetaCollection();
  const manifestSnap = await metaCol.doc(GLOBAL_MANIFEST_DOC).get();

  if (!manifestSnap.exists) return null;
  const manifest = manifestSnap.data() as {
    version?: number;
    chunkCount?: number;
  };
  const version = Number(manifest?.version ?? 0);
  const chunkCount = Number(manifest?.chunkCount ?? 0);
  if (!version || chunkCount <= 0) return null;

  const chunkRefs = Array.from({ length: chunkCount }, (_, i) =>
    metaCol.doc(`${GLOBAL_CHUNK_PREFIX}${i}`),
  );
  const chunkSnaps = await db.getAll(...chunkRefs);

  const entries: CompendiumEntity[] = [];
  for (const snap of chunkSnaps) {
    if (!snap.exists) return null;
    const data = snap.data() as { version?: number; payload?: string };
    if (Number(data?.version ?? 0) !== version || !data?.payload) {
      return null;
    }
    const parsed = JSON.parse(data.payload) as CompendiumEntity[];
    for (const item of parsed) {
      entries.push(item);
    }
  }

  return { entries, version, chunkCount };
}

async function fetchGlobalEntriesWithVersionRaw(): Promise<GlobalSnapshotBundle> {
  if (!isFirebaseAdminConfigured()) {
    return { entries: [], version: 0 };
  }

  try {
    const cachedSnapshot = await readGlobalSnapshotRaw();
    if (cachedSnapshot) {
      return {
        entries: cachedSnapshot.entries,
        version: cachedSnapshot.version,
      };
    }
  } catch (error) {
    console.warn(
      "[compendium-v2] Falha ao ler snapshot global, usando fallback:",
      error,
    );
  }

  const entries = await fetchGlobalEntriesFromCollection();
  const version = Date.now();

  try {
    await writeGlobalSnapshot(entries, version);
  } catch (error) {
    console.warn(
      "[compendium-v2] Falha ao gravar snapshot global (não bloqueante):",
      error,
    );
  }

  return { entries, version };
}

async function patchGlobalSnapshot(
  mutator: (entries: CompendiumEntity[]) => CompendiumEntity[],
): Promise<void> {
  if (!isFirebaseAdminConfigured()) return;

  try {
    const existing = await readGlobalSnapshotRaw();
    const version = Date.now();

    if (existing) {
      const nextEntries = mutator(existing.entries);
      await writeGlobalSnapshot(nextEntries, version, existing.chunkCount);
      return;
    }

    // Se ainda não havia snapshot, gera agora a partir da coleção completa
    const fullEntries = await fetchGlobalEntriesFromCollection();
    await writeGlobalSnapshot(fullEntries, version);
  } catch (error) {
    console.warn(
      "[compendium-v2] Falha ao atualizar snapshot global (não bloqueante):",
      error,
    );
  }
}

async function fetchUserEntriesWithVersionRaw(
  userId: string,
): Promise<UserEntriesBundle> {
  if (!isFirebaseAdminConfigured()) {
    return { entries: [], version: "0:empty" };
  }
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
  return {
    entries,
    version: computeUserVersion(entries),
  };
}

async function getGlobalEntriesCached(): Promise<GlobalSnapshotBundle> {
  if (!isFirebaseAdminConfigured()) {
    return { entries: [], version: 0 };
  }

  const manifestVersion = await getGlobalManifestVersionCached();
  const mem = globalCacheStore.__compendiumV3GlobalCache;

  if (
    mem &&
    manifestVersion > 0 &&
    mem.bundle.version === manifestVersion &&
    Date.now() - mem.cachedAt < CACHE_TTL_SECONDS * 1000
  ) {
    return mem.bundle;
  }

  if (globalCacheStore.__compendiumV3GlobalInFlight) {
    return globalCacheStore.__compendiumV3GlobalInFlight;
  }

  const loader = fetchGlobalEntriesWithVersionRaw()
    .then((bundle) => {
      setInMemoryGlobalSnapshot(bundle);
      return bundle;
    })
    .finally(() => {
      globalCacheStore.__compendiumV3GlobalInFlight = null;
    });

  globalCacheStore.__compendiumV3GlobalInFlight = loader;
  return loader;
}

async function getUserEntriesCached(
  userId: string,
): Promise<UserEntriesBundle> {
  const cached = unstable_cache(
    async () => fetchUserEntriesWithVersionRaw(userId),
    ["compendium-v3-user-bundle", userId],
    {
      revalidate: CACHE_TTL_SECONDS,
      tags: [`compendium:user:${userId}`],
    },
  );
  try {
    return await cached();
  } catch (error) {
    console.warn(
      "[compendium-v2] Fallback direto para entries do usuário (cache > 2MB ou indisponível):",
      error,
    );
    return fetchUserEntriesWithVersionRaw(userId);
  }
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
      const overrideThumb = override.thumbnail?.trim() ?? "";
      const inheritGlobalThumb =
        (!overrideThumb || overrideThumb.startsWith("/icons/")) &&
        Boolean(globalEntry.thumbnail?.trim());
      merged.push(
        inheritGlobalThumb
          ? { ...override, thumbnail: globalEntry.thumbnail }
          : override,
      );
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

  return deduplicateCompendiumEntities(merged);
}

export interface CompendiumSyncSnapshotResult {
  notModified?: boolean;
  globalUnchanged?: boolean;
  global?: CompendiumEntity[];
  merged?: CompendiumEntity[];
  userEntries?: CompendiumEntity[];
  globalVersion: number;
  userVersion: string;
}

export async function getCompendiumSyncSnapshot(
  userId?: string | null,
  options?: {
    sinceGlobalVersion?: number | null;
    sinceUserVersion?: string | null;
  },
): Promise<CompendiumSyncSnapshotResult> {
  const manifestVersion = await getGlobalManifestVersionCached();
  const userBundle: UserEntriesBundle = userId
    ? await getUserEntriesCached(userId)
    : { entries: [], version: "0:empty" };

  const globalMatchesFast =
    manifestVersion > 0 &&
    typeof options?.sinceGlobalVersion === "number" &&
    options.sinceGlobalVersion > 0 &&
    options.sinceGlobalVersion === manifestVersion;
  const userMatches =
    typeof options?.sinceUserVersion === "string" &&
    options.sinceUserVersion.length > 0 &&
    options.sinceUserVersion === userBundle.version;

  if (globalMatchesFast && userMatches) {
    return {
      notModified: true,
      globalVersion: manifestVersion,
      userVersion: userBundle.version,
    };
  }

  if (globalMatchesFast) {
    return {
      globalUnchanged: true,
      userEntries: userBundle.entries,
      globalVersion: manifestVersion,
      userVersion: userBundle.version,
    };
  }

  const globalBundle = await getGlobalEntriesCached();
  const globalMatches =
    typeof options?.sinceGlobalVersion === "number" &&
    options.sinceGlobalVersion > 0 &&
    options.sinceGlobalVersion === globalBundle.version;

  if (globalMatches && userMatches) {
    return {
      notModified: true,
      globalVersion: globalBundle.version,
      userVersion: userBundle.version,
    };
  }

  if (globalMatches) {
    return {
      globalUnchanged: true,
      userEntries: userBundle.entries,
      globalVersion: globalBundle.version,
      userVersion: userBundle.version,
    };
  }

  const deduplicatedGlobal = deduplicateCompendiumEntities(
    globalBundle.entries,
  );
  const merged = userId
    ? mergeGlobalAndUserEntries(deduplicatedGlobal, userBundle.entries)
    : deduplicatedGlobal;

  return {
    global: deduplicatedGlobal,
    merged,
    globalVersion: globalBundle.version,
    userVersion: userBundle.version,
  };
}

export async function getAllMergedCompendiumEntries(
  userId?: string | null,
): Promise<CompendiumEntity[]> {
  const snapshot = await getCompendiumSyncSnapshot(userId);
  return snapshot.merged ?? [];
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
        entry.category === "feitiços" &&
        getSpellClasses(entry).some((c) => c.type.toLowerCase() === typeLower),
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
    const resolvedTraits = resolveEntityTraits(entry, allMerged);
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
    await patchGlobalSnapshot((entries) => {
      const exists = entries.some((item) => item.id === entity.id);
      return exists
        ? entries.map((item) => (item.id === entity.id ? entity : item))
        : [entity, ...entries];
    });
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
    await patchGlobalSnapshot((entries) => {
      const exists = entries.some((item) => item.id === updatedGlobal.id);
      return exists
        ? entries.map((item) =>
            item.id === updatedGlobal.id ? updatedGlobal : item,
          )
        : [updatedGlobal, ...entries];
    });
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
  await patchGlobalSnapshot((entries) =>
    entries.filter((item) => item.id !== id),
  );
  return { deleted: true, restoredOriginal: false, scope: "global" };
}

export async function toggleEntityListTag(
  user: ServerAuthUser,
  entityId: string,
  listTag: string,
  include: boolean,
): Promise<CompendiumEntity | null> {
  const normalized = normalizeTag(listTag);
  if (!normalized) return null;

  const nowIso = new Date().toISOString();
  const userCol = getUserCollection(user.uid);
  const globalCol = getGlobalCollection();

  // Leitura pontual (1 doc do usuário ou 1 doc global) — evita ler os 809+ documentos da coleção
  const existingUserSnap = await userCol.doc(entityId).get();
  if (existingUserSnap.exists) {
    const current = sanitizeEntityDocument(
      existingUserSnap.id,
      existingUserSnap.data() as Record<string, unknown>,
      "user",
    );
    if (!current || current.category === "listas") return null;

    const tagSet = new Set(current.tags);
    if (include) tagSet.add(normalized);
    else tagSet.delete(normalized);

    const nextEntity: CompendiumEntity = {
      ...current,
      tags: Array.from(tagSet),
      updatedAt: nowIso,
    };

    await userCol.doc(current.id).set(nextEntity);
    return nextEntity;
  }

  const existingGlobalSnap = await globalCol.doc(entityId).get();
  if (!existingGlobalSnap.exists) return null;

  const currentGlobal = sanitizeEntityDocument(
    existingGlobalSnap.id,
    existingGlobalSnap.data() as Record<string, unknown>,
    "global",
  );
  if (!currentGlobal || currentGlobal.category === "listas") return null;

  const tagSet = new Set(currentGlobal.tags);
  if (include) tagSet.add(normalized);
  else tagSet.delete(normalized);
  const nextTags = Array.from(tagSet);

  if (user.isAdmin) {
    const updatedGlobal: CompendiumEntity = {
      ...currentGlobal,
      tags: nextTags,
      updatedAt: nowIso,
    };
    await globalCol.doc(currentGlobal.id).set(updatedGlobal);
    await patchGlobalSnapshot((entries) =>
      entries.map((item) =>
        item.id === updatedGlobal.id ? updatedGlobal : item,
      ),
    );
    return updatedGlobal;
  }

  const overrideEntity: CompendiumEntity = {
    ...currentGlobal,
    tags: nextTags,
    scope: "user",
    originId: currentGlobal.id,
    isModified: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await userCol.doc(currentGlobal.id).set(overrideEntity);
  return overrideEntity;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export interface ImportMonstersBatchResult {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdTraitsCount: number;
  totalProcessed: number;
}

/**
 * Importa um lote de monstros em modo upsert (atualiza por id ou nome, cria novos
 * e cria automaticamente habilidades ausentes listadas em `traits`).
 * Otimizado para cotas do Firestore: usa WriteBatch de até 400 operações e atualiza
 * o snapshot global uma única vez por lote.
 */
export async function importMonstersBatch(
  user: ServerAuthUser,
  items: MonsterImportItem[],
  options: { targetScope?: "global" | "user" } = {},
): Promise<ImportMonstersBatchResult> {
  const scope: "global" | "user" =
    options.targetScope === "global" && user.isAdmin ? "global" : "user";

  if (!isFirebaseAdminConfigured() || items.length === 0) {
    return {
      scope,
      createdCount: 0,
      updatedCount: 0,
      createdTraitsCount: 0,
      totalProcessed: 0,
    };
  }

  const db = getAdminDb();
  const targetCol =
    scope === "global" ? getGlobalCollection() : getUserCollection(user.uid);
  const nowIso = new Date().toISOString();

  // Carrega catálogo via snapshot/lote (custo mínimo de leituras)
  const globalBundle = await fetchGlobalEntriesWithVersionRaw();
  const userBundle =
    scope === "user"
      ? await fetchUserEntriesWithVersionRaw(user.uid)
      : { entries: [] as CompendiumEntity[], version: "0:empty" };

  const targetEntries =
    scope === "global" ? globalBundle.entries : userBundle.entries;

  const existingMonstersById = new Map<string, MonsterEntity>();
  const existingMonstersByName = new Map<string, MonsterEntity>();

  for (const entry of targetEntries) {
    if (entry.category === "monstros") {
      existingMonstersById.set(entry.id, entry);
      const nameKey = normalizeMonsterLookupKey(entry.name);
      if (nameKey) existingMonstersByName.set(nameKey, entry);
    }
  }

  // Habilidades disponíveis para vínculo (globais + pessoais quando scope === "user")
  const abilitiesById = new Map<string, AbilityEntity>();
  const abilitiesByName = new Map<string, AbilityEntity>();

  for (const entry of [...globalBundle.entries, ...userBundle.entries]) {
    if (entry.category === "habilidades") {
      abilitiesById.set(entry.id, entry);
      const nameKey = normalizeMonsterLookupKey(entry.name);
      if (nameKey && !abilitiesByName.has(nameKey)) {
        abilitiesByName.set(nameKey, entry);
      }
    }
  }

  const newAbilitiesToWrite = new Map<string, AbilityEntity>();
  const monstersToWrite = new Map<string, MonsterEntity>();
  const createdMonsterIds = new Set<string>();
  const updatedMonsterIds = new Set<string>();

  for (const item of items) {
    // 1. Resolver traits (ID existente -> link; nome existente -> link; novo nome -> cria habilidade)
    const resolvedTraitIds: string[] = [];
    for (const rawTrait of item.traits) {
      const trimmedTrait = rawTrait.trim();
      if (!trimmedTrait) continue;

      if (abilitiesById.has(trimmedTrait)) {
        if (!resolvedTraitIds.includes(trimmedTrait)) {
          resolvedTraitIds.push(trimmedTrait);
        }
        continue;
      }

      const traitKey = normalizeMonsterLookupKey(trimmedTrait);
      const matchedAbility = traitKey
        ? abilitiesByName.get(traitKey)
        : undefined;
      if (matchedAbility) {
        if (!resolvedTraitIds.includes(matchedAbility.id)) {
          resolvedTraitIds.push(matchedAbility.id);
        }
        continue;
      }

      const newAbilityId = generateEntityId("habilidades", trimmedTrait);
      const newAbility: AbilityEntity = {
        id: newAbilityId,
        category: "habilidades",
        dmScreen: false,
        name: trimmedTrait,
        shortDescription: `Habilidade de ${item.name}`,
        type: item.name,
        tags: normalizeTags([slugify(item.name), "monstro"]),
        thumbnail: "",
        completeDescription: "",
        scope,
        originId: null,
        isModified: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      abilitiesById.set(newAbility.id, newAbility);
      if (traitKey) abilitiesByName.set(traitKey, newAbility);
      newAbilitiesToWrite.set(newAbility.id, newAbility);
      resolvedTraitIds.push(newAbility.id);
    }

    // 2. Resolver upsert do monstro (por id ou nome normalizado no escopo alvo)
    const nameKey = normalizeMonsterLookupKey(item.name);
    const existing =
      (item.id ? existingMonstersById.get(item.id) : undefined) ??
      (nameKey ? existingMonstersByName.get(nameKey) : undefined);

    const monsterId =
      existing?.id ?? item.id ?? generateEntityId("monstros", item.name);

    const mergedMini = item.taleSpireMini ?? existing?.taleSpireMini;
    const mergedThumbnail = item.thumbnail || existing?.thumbnail || "";

    const monsterEntity: MonsterEntity = {
      id: monsterId,
      category: "monstros",
      dmScreen: item.dmScreen,
      name: item.name,
      shortDescription: item.shortDescription,
      tags: normalizeTags(item.tags),
      thumbnail: mergedThumbnail,
      completeDescription: item.completeDescription,
      scope,
      originId: existing?.originId ?? null,
      isModified: Boolean(existing?.isModified),
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      level: item.level,
      ac: item.ac,
      hp: item.hp,
      mr: item.mr,
      savingThrow: item.savingThrow,
      inteligencia: item.inteligencia,
      movement: item.movement,
      disposition: item.disposition,
      sanity: item.sanity,
      weather: item.weather,
      biome: item.biome,
      xp: item.xp,
      treasure: item.treasure,
      quantity: item.quantity,
      traits: resolvedTraitIds,
      ...(mergedMini ? { taleSpireMini: mergedMini } : {}),
    };

    existingMonstersById.set(monsterEntity.id, monsterEntity);
    if (nameKey) existingMonstersByName.set(nameKey, monsterEntity);
    monstersToWrite.set(monsterEntity.id, monsterEntity);

    if (existing && !createdMonsterIds.has(monsterEntity.id)) {
      updatedMonsterIds.add(monsterEntity.id);
    } else {
      createdMonsterIds.add(monsterEntity.id);
    }
  }

  // 3. Gravar tudo em WriteBatches de 400 (limite do Firestore = 500)
  const entitiesToCommit: CompendiumEntity[] = [
    ...Array.from(newAbilitiesToWrite.values()),
    ...Array.from(monstersToWrite.values()),
  ];

  for (let i = 0; i < entitiesToCommit.length; i += 400) {
    const batch = db.batch();
    const slice = entitiesToCommit.slice(i, i + 400);
    for (const entity of slice) {
      batch.set(targetCol.doc(entity.id), stripUndefinedDeep(entity));
    }
    await batch.commit();
  }

  // 4. Atualizar o snapshot global uma única vez para todo o lote
  if (scope === "global" && entitiesToCommit.length > 0) {
    const upsertedMap = new Map(entitiesToCommit.map((e) => [e.id, e]));
    await patchGlobalSnapshot((entries) => {
      const next: CompendiumEntity[] = [];
      const seen = new Set<string>();
      for (const existing of entries) {
        const replacement = upsertedMap.get(existing.id);
        if (replacement) {
          next.push(replacement);
          seen.add(existing.id);
        } else {
          next.push(existing);
        }
      }
      for (const [id, entity] of upsertedMap) {
        if (!seen.has(id)) {
          next.push(entity);
        }
      }
      return next;
    });
  }

  return {
    scope,
    createdCount: createdMonsterIds.size,
    updatedCount: updatedMonsterIds.size,
    createdTraitsCount: newAbilitiesToWrite.size,
    totalProcessed: items.length,
  };
}

export interface ImportSpellsBatchResult {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  totalProcessed: number;
}

/**
 * Importa feitiços em lote no Firestore usando WriteBatch (até 400 escritas por batch)
 * e atualiza o snapshot global uma única vez ao final.
 * Upsert por `id` ou `name` normalizado (evita duplicatas entre classes).
 */
export async function importSpellsBatch(
  user: ServerAuthUser,
  items: SpellImportItem[],
  options: { targetScope?: "global" | "user" } = {},
): Promise<ImportSpellsBatchResult> {
  const scope: "global" | "user" =
    options.targetScope === "global" && user.isAdmin ? "global" : "user";

  if (!isFirebaseAdminConfigured() || items.length === 0) {
    return {
      scope,
      createdCount: 0,
      updatedCount: 0,
      totalProcessed: 0,
    };
  }

  const db = getAdminDb();
  const targetCol =
    scope === "global" ? getGlobalCollection() : getUserCollection(user.uid);
  const nowIso = new Date().toISOString();

  const globalBundle = await fetchGlobalEntriesWithVersionRaw();
  const userBundle =
    scope === "user"
      ? await fetchUserEntriesWithVersionRaw(user.uid)
      : { entries: [] as CompendiumEntity[], version: "0:empty" };

  const targetEntries =
    scope === "global" ? globalBundle.entries : userBundle.entries;

  const existingSpellsById = new Map<string, SpellEntity>();
  const existingSpellsByName = new Map<string, SpellEntity[]>();

  for (const entry of targetEntries) {
    if (entry.category === "feitiços") {
      existingSpellsById.set(entry.id, entry);
      const nameKey = normalizeSpellLookupKey(entry.name);
      if (nameKey) {
        const list = existingSpellsByName.get(nameKey);
        if (list) {
          list.push(entry);
        } else {
          existingSpellsByName.set(nameKey, [entry]);
        }
      }
    }
  }

  const spellsToWrite = new Map<string, SpellEntity>();
  const duplicateIdsToDelete = new Set<string>();
  const createdSpellIds = new Set<string>();
  const updatedSpellIds = new Set<string>();

  for (const item of items) {
    const nameKey = normalizeSpellLookupKey(item.name);
    const matchesByName = nameKey
      ? (existingSpellsByName.get(nameKey) ?? [])
      : [];
    const existingById = item.id ? existingSpellsById.get(item.id) : undefined;
    const existing = existingById ?? matchesByName[0];

    const spellId =
      existing?.id ?? item.id ?? generateEntityId("feitiços", item.name);

    // Marca quaisquer outros documentos duplicados com o mesmo nome normalizado para remoção
    for (const dup of matchesByName) {
      if (dup.id !== spellId) {
        duplicateIdsToDelete.add(dup.id);
      }
    }

    const fallbackThumb =
      existing?.thumbnail ||
      matchesByName.find((m) => m.thumbnail?.trim())?.thumbnail ||
      "";
    const mergedThumbnail = item.thumbnail || fallbackThumb;
    const primary = item.classes[0];

    const spellEntity: SpellEntity = {
      id: spellId,
      category: "feitiços",
      dmScreen: item.dmScreen || matchesByName.some((m) => m.dmScreen),
      name: item.name,
      shortDescription: item.shortDescription,
      tags: normalizeTags(item.tags),
      thumbnail: mergedThumbnail,
      completeDescription: item.completeDescription,
      scope,
      originId: existing?.originId ?? null,
      isModified: Boolean(existing?.isModified),
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      level: primary.level,
      type: primary.type,
      classes: item.classes,
    };

    existingSpellsById.set(spellEntity.id, spellEntity);
    if (nameKey) existingSpellsByName.set(nameKey, [spellEntity]);
    spellsToWrite.set(spellEntity.id, spellEntity);
    duplicateIdsToDelete.delete(spellEntity.id);

    if (existing && !createdSpellIds.has(spellEntity.id)) {
      updatedSpellIds.add(spellEntity.id);
    } else {
      createdSpellIds.add(spellEntity.id);
    }
  }

  const entitiesToCommit: CompendiumEntity[] = Array.from(
    spellsToWrite.values(),
  );
  const idsToDelete = Array.from(duplicateIdsToDelete);

  type BatchOp =
    | { kind: "set"; entity: CompendiumEntity }
    | { kind: "delete"; id: string };
  const batchOps: BatchOp[] = [
    ...entitiesToCommit.map((entity) => ({ kind: "set" as const, entity })),
    ...idsToDelete.map((id) => ({ kind: "delete" as const, id })),
  ];

  for (let i = 0; i < batchOps.length; i += 400) {
    const batch = db.batch();
    const slice = batchOps.slice(i, i + 400);
    for (const op of slice) {
      if (op.kind === "set") {
        batch.set(targetCol.doc(op.entity.id), stripUndefinedDeep(op.entity));
      } else {
        batch.delete(targetCol.doc(op.id));
      }
    }
    await batch.commit();
  }

  if (scope === "global" && batchOps.length > 0) {
    const upsertedMap = new Map(entitiesToCommit.map((e) => [e.id, e]));
    await patchGlobalSnapshot((entries) => {
      const next: CompendiumEntity[] = [];
      const seen = new Set<string>();
      for (const existing of entries) {
        if (duplicateIdsToDelete.has(existing.id)) continue;
        const replacement = upsertedMap.get(existing.id);
        if (replacement) {
          next.push(replacement);
          seen.add(existing.id);
        } else {
          next.push(existing);
        }
      }
      for (const [id, entity] of upsertedMap) {
        if (!seen.has(id)) {
          next.push(entity);
        }
      }
      return next;
    });
  }

  return {
    scope,
    createdCount: createdSpellIds.size,
    updatedCount: updatedSpellIds.size,
    totalProcessed: items.length,
  };
}

export interface ImportClassesBatchResult {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdAbilitiesCount: number;
  updatedAbilitiesCount: number;
  removedAbilitiesCount: number;
  totalProcessed: number;
}

/**
 * Mapeamento de nomes legados de habilidades de classe (seed antigo) para o
 * nome canônico da 10ª impressão, garantindo preservação de thumbnails ao migrar.
 */
const LEGACY_CLASS_ABILITY_ALIASES: Record<string, string[]> = {
  "barbaro::intimidacao": ["intimidar"],
  "trapaceiro::mover-se-em-silencio": ["passos-leves"],
  "trapaceiro::surrupiar": ["furtar-bolsos"],
  "trapaceiro::armadilhas": ["encontrar-desarmar-armadilhas"],
  "trapaceiro::especial-armaduras": ["especial"],
};

function pickPreferredExistingAbility(
  candidates: AbilityEntity[],
): AbilityEntity | undefined {
  if (candidates.length === 0) return undefined;
  if (candidates.length === 1) return candidates[0];
  return [...candidates].sort((a, b) => {
    const aThumb = a.thumbnail?.trim() ? 1 : 0;
    const bThumb = b.thumbnail?.trim() ? 1 : 0;
    if (aThumb !== bThumb) return bThumb - aThumb;
    const aDesc = a.completeDescription?.trim().length ?? 0;
    const bDesc = b.completeDescription?.trim().length ?? 0;
    if (aDesc !== bDesc) return bDesc - aDesc;
    return a.id.localeCompare(b.id);
  })[0];
}

/**
 * Importa classes em lote no Firestore (upsert por `id` ou `name` normalizado),
 * cria/atualiza automaticamente todas as habilidades embutidas em `abilities`
 * na categoria `habilidades`, vincula seus IDs em `classEntity.traits` e remove
 * habilidades legadas obsoletas/duplicadas pertencentes à classe (preservando thumbnails).
 * Otimizado para cotas do Firestore: usa WriteBatch de até 400 operações e atualiza
 * o snapshot global uma única vez por lote.
 */
export async function importClassesBatch(
  user: ServerAuthUser,
  items: ClassImportItem[],
  options: { targetScope?: "global" | "user" } = {},
): Promise<ImportClassesBatchResult> {
  const scope: "global" | "user" =
    options.targetScope === "global" && user.isAdmin ? "global" : "user";

  if (!isFirebaseAdminConfigured() || items.length === 0) {
    return {
      scope,
      createdCount: 0,
      updatedCount: 0,
      createdAbilitiesCount: 0,
      updatedAbilitiesCount: 0,
      removedAbilitiesCount: 0,
      totalProcessed: 0,
    };
  }

  const db = getAdminDb();
  const targetCol =
    scope === "global" ? getGlobalCollection() : getUserCollection(user.uid);
  const nowIso = new Date().toISOString();

  const globalBundle = await fetchGlobalEntriesWithVersionRaw();
  const userBundle =
    scope === "user"
      ? await fetchUserEntriesWithVersionRaw(user.uid)
      : { entries: [] as CompendiumEntity[], version: "0:empty" };

  const targetEntries =
    scope === "global" ? globalBundle.entries : userBundle.entries;

  const existingClassesById = new Map<string, ClassEntity>();
  const existingClassesByName = new Map<string, ClassEntity>();
  const importedClassSlugs = new Set<string>(
    items.map((item) => slugify(item.name.trim())).filter(Boolean),
  );
  const allClassSlugs = new Set<string>(importedClassSlugs);

  for (const entry of targetEntries) {
    if (entry.category === "classes") {
      existingClassesById.set(entry.id, entry);
      const nameKey = normalizeClassLookupKey(entry.name);
      if (nameKey) {
        existingClassesByName.set(nameKey, entry);
        allClassSlugs.add(nameKey);
      }
    }
  }

  // Coleta IDs de habilidades referenciadas por entidades fora das classes deste lote
  // para garantir que a limpeza nunca remova habilidades compartilhadas com raças/monstros/outras classes.
  const referencedByOtherEntities = new Set<string>();
  for (const entry of [...globalBundle.entries, ...userBundle.entries]) {
    if (entry.category === "raças" || entry.category === "monstros") {
      for (const t of entry.traits ?? []) referencedByOtherEntities.add(t);
    } else if (entry.category === "classes") {
      const slug = slugify(entry.name.trim());
      if (!importedClassSlugs.has(slug)) {
        for (const t of entry.traits ?? []) referencedByOtherEntities.add(t);
      }
    }
  }

  // Habilidades existentes no escopo alvo para upsert + limpeza de duplicatas legadas
  const targetAbilitiesById = new Map<string, AbilityEntity>();
  const targetAbilitiesByClassAndName = new Map<string, AbilityEntity[]>();
  const targetAbilitiesByClass = new Map<string, AbilityEntity[]>();
  const targetAbilitiesByName = new Map<string, AbilityEntity[]>();

  for (const entry of targetEntries) {
    if (entry.category !== "habilidades") continue;
    targetAbilitiesById.set(entry.id, entry);
    const abNameKey = normalizeClassLookupKey(entry.name);
    if (!abNameKey) continue;

    const list = targetAbilitiesByName.get(abNameKey);
    if (list) list.push(entry);
    else targetAbilitiesByName.set(abNameKey, [entry]);

    const typeBaseSlug = slugify(entry.type.replace(/-\d+$/, "").trim());
    if (typeBaseSlug) {
      const byClassList = targetAbilitiesByClass.get(typeBaseSlug);
      if (byClassList) byClassList.push(entry);
      else targetAbilitiesByClass.set(typeBaseSlug, [entry]);

      const compositeKey = `${typeBaseSlug}::${abNameKey}`;
      const compList = targetAbilitiesByClassAndName.get(compositeKey);
      if (compList) compList.push(entry);
      else targetAbilitiesByClassAndName.set(compositeKey, [entry]);
    }
    for (const tag of entry.tags) {
      if (allClassSlugs.has(tag)) {
        const compositeKey = `${tag}::${abNameKey}`;
        const compList = targetAbilitiesByClassAndName.get(compositeKey);
        if (compList) {
          if (!compList.some((c) => c.id === entry.id)) compList.push(entry);
        } else {
          targetAbilitiesByClassAndName.set(compositeKey, [entry]);
        }
      }
    }
  }

  const allAbilitiesById = new Map<string, AbilityEntity>();
  const allAbilitiesByName = new Map<string, AbilityEntity>();
  for (const entry of [...globalBundle.entries, ...userBundle.entries]) {
    if (entry.category !== "habilidades") continue;
    allAbilitiesById.set(entry.id, entry);
    const abNameKey = normalizeClassLookupKey(entry.name);
    if (abNameKey && !allAbilitiesByName.has(abNameKey)) {
      allAbilitiesByName.set(abNameKey, entry);
    }
  }

  const abilitiesToWrite = new Map<string, AbilityEntity>();
  const classesToWrite = new Map<string, ClassEntity>();
  const obsoleteAbilityIdsToDelete = new Set<string>();
  const createdClassIds = new Set<string>();
  const updatedClassIds = new Set<string>();
  const createdAbilityIds = new Set<string>();
  const updatedAbilityIds = new Set<string>();

  for (const item of items) {
    const classSlug = slugify(item.name.trim());
    const resolvedTraitIds: string[] = [];
    const keptAbilityIdsForClass = new Set<string>();

    // 1. Upsert de cada habilidade embutida em `abilities`
    for (const ab of item.abilities) {
      const abNameKey = normalizeClassLookupKey(ab.name);
      const compositeKey = classSlug ? `${classSlug}::${abNameKey}` : "";

      let existingAb: AbilityEntity | undefined;
      let aliasThumbFallback = "";
      let aliasDmScreenFallback = false;

      if (ab.id) {
        existingAb = targetAbilitiesById.get(ab.id);
      }
      if (!existingAb && compositeKey) {
        const candidates =
          targetAbilitiesByClassAndName.get(compositeKey) ?? [];
        existingAb = pickPreferredExistingAbility(candidates);
        aliasThumbFallback =
          candidates.find((c) => c.thumbnail?.trim())?.thumbnail ?? "";
        aliasDmScreenFallback = candidates.some((c) => c.dmScreen);
      }
      if (!existingAb && compositeKey) {
        // Verifica aliases de nomes legados para preservar thumbnail ao migrar
        const legacyAliases = LEGACY_CLASS_ABILITY_ALIASES[compositeKey] ?? [];
        for (const legacySlug of legacyAliases) {
          const aliasCandidates =
            targetAbilitiesByClassAndName.get(`${classSlug}::${legacySlug}`) ??
            [];
          const preferredAlias = pickPreferredExistingAbility(aliasCandidates);
          if (preferredAlias) {
            if (!aliasThumbFallback && preferredAlias.thumbnail?.trim()) {
              aliasThumbFallback = preferredAlias.thumbnail;
            }
            if (preferredAlias.dmScreen) {
              aliasDmScreenFallback = true;
            }
          }
        }
      }
      if (!existingAb && abNameKey) {
        // Reutiliza habilidade existente com o mesmo nome APENAS se ela não pertencer a outra classe
        const sameNameCandidates = targetAbilitiesByName.get(abNameKey) ?? [];
        existingAb = pickPreferredExistingAbility(
          sameNameCandidates.filter((candidate) => {
            const candBase = slugify(
              candidate.type.replace(/-\d+$/, "").trim(),
            );
            if (!candBase || candBase === classSlug) return true;
            return !allClassSlugs.has(candBase);
          }),
        );
      }

      const abilityId =
        existingAb?.id ??
        ab.id ??
        generateEntityId("habilidades", `${item.name}-${ab.name}`);

      const checkPrefix = ab.check
        ? `**Atributo de Teste:** ${ab.check}\n\n`
        : "";
      const completeDescription =
        ab.check &&
        ab.completeDescription &&
        !/atributo de teste/i.test(ab.completeDescription)
          ? `${checkPrefix}${ab.completeDescription}`
          : ab.completeDescription;

      const abilityTags = normalizeTags([
        classSlug,
        `nivel-${ab.level}`,
        "classe",
        "livro-do-jogador",
        ...ab.tags,
      ]);

      const abilityEntity: AbilityEntity = {
        id: abilityId,
        category: "habilidades",
        dmScreen: existingAb?.dmScreen ?? aliasDmScreenFallback,
        name: ab.name,
        shortDescription: ab.shortDescription,
        type: `${item.name}-${ab.level}`,
        tags: abilityTags,
        thumbnail:
          ab.thumbnail || existingAb?.thumbnail || aliasThumbFallback || "",
        completeDescription,
        scope,
        originId: existingAb?.originId ?? null,
        isModified: Boolean(existingAb?.isModified),
        createdAt: existingAb?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      targetAbilitiesById.set(abilityEntity.id, abilityEntity);
      allAbilitiesById.set(abilityEntity.id, abilityEntity);
      if (compositeKey) {
        targetAbilitiesByClassAndName.set(compositeKey, [abilityEntity]);
      }
      if (abNameKey) {
        const list = targetAbilitiesByName.get(abNameKey) ?? [];
        const idx = list.findIndex((c) => c.id === abilityEntity.id);
        if (idx >= 0) list[idx] = abilityEntity;
        else list.push(abilityEntity);
        targetAbilitiesByName.set(abNameKey, list);
        allAbilitiesByName.set(abNameKey, abilityEntity);
      }

      abilitiesToWrite.set(abilityEntity.id, abilityEntity);
      keptAbilityIdsForClass.add(abilityEntity.id);
      obsoleteAbilityIdsToDelete.delete(abilityEntity.id);

      if (existingAb && !createdAbilityIds.has(abilityEntity.id)) {
        updatedAbilityIds.add(abilityEntity.id);
      } else {
        createdAbilityIds.add(abilityEntity.id);
      }

      if (!resolvedTraitIds.includes(abilityEntity.id)) {
        resolvedTraitIds.push(abilityEntity.id);
      }
    }

    // 2. Vincular quaisquer referências extras em `item.traits`
    for (const rawTrait of item.traits) {
      const trimmedTrait = rawTrait.trim();
      if (!trimmedTrait) continue;
      if (allAbilitiesById.has(trimmedTrait)) {
        if (!resolvedTraitIds.includes(trimmedTrait)) {
          resolvedTraitIds.push(trimmedTrait);
        }
        keptAbilityIdsForClass.add(trimmedTrait);
        continue;
      }
      const traitKey = normalizeClassLookupKey(trimmedTrait);
      const byClass =
        classSlug && traitKey
          ? pickPreferredExistingAbility(
              targetAbilitiesByClassAndName.get(`${classSlug}::${traitKey}`) ??
                [],
            )
          : undefined;
      const matched =
        byClass ?? (traitKey ? allAbilitiesByName.get(traitKey) : undefined);
      if (matched) {
        if (!resolvedTraitIds.includes(matched.id)) {
          resolvedTraitIds.push(matched.id);
        }
        keptAbilityIdsForClass.add(matched.id);
      }
    }

    // 2b. Limpeza automática de habilidades legadas obsoletas/duplicadas desta classe
    if (classSlug && item.abilities.length > 0) {
      const existingClassAbilities =
        targetAbilitiesByClass.get(classSlug) ?? [];
      for (const candidate of existingClassAbilities) {
        if (
          !keptAbilityIdsForClass.has(candidate.id) &&
          !abilitiesToWrite.has(candidate.id) &&
          !referencedByOtherEntities.has(candidate.id)
        ) {
          obsoleteAbilityIdsToDelete.add(candidate.id);
        }
      }
    }

    // 3. Upsert da classe (por id ou nome normalizado)
    const nameKey = normalizeClassLookupKey(item.name);
    const existing =
      (item.id ? existingClassesById.get(item.id) : undefined) ??
      (nameKey ? existingClassesByName.get(nameKey) : undefined);

    const classId =
      existing?.id ?? item.id ?? generateEntityId("classes", item.name);

    const mergedThumbnail = item.thumbnail || existing?.thumbnail || "";

    const classEntity: ClassEntity = {
      id: classId,
      category: "classes",
      dmScreen: item.dmScreen || Boolean(existing?.dmScreen),
      name: item.name,
      shortDescription: item.shortDescription,
      tags: normalizeTags(item.tags),
      thumbnail: mergedThumbnail,
      completeDescription: item.completeDescription,
      scope,
      originId: existing?.originId ?? null,
      isModified: Boolean(existing?.isModified),
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      hitDice: item.hitDice,
      disposition: item.disposition,
      primaryAttribute: item.primaryAttribute,
      weapons: item.weapons,
      armor: item.armor,
      levels: item.levels,
      traits: resolvedTraitIds,
    };

    existingClassesById.set(classEntity.id, classEntity);
    if (nameKey) existingClassesByName.set(nameKey, classEntity);
    classesToWrite.set(classEntity.id, classEntity);

    if (existing && !createdClassIds.has(classEntity.id)) {
      updatedClassIds.add(classEntity.id);
    } else {
      createdClassIds.add(classEntity.id);
    }
  }

  // Garante que nenhuma habilidade gravada neste lote seja deletada
  for (const writtenId of abilitiesToWrite.keys()) {
    obsoleteAbilityIdsToDelete.delete(writtenId);
  }

  // 4. Gravar e remover obsoletos em WriteBatches de 400
  const entitiesToCommit: CompendiumEntity[] = [
    ...Array.from(abilitiesToWrite.values()),
    ...Array.from(classesToWrite.values()),
  ];
  const idsToDelete = Array.from(obsoleteAbilityIdsToDelete);

  type BatchOp =
    | { kind: "set"; entity: CompendiumEntity }
    | { kind: "delete"; id: string };
  const batchOps: BatchOp[] = [
    ...entitiesToCommit.map((entity) => ({ kind: "set" as const, entity })),
    ...idsToDelete.map((id) => ({ kind: "delete" as const, id })),
  ];

  for (let i = 0; i < batchOps.length; i += 400) {
    const batch = db.batch();
    const slice = batchOps.slice(i, i + 400);
    for (const op of slice) {
      if (op.kind === "set") {
        batch.set(targetCol.doc(op.entity.id), stripUndefinedDeep(op.entity));
      } else {
        batch.delete(targetCol.doc(op.id));
      }
    }
    await batch.commit();
  }

  // 5. Atualizar o snapshot global uma única vez
  if (scope === "global" && batchOps.length > 0) {
    const upsertedMap = new Map(entitiesToCommit.map((e) => [e.id, e]));
    await patchGlobalSnapshot((entries) => {
      const next: CompendiumEntity[] = [];
      const seen = new Set<string>();
      for (const existing of entries) {
        if (obsoleteAbilityIdsToDelete.has(existing.id)) continue;
        const replacement = upsertedMap.get(existing.id);
        if (replacement) {
          next.push(replacement);
          seen.add(existing.id);
        } else {
          next.push(existing);
        }
      }
      for (const [id, entity] of upsertedMap) {
        if (!seen.has(id)) {
          next.push(entity);
        }
      }
      return next;
    });
  }

  return {
    scope,
    createdCount: createdClassIds.size,
    updatedCount: updatedClassIds.size,
    createdAbilitiesCount: createdAbilityIds.size,
    updatedAbilitiesCount: updatedAbilityIds.size,
    removedAbilitiesCount: obsoleteAbilityIdsToDelete.size,
    totalProcessed: items.length,
  };
}

export interface ImportRacesBatchResult {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdAbilitiesCount: number;
  updatedAbilitiesCount: number;
  removedAbilitiesCount: number;
  totalProcessed: number;
}

const LEGACY_RACE_NAME_ALIASES: Record<string, string[]> = {
  "meio-elfo": ["meio-elfo-escolha-linhagem"],
};

const LEGACY_RACE_ABILITY_ALIASES: Record<string, string[]> = {
  "anao::escultor": ["escultor-sabedoria"],
  "elfo::resistencia-a-magia": ["resistente-a-magia"],
  "meio-elfo::detectar-portas-ocultas": ["detectar-portas-escondidas"],
  "meio-elfo::bonus-em-teste-de-atributo-linhagem-humana": [
    "linhagem-humana-bonus-do-teste-de-atributo",
  ],
  "meio-elfo::resistencia-a-magia-linhagem-humana": [
    "linhagem-humana-resistencia-a-magia",
  ],
  "meio-elfo::modificadores-de-atributos-linhagem-elfica": [
    "linhagem-elfica-modificadores-de-atributos",
  ],
  "meio-elfo::sentidos-aprimorados-linhagem-elfica": [
    "linhagem-elfica-sentidos-aprimorados",
  ],
  "meio-elfo::resistencia-a-magia-linhagem-elfica": [
    "linhagem-elfica-resistencia-a-magia",
  ],
};

/**
 * Importa raças em lote no Firestore (upsert por `id`, `name` normalizado ou alias legado),
 * cria/atualiza todas as habilidades raciais embutidas em `abilities` na categoria `habilidades`,
 * vincula seus IDs em `raceEntity.traits` e remove habilidades raciais legadas obsoletas/duplicadas
 * (preservando thumbnails).
 */
export async function importRacesBatch(
  user: ServerAuthUser,
  items: RaceImportItem[],
  options: { targetScope?: "global" | "user" } = {},
): Promise<ImportRacesBatchResult> {
  const scope: "global" | "user" =
    options.targetScope === "global" && user.isAdmin ? "global" : "user";

  if (!isFirebaseAdminConfigured() || items.length === 0) {
    return {
      scope,
      createdCount: 0,
      updatedCount: 0,
      createdAbilitiesCount: 0,
      updatedAbilitiesCount: 0,
      removedAbilitiesCount: 0,
      totalProcessed: 0,
    };
  }

  const db = getAdminDb();
  const targetCol =
    scope === "global" ? getGlobalCollection() : getUserCollection(user.uid);
  const nowIso = new Date().toISOString();

  const globalBundle = await fetchGlobalEntriesWithVersionRaw();
  const userBundle =
    scope === "user"
      ? await fetchUserEntriesWithVersionRaw(user.uid)
      : { entries: [] as CompendiumEntity[], version: "0:empty" };

  const targetEntries =
    scope === "global" ? globalBundle.entries : userBundle.entries;

  const existingRacesById = new Map<string, RaceEntity>();
  const existingRacesByName = new Map<string, RaceEntity[]>();
  const importedRaceSlugs = new Set<string>();
  const allRaceSlugs = new Set<string>();

  for (const item of items) {
    const slug = slugify(item.name.trim());
    if (!slug) continue;
    importedRaceSlugs.add(slug);
    allRaceSlugs.add(slug);
    for (const alias of LEGACY_RACE_NAME_ALIASES[slug] ?? []) {
      importedRaceSlugs.add(alias);
      allRaceSlugs.add(alias);
    }
  }

  for (const entry of targetEntries) {
    if (entry.category === "raças") {
      existingRacesById.set(entry.id, entry);
      const nameKey = normalizeRaceLookupKey(entry.name);
      if (nameKey) {
        const list = existingRacesByName.get(nameKey);
        if (list) list.push(entry);
        else existingRacesByName.set(nameKey, [entry]);
        allRaceSlugs.add(nameKey);
      }
    }
  }

  // Coleta IDs referenciados por outras entidades (classes, monstros, outras raças fora do lote)
  const referencedByOtherEntities = new Set<string>();
  for (const entry of [...globalBundle.entries, ...userBundle.entries]) {
    if (entry.category === "classes" || entry.category === "monstros") {
      for (const t of entry.traits ?? []) referencedByOtherEntities.add(t);
    } else if (entry.category === "raças") {
      const slug = slugify(entry.name.trim());
      if (!importedRaceSlugs.has(slug)) {
        for (const t of entry.traits ?? []) referencedByOtherEntities.add(t);
      }
    }
  }

  const targetAbilitiesById = new Map<string, AbilityEntity>();
  const targetAbilitiesByRaceAndName = new Map<string, AbilityEntity[]>();
  const targetAbilitiesByRace = new Map<string, AbilityEntity[]>();

  for (const entry of targetEntries) {
    if (entry.category !== "habilidades") continue;
    targetAbilitiesById.set(entry.id, entry);
    const abNameKey = normalizeRaceLookupKey(entry.name);
    if (!abNameKey) continue;

    const typeSlug = slugify(entry.type.trim());
    if (typeSlug) {
      const byRaceList = targetAbilitiesByRace.get(typeSlug);
      if (byRaceList) byRaceList.push(entry);
      else targetAbilitiesByRace.set(typeSlug, [entry]);

      const compositeKey = `${typeSlug}::${abNameKey}`;
      const compList = targetAbilitiesByRaceAndName.get(compositeKey);
      if (compList) compList.push(entry);
      else targetAbilitiesByRaceAndName.set(compositeKey, [entry]);
    }
    for (const tag of entry.tags) {
      if (allRaceSlugs.has(tag)) {
        const compositeKey = `${tag}::${abNameKey}`;
        const compList = targetAbilitiesByRaceAndName.get(compositeKey);
        if (compList) {
          if (!compList.some((c) => c.id === entry.id)) compList.push(entry);
        } else {
          targetAbilitiesByRaceAndName.set(compositeKey, [entry]);
        }
      }
    }
  }

  const allAbilitiesById = new Map<string, AbilityEntity>();
  const allAbilitiesByName = new Map<string, AbilityEntity>();
  for (const entry of [...globalBundle.entries, ...userBundle.entries]) {
    if (entry.category !== "habilidades") continue;
    allAbilitiesById.set(entry.id, entry);
    const abNameKey = normalizeRaceLookupKey(entry.name);
    if (abNameKey && !allAbilitiesByName.has(abNameKey)) {
      allAbilitiesByName.set(abNameKey, entry);
    }
  }

  const abilitiesToWrite = new Map<string, AbilityEntity>();
  const racesToWrite = new Map<string, RaceEntity>();
  const obsoleteAbilityIdsToDelete = new Set<string>();
  const duplicateRaceIdsToDelete = new Set<string>();
  const createdRaceIds = new Set<string>();
  const updatedRaceIds = new Set<string>();
  const createdAbilityIds = new Set<string>();
  const updatedAbilityIds = new Set<string>();

  for (const item of items) {
    const raceSlug = slugify(item.name.trim());
    const raceSlugsForMatch = [
      raceSlug,
      ...(LEGACY_RACE_NAME_ALIASES[raceSlug] ?? []),
    ].filter(Boolean);
    const resolvedTraitIds: string[] = [];
    const keptAbilityIdsForRace = new Set<string>();

    // 1. Upsert de cada habilidade racial embutida em `abilities`
    for (const ab of item.abilities) {
      const abNameKey = normalizeRaceLookupKey(ab.name);
      const compositeKey = raceSlug ? `${raceSlug}::${abNameKey}` : "";

      let existingAb: AbilityEntity | undefined;
      let aliasThumbFallback = "";
      let aliasDmScreenFallback = false;

      if (ab.id) {
        existingAb = targetAbilitiesById.get(ab.id);
      }
      if (!existingAb && abNameKey) {
        const directCandidates: AbilityEntity[] = [];
        for (const rSlug of raceSlugsForMatch) {
          directCandidates.push(
            ...(targetAbilitiesByRaceAndName.get(`${rSlug}::${abNameKey}`) ??
              []),
          );
        }
        existingAb = pickPreferredExistingAbility(directCandidates);
        aliasThumbFallback =
          directCandidates.find((c) => c.thumbnail?.trim())?.thumbnail ?? "";
        aliasDmScreenFallback = directCandidates.some((c) => c.dmScreen);
      }
      if (!existingAb && compositeKey) {
        const legacyAliases = LEGACY_RACE_ABILITY_ALIASES[compositeKey] ?? [];
        for (const legacySlug of legacyAliases) {
          for (const rSlug of raceSlugsForMatch) {
            const aliasCandidates =
              targetAbilitiesByRaceAndName.get(`${rSlug}::${legacySlug}`) ?? [];
            const preferredAlias =
              pickPreferredExistingAbility(aliasCandidates);
            if (preferredAlias) {
              if (!aliasThumbFallback && preferredAlias.thumbnail?.trim()) {
                aliasThumbFallback = preferredAlias.thumbnail;
              }
              if (preferredAlias.dmScreen) {
                aliasDmScreenFallback = true;
              }
            }
          }
        }
      }

      const abilityId =
        existingAb?.id ??
        ab.id ??
        generateEntityId("habilidades", `${item.name}-${ab.name}`);

      const checkPrefix = ab.check
        ? `**Atributo de Teste:** ${ab.check}\n\n`
        : "";
      const completeDescription =
        ab.check &&
        ab.completeDescription &&
        !/atributo de teste/i.test(ab.completeDescription)
          ? `${checkPrefix}${ab.completeDescription}`
          : ab.completeDescription;

      const abilityTags = normalizeTags([
        raceSlug,
        "raca",
        "livro-do-jogador",
        ...ab.tags,
      ]);

      const abilityEntity: AbilityEntity = {
        id: abilityId,
        category: "habilidades",
        dmScreen: existingAb?.dmScreen ?? aliasDmScreenFallback,
        name: ab.name,
        shortDescription: ab.shortDescription,
        type: item.name,
        tags: abilityTags,
        thumbnail:
          ab.thumbnail || existingAb?.thumbnail || aliasThumbFallback || "",
        completeDescription,
        scope,
        originId: existingAb?.originId ?? null,
        isModified: Boolean(existingAb?.isModified),
        createdAt: existingAb?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      targetAbilitiesById.set(abilityEntity.id, abilityEntity);
      allAbilitiesById.set(abilityEntity.id, abilityEntity);
      if (compositeKey) {
        targetAbilitiesByRaceAndName.set(compositeKey, [abilityEntity]);
      }

      abilitiesToWrite.set(abilityEntity.id, abilityEntity);
      keptAbilityIdsForRace.add(abilityEntity.id);
      obsoleteAbilityIdsToDelete.delete(abilityEntity.id);

      if (existingAb && !createdAbilityIds.has(abilityEntity.id)) {
        updatedAbilityIds.add(abilityEntity.id);
      } else {
        createdAbilityIds.add(abilityEntity.id);
      }

      if (!resolvedTraitIds.includes(abilityEntity.id)) {
        resolvedTraitIds.push(abilityEntity.id);
      }
    }

    // 2. Vincular quaisquer referências extras em `item.traits`
    for (const rawTrait of item.traits) {
      const trimmedTrait = rawTrait.trim();
      if (!trimmedTrait) continue;
      if (allAbilitiesById.has(trimmedTrait)) {
        if (!resolvedTraitIds.includes(trimmedTrait)) {
          resolvedTraitIds.push(trimmedTrait);
        }
        keptAbilityIdsForRace.add(trimmedTrait);
        continue;
      }
      const traitKey = normalizeRaceLookupKey(trimmedTrait);
      const byRace =
        raceSlug && traitKey
          ? pickPreferredExistingAbility(
              targetAbilitiesByRaceAndName.get(`${raceSlug}::${traitKey}`) ??
                [],
            )
          : undefined;
      const matched =
        byRace ?? (traitKey ? allAbilitiesByName.get(traitKey) : undefined);
      if (matched) {
        if (!resolvedTraitIds.includes(matched.id)) {
          resolvedTraitIds.push(matched.id);
        }
        keptAbilityIdsForRace.add(matched.id);
      }
    }

    // 2b. Limpeza automática de habilidades raciais legadas obsoletas/duplicadas desta raça
    if (raceSlugsForMatch.length > 0 && item.abilities.length > 0) {
      for (const rSlug of raceSlugsForMatch) {
        const existingRaceAbilities = targetAbilitiesByRace.get(rSlug) ?? [];
        for (const candidate of existingRaceAbilities) {
          if (
            !keptAbilityIdsForRace.has(candidate.id) &&
            !abilitiesToWrite.has(candidate.id) &&
            !referencedByOtherEntities.has(candidate.id)
          ) {
            obsoleteAbilityIdsToDelete.add(candidate.id);
          }
        }
      }
    }

    // 3. Upsert da raça (por id, nome normalizado ou alias legado)
    const matchedRaces: RaceEntity[] = [];
    if (item.id) {
      const byId = existingRacesById.get(item.id);
      if (byId) matchedRaces.push(byId);
    }
    for (const rSlug of raceSlugsForMatch) {
      for (const r of existingRacesByName.get(rSlug) ?? []) {
        if (!matchedRaces.some((m) => m.id === r.id)) {
          matchedRaces.push(r);
        }
      }
    }

    const existing = matchedRaces[0];
    const raceId =
      existing?.id ?? item.id ?? generateEntityId("raças", item.name);

    for (const dup of matchedRaces) {
      if (dup.id !== raceId) {
        duplicateRaceIdsToDelete.add(dup.id);
      }
    }

    const fallbackThumb =
      existing?.thumbnail ||
      matchedRaces.find((m) => m.thumbnail?.trim())?.thumbnail ||
      "";
    const mergedThumbnail = item.thumbnail || fallbackThumb;

    const raceEntity: RaceEntity = {
      id: raceId,
      category: "raças",
      dmScreen: item.dmScreen || matchedRaces.some((m) => m.dmScreen),
      name: item.name,
      shortDescription: item.shortDescription,
      tags: normalizeTags(item.tags),
      thumbnail: mergedThumbnail,
      completeDescription: item.completeDescription,
      scope,
      originId: existing?.originId ?? null,
      isModified: Boolean(existing?.isModified),
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      attributes: item.attributes,
      languages: item.languages,
      size: item.size,
      movement: item.movement,
      typicalClasses: item.typicalClasses,
      classMod: item.classMod,
      vision: item.vision,
      traits: resolvedTraitIds,
    };

    existingRacesById.set(raceEntity.id, raceEntity);
    if (raceSlug) existingRacesByName.set(raceSlug, [raceEntity]);
    racesToWrite.set(raceEntity.id, raceEntity);
    duplicateRaceIdsToDelete.delete(raceEntity.id);

    if (existing && !createdRaceIds.has(raceEntity.id)) {
      updatedRaceIds.add(raceEntity.id);
    } else {
      createdRaceIds.add(raceEntity.id);
    }
  }

  for (const writtenId of abilitiesToWrite.keys()) {
    obsoleteAbilityIdsToDelete.delete(writtenId);
  }

  const entitiesToCommit: CompendiumEntity[] = [
    ...Array.from(abilitiesToWrite.values()),
    ...Array.from(racesToWrite.values()),
  ];
  const idsToDelete = Array.from(
    new Set([...obsoleteAbilityIdsToDelete, ...duplicateRaceIdsToDelete]),
  );

  type BatchOp =
    | { kind: "set"; entity: CompendiumEntity }
    | { kind: "delete"; id: string };
  const batchOps: BatchOp[] = [
    ...entitiesToCommit.map((entity) => ({ kind: "set" as const, entity })),
    ...idsToDelete.map((id) => ({ kind: "delete" as const, id })),
  ];

  for (let i = 0; i < batchOps.length; i += 400) {
    const batch = db.batch();
    const slice = batchOps.slice(i, i + 400);
    for (const op of slice) {
      if (op.kind === "set") {
        batch.set(targetCol.doc(op.entity.id), stripUndefinedDeep(op.entity));
      } else {
        batch.delete(targetCol.doc(op.id));
      }
    }
    await batch.commit();
  }

  if (scope === "global" && batchOps.length > 0) {
    const upsertedMap = new Map(entitiesToCommit.map((e) => [e.id, e]));
    const deletedSet = new Set(idsToDelete);
    await patchGlobalSnapshot((entries) => {
      const next: CompendiumEntity[] = [];
      const seen = new Set<string>();
      for (const existing of entries) {
        if (deletedSet.has(existing.id)) continue;
        const replacement = upsertedMap.get(existing.id);
        if (replacement) {
          next.push(replacement);
          seen.add(existing.id);
        } else {
          next.push(existing);
        }
      }
      for (const [id, entity] of upsertedMap) {
        if (!seen.has(id)) {
          next.push(entity);
        }
      }
      return next;
    });
  }

  return {
    scope,
    createdCount: createdRaceIds.size,
    updatedCount: updatedRaceIds.size,
    createdAbilitiesCount: createdAbilityIds.size,
    updatedAbilitiesCount: updatedAbilityIds.size,
    removedAbilitiesCount: obsoleteAbilityIdsToDelete.size,
    totalProcessed: items.length,
  };
}

export interface ImportItemsBatchResult {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  totalProcessed: number;
}

/**
 * Importa itens em lote no Firestore usando WriteBatch (até 400 operações por batch)
 * e atualiza o snapshot global uma única vez ao final.
 * Upsert por `id` ou `name` normalizado, preservando thumbnail existente quando omitida
 * e removendo eventuais duplicatas com o mesmo nome normalizado.
 */
export async function importItemsBatch(
  user: ServerAuthUser,
  items: ItemImportItem[],
  options: { targetScope?: "global" | "user" } = {},
): Promise<ImportItemsBatchResult> {
  const scope: "global" | "user" =
    options.targetScope === "global" && user.isAdmin ? "global" : "user";

  if (!isFirebaseAdminConfigured() || items.length === 0) {
    return {
      scope,
      createdCount: 0,
      updatedCount: 0,
      totalProcessed: 0,
    };
  }

  const db = getAdminDb();
  const targetCol =
    scope === "global" ? getGlobalCollection() : getUserCollection(user.uid);
  const nowIso = new Date().toISOString();

  const globalBundle = await fetchGlobalEntriesWithVersionRaw();
  const userBundle =
    scope === "user"
      ? await fetchUserEntriesWithVersionRaw(user.uid)
      : { entries: [] as CompendiumEntity[], version: "0:empty" };

  const targetEntries =
    scope === "global" ? globalBundle.entries : userBundle.entries;

  const existingItemsById = new Map<string, ItemEntity>();
  const existingItemsByName = new Map<string, ItemEntity[]>();

  for (const entry of targetEntries) {
    if (entry.category === "itens") {
      existingItemsById.set(entry.id, entry);
      const nameKey = normalizeItemLookupKey(entry.name);
      if (nameKey) {
        const list = existingItemsByName.get(nameKey);
        if (list) list.push(entry);
        else existingItemsByName.set(nameKey, [entry]);
      }
    }
  }

  const itemsToWrite = new Map<string, ItemEntity>();
  const duplicateIdsToDelete = new Set<string>();
  const createdItemIds = new Set<string>();
  const updatedItemIds = new Set<string>();

  for (const item of items) {
    const nameKey = normalizeItemLookupKey(item.name);
    const matchesByName = nameKey
      ? (existingItemsByName.get(nameKey) ?? [])
      : [];
    const existingById = item.id ? existingItemsById.get(item.id) : undefined;
    const existing = existingById ?? matchesByName[0];

    const itemId =
      existing?.id ?? item.id ?? generateEntityId("itens", item.name);

    for (const dup of matchesByName) {
      if (dup.id !== itemId) {
        duplicateIdsToDelete.add(dup.id);
      }
    }

    const fallbackThumb =
      existing?.thumbnail ||
      matchesByName.find((m) => m.thumbnail?.trim())?.thumbnail ||
      "";
    const mergedThumbnail = item.thumbnail || fallbackThumb;
    const mergedClassification =
      item.classification ?? existing?.classification;

    const itemEntity: ItemEntity = {
      id: itemId,
      category: "itens",
      dmScreen: item.dmScreen || matchesByName.some((m) => m.dmScreen),
      name: item.name,
      shortDescription: item.shortDescription,
      tags: normalizeTags(item.tags),
      thumbnail: mergedThumbnail,
      completeDescription: item.completeDescription,
      scope,
      originId: existing?.originId ?? null,
      isModified: Boolean(existing?.isModified),
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      type: item.type,
      effect: item.effect,
      gold: item.gold,
      ev: item.ev,
      ...(mergedClassification ? { classification: mergedClassification } : {}),
    };

    existingItemsById.set(itemEntity.id, itemEntity);
    if (nameKey) existingItemsByName.set(nameKey, [itemEntity]);
    itemsToWrite.set(itemEntity.id, itemEntity);
    duplicateIdsToDelete.delete(itemEntity.id);

    if (existing && !createdItemIds.has(itemEntity.id)) {
      updatedItemIds.add(itemEntity.id);
    } else {
      createdItemIds.add(itemEntity.id);
    }
  }

  const entitiesToCommit: CompendiumEntity[] = Array.from(
    itemsToWrite.values(),
  );
  const idsToDelete = Array.from(duplicateIdsToDelete);

  type BatchOp =
    | { kind: "set"; entity: CompendiumEntity }
    | { kind: "delete"; id: string };
  const batchOps: BatchOp[] = [
    ...entitiesToCommit.map((entity) => ({ kind: "set" as const, entity })),
    ...idsToDelete.map((id) => ({ kind: "delete" as const, id })),
  ];

  for (let i = 0; i < batchOps.length; i += 400) {
    const batch = db.batch();
    const slice = batchOps.slice(i, i + 400);
    for (const op of slice) {
      if (op.kind === "set") {
        batch.set(targetCol.doc(op.entity.id), stripUndefinedDeep(op.entity));
      } else {
        batch.delete(targetCol.doc(op.id));
      }
    }
    await batch.commit();
  }

  if (scope === "global" && batchOps.length > 0) {
    const upsertedMap = new Map(entitiesToCommit.map((e) => [e.id, e]));
    await patchGlobalSnapshot((entries) => {
      const next: CompendiumEntity[] = [];
      const seen = new Set<string>();
      for (const existing of entries) {
        if (duplicateIdsToDelete.has(existing.id)) continue;
        const replacement = upsertedMap.get(existing.id);
        if (replacement) {
          next.push(replacement);
          seen.add(existing.id);
        } else {
          next.push(existing);
        }
      }
      for (const [id, entity] of upsertedMap) {
        if (!seen.has(id)) {
          next.push(entity);
        }
      }
      return next;
    });
  }

  return {
    scope,
    createdCount: createdItemIds.size,
    updatedCount: updatedItemIds.size,
    totalProcessed: items.length,
  };
}
