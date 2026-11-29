import nextEnv from "@next/env";
import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  CompendiumIconMatcher,
  type MatchableEntity,
  TARGET_ICON_CATEGORIES,
} from "./lib/icon-matcher.ts";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const GLOBAL_COLLECTION = "compendiumGlobal";
const META_COLLECTION = "compendiumMeta";
const GLOBAL_MANIFEST_DOC = "global-manifest";
const GLOBAL_CHUNK_PREFIX = "global-chunk-";
const MAX_SNAPSHOT_CHUNK_BYTES = 550_000;

const DRY_RUN = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");

function stripWrappingQuotes(value?: string): string | undefined {
  if (!value) return undefined;
  let cleaned = value.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || undefined;
}

function getDb() {
  if (getApps().length === 0) {
    const projectId = stripWrappingQuotes(
      process.env.FIREBASE_ADMIN_PROJECT_ID ??
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    );
    const clientEmail = stripWrappingQuotes(
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    );
    const rawKey = stripWrappingQuotes(process.env.FIREBASE_ADMIN_PRIVATE_KEY);
    const privateKey = rawKey
      ?.replace(/\\\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\r\n/g, "\n");

    if (!projectId || !clientEmail || !privateKey) {
      throw new Error(
        "Variáveis FIREBASE_ADMIN_* ausentes no .env/.env.local.",
      );
    }

    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  return getFirestore(getApp());
}

function shouldReplaceThumbnail(currentThumbnail: unknown): boolean {
  if (FORCE) return true;
  if (typeof currentThumbnail !== "string") return true;
  const trimmed = currentThumbnail.trim();
  if (!trimmed || trimmed === "undefined") return true;
  // Substitui ícones legados (/icons/...) mas preserva edições manuais (/new-icons/... ou http(s)://)
  if (trimmed.startsWith("/icons/")) return true;
  if (!trimmed.startsWith("/") && !trimmed.startsWith("http")) return true;
  return false;
}

function splitIntoChunks(entries: Record<string, unknown>[]): string[] {
  const chunks: string[] = [];
  let currentBatch: Record<string, unknown>[] = [];
  let currentBytes = 2;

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

async function rebuildGlobalSnapshot(
  db: FirebaseFirestore.Firestore,
  allEntries: Record<string, unknown>[],
) {
  const metaCol = db.collection(META_COLLECTION);
  const existingManifest = await metaCol.doc(GLOBAL_MANIFEST_DOC).get();
  const prevChunkCount = existingManifest.exists
    ? Number(existingManifest.data()?.chunkCount ?? 0)
    : 0;

  const version = Date.now();
  const chunks = splitIntoChunks(allEntries);
  const batch = db.batch();

  for (let i = 0; i < chunks.length; i++) {
    batch.set(metaCol.doc(`${GLOBAL_CHUNK_PREFIX}${i}`), {
      index: i,
      version,
      payload: chunks[i],
    });
  }

  for (let i = chunks.length; i < prevChunkCount; i++) {
    batch.delete(metaCol.doc(`${GLOBAL_CHUNK_PREFIX}${i}`));
  }

  batch.set(metaCol.doc(GLOBAL_MANIFEST_DOC), {
    version,
    chunkCount: chunks.length,
    totalEntries: allEntries.length,
    updatedAt: new Date(version).toISOString(),
  });

  await batch.commit();
  console.log(
    `Snapshot global reconstruído em ${META_COLLECTION} (${chunks.length} chunk(s), versão ${version}).`,
  );
}

async function main() {
  const matcher = new CompendiumIconMatcher();
  console.log(`Ícones indexados em public/new-icons: ${matcher.totalIcons}`);

  const db = getDb();
  const snap = await db.collection(GLOBAL_COLLECTION).get();
  console.log(`Documentos lidos de ${GLOBAL_COLLECTION}: ${snap.docs.length}`);

  const nowIso = new Date().toISOString();
  const allUpdatedEntities: Record<string, unknown>[] = [];
  const updates: Array<{
    ref: FirebaseFirestore.DocumentReference;
    id: string;
    category: string;
    name: string;
    thumbnail: string;
  }> = [];

  const statsByCategory: Record<
    string,
    { total: number; updated: number; skipped: number }
  > = {};

  for (const docSnap of snap.docs) {
    const data = docSnap.data() as Record<string, unknown>;
    const id = docSnap.id;
    const category = String(data.category ?? "");
    const name = String(data.name ?? "");

    statsByCategory[category] = statsByCategory[category] ?? {
      total: 0,
      updated: 0,
      skipped: 0,
    };
    statsByCategory[category].total += 1;

    if (
      !TARGET_ICON_CATEGORIES.has(category) ||
      !shouldReplaceThumbnail(data.thumbnail)
    ) {
      statsByCategory[category].skipped += 1;
      allUpdatedEntities.push({ ...data, id });
      continue;
    }

    const matchable: MatchableEntity = {
      id,
      category,
      name,
      shortDescription: String(data.shortDescription ?? ""),
      completeDescription: String(data.completeDescription ?? ""),
      type: typeof data.type === "string" ? data.type : undefined,
      tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
      biome: typeof data.biome === "string" ? data.biome : undefined,
      effect: typeof data.effect === "string" ? data.effect : undefined,
      primaryAttribute:
        typeof data.primaryAttribute === "string"
          ? data.primaryAttribute
          : undefined,
    };

    const chosenIcon = matcher.match(matchable);
    if (!chosenIcon) {
      statsByCategory[category].skipped += 1;
      allUpdatedEntities.push({ ...data, id });
      continue;
    }

    if (!matcher.exists(chosenIcon)) {
      throw new Error(
        `Ícone inexistente em disco para ${id} (${name}): ${chosenIcon}`,
      );
    }

    statsByCategory[category].updated += 1;
    updates.push({
      ref: docSnap.ref,
      id,
      category,
      name,
      thumbnail: chosenIcon,
    });
    allUpdatedEntities.push({
      ...data,
      id,
      thumbnail: chosenIcon,
      updatedAt: nowIso,
    });
  }

  console.log("\nResumo por categoria:");
  console.table(statsByCategory);
  console.log(`Total de documentos a atualizar: ${updates.length}`);

  // Amostra por categoria para conferência
  for (const cat of TARGET_ICON_CATEGORIES) {
    const sample = updates.filter((u) => u.category === cat).slice(0, 6);
    if (sample.length > 0) {
      console.log(`\nAmostra [${cat}]:`);
      for (const s of sample) {
        console.log(`  - ${s.name} -> ${s.thumbnail}`);
      }
    }
  }

  if (DRY_RUN) {
    console.log("\n--dry-run ativo: nenhuma escrita foi feita no Firestore.");
    return;
  }

  // Gravar atualizações em lotes de 400 (apenas thumbnail e updatedAt)
  for (let i = 0; i < updates.length; i += 400) {
    const batch = db.batch();
    const slice = updates.slice(i, i + 400);
    for (const item of slice) {
      batch.update(item.ref, {
        thumbnail: item.thumbnail,
        updatedAt: nowIso,
      });
    }
    await batch.commit();
    console.log(
      `Atualizados ${Math.min(i + 400, updates.length)} / ${updates.length}...`,
    );
  }

  // Reconstruir o snapshot global para sincronização offline-first
  await rebuildGlobalSnapshot(db, allUpdatedEntities);
  console.log("Concluído com sucesso!");
}

main().catch((err) => {
  console.error("Erro ao atribuir ícones:", err);
  process.exit(1);
});
