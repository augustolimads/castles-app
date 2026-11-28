import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  type CompendiumData,
  type CompendiumEntry,
  type CompendiumListResponse,
  type CompendiumUpsertInput,
  normalizeTags,
} from "../domain/types";

interface ListQuery {
  page: number;
  perPage: number;
  search?: string;
  category?: string;
  tags?: string[];
  sort?: CompendiumListSort;
}

export type CompendiumListSort =
  | "updated_desc"
  | "nome_asc"
  | "nome_desc"
  | "category_asc"
  | "category_desc";

interface FirestoreCompendiumDoc {
  nome: string;
  nomeLower?: string;
  thumbnail: string | null;
  data: CompendiumData;
  category: CompendiumEntry["category"];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

function getCompendiumCollection(userId: string) {
  return getAdminDb()
    .collection("users")
    .doc(userId)
    .collection("compendiumV2");
}

function buildListCacheKey(userId: string, query: ListQuery): string {
  return JSON.stringify({
    userId,
    page: query.page,
    perPage: query.perPage,
    search: query.search ?? "",
    category: query.category ?? "",
    tags: query.tags ?? [],
    sort: query.sort ?? "updated_desc",
  });
}

function coerceCompendiumData(value: unknown): CompendiumEntry["data"] {
  if (value && typeof value === "object") {
    return value as CompendiumEntry["data"];
  }

  return {
    version: 1,
    format: "markdown",
    content: value == null ? "" : String(value),
  };
}

function mapDoc(id: string, docData: FirestoreCompendiumDoc): CompendiumEntry {
  return {
    id,
    nome: docData.nome ?? "",
    thumbnail: docData.thumbnail ?? null,
    data: coerceCompendiumData(docData.data),
    category: docData.category,
    tags: normalizeTags(docData.tags),
    created_at: docData.createdAt ?? new Date(0).toISOString(),
    updated_at:
      docData.updatedAt ?? docData.createdAt ?? new Date(0).toISOString(),
  };
}

export async function listCompendiumEntries(
  userId: string,
  query: ListQuery,
): Promise<CompendiumListResponse> {
  const page = Math.max(1, query.page);
  const perPage = Math.min(Math.max(1, query.perPage), 50);
  const from = (page - 1) * perPage;

  const baseCol = getCompendiumCollection(userId);
  const firestoreQuery = query.category?.trim()
    ? baseCol.where("category", "==", query.category.trim())
    : baseCol;

  const snapshot = await firestoreQuery.get();
  let entries = snapshot.docs.map((item) =>
    mapDoc(item.id, item.data() as FirestoreCompendiumDoc),
  );

  const searchLower = query.search?.trim().toLowerCase();
  if (searchLower) {
    entries = entries.filter((entry) =>
      entry.nome.toLowerCase().includes(searchLower),
    );
  }

  const normalizedTags = normalizeTags(query.tags);
  if (normalizedTags.length > 0) {
    entries = entries.filter((entry) =>
      normalizedTags.every((tag) => entry.tags.includes(tag)),
    );
  }

  const sort = query.sort ?? "updated_desc";
  entries.sort((a, b) => {
    let primary = 0;
    if (sort === "nome_asc") {
      primary = a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
    } else if (sort === "nome_desc") {
      primary = b.nome.localeCompare(a.nome, "pt-BR", { sensitivity: "base" });
    } else if (sort === "category_asc") {
      primary = a.category.localeCompare(b.category, "pt-BR", {
        sensitivity: "base",
      });
    } else if (sort === "category_desc") {
      primary = b.category.localeCompare(a.category, "pt-BR", {
        sensitivity: "base",
      });
    } else {
      primary = b.updated_at.localeCompare(a.updated_at);
    }

    if (primary !== 0) return primary;
    return b.updated_at.localeCompare(a.updated_at);
  });

  const total = entries.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const paged = entries.slice(from, from + perPage);

  return {
    items: paged.map((entry) => ({
      id: entry.id,
      nome: entry.nome,
      thumbnail: entry.thumbnail,
      category: entry.category,
      tags: entry.tags,
      updated_at: entry.updated_at,
    })),
    page,
    perPage,
    total,
    totalPages,
  };
}

export async function listCompendiumEntriesCached(
  userId: string,
  query: ListQuery,
): Promise<CompendiumListResponse> {
  const cacheKey = buildListCacheKey(userId, query);
  const getCached = unstable_cache(
    async () => listCompendiumEntries(userId, query),
    ["compendium-v2-list", cacheKey],
    {
      revalidate: 60,
      tags: [`compendium-v2:${userId}`, `compendium-v2:${userId}:list`],
    },
  );

  return getCached();
}

export async function getCompendiumEntryById(
  userId: string,
  id: string,
): Promise<CompendiumEntry | null> {
  const snap = await getCompendiumCollection(userId).doc(id).get();
  if (!snap.exists) return null;

  return mapDoc(snap.id, snap.data() as FirestoreCompendiumDoc);
}

export async function getCompendiumEntryByIdCached(
  userId: string,
  id: string,
): Promise<CompendiumEntry | null> {
  const getCached = unstable_cache(
    async () => getCompendiumEntryById(userId, id),
    ["compendium-v2-item", userId, id],
    {
      revalidate: 60,
      tags: [`compendium-v2:${userId}`, `compendium-v2:${userId}:item:${id}`],
    },
  );

  return getCached();
}

export async function createCompendiumEntry(
  userId: string,
  input: CompendiumUpsertInput,
): Promise<CompendiumEntry> {
  const nowIso = new Date().toISOString();
  const docRef = getCompendiumCollection(userId).doc();
  const payload: FirestoreCompendiumDoc = {
    nome: input.nome,
    nomeLower: input.nome.toLowerCase(),
    thumbnail: input.thumbnail ?? null,
    data: input.data,
    category: input.category,
    tags: normalizeTags(input.tags),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await docRef.set(payload);

  return mapDoc(docRef.id, payload);
}

export async function updateCompendiumEntry(
  userId: string,
  id: string,
  input: Partial<CompendiumUpsertInput>,
): Promise<CompendiumEntry | null> {
  const docRef = getCompendiumCollection(userId).doc(id);
  const existing = await docRef.get();
  if (!existing.exists) return null;

  const current = existing.data() as FirestoreCompendiumDoc;
  const nowIso = new Date().toISOString();
  const nextData: FirestoreCompendiumDoc = {
    ...current,
    ...(input.nome !== undefined
      ? { nome: input.nome, nomeLower: input.nome.toLowerCase() }
      : {}),
    ...(input.thumbnail !== undefined ? { thumbnail: input.thumbnail } : {}),
    ...(input.data !== undefined ? { data: input.data } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.tags !== undefined ? { tags: normalizeTags(input.tags) } : {}),
    updatedAt: nowIso,
  };

  await docRef.set(nextData);

  return mapDoc(docRef.id, nextData);
}

export async function deleteCompendiumEntry(
  userId: string,
  id: string,
): Promise<boolean> {
  const docRef = getCompendiumCollection(userId).doc(id);
  const existing = await docRef.get();
  if (!existing.exists) return false;

  await docRef.delete();
  return true;
}
