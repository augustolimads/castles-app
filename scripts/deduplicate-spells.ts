/**
 * Script de limpeza para consolidar e remover feitiços duplicados no Firestore
 * (`compendiumGlobal`), mesclando classes/níveis e tags no registro mais completo
 * e invalidando o snapshot global para reconstrução limpa.
 *
 * Uso:
 *   npx tsx scripts/deduplicate-spells.ts           # dry-run (apenas relatório)
 *   npx tsx scripts/deduplicate-spells.ts --apply   # aplica alterações no Firestore
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { mergeDuplicateSpellGroup } from "../src/modules/compendium-v2/domain/spell-dedup";
import {
  normalizeSpellClasses,
  normalizeTags,
  type SpellEntity,
  slugify,
} from "../src/modules/compendium-v2/domain/types";

const APPLY = process.argv.includes("--apply");
const GLOBAL_COLLECTION = "compendiumGlobal";
const META_COLLECTION = "compendiumMeta";

function loadEnvFile(filename: string) {
  const fullPath = resolve(process.cwd(), filename);
  if (!existsSync(fullPath)) return;
  const content = readFileSync(fullPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

function getDb() {
  if (getApps().length === 0) {
    const projectId =
      process.env.FIREBASE_PROJECT_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

    if (!projectId || !clientEmail || !privateKey) {
      throw new Error(
        "Credenciais Firebase Admin ausentes (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY).",
      );
    }

    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }
  return getFirestore();
}

function toSpellEntity(id: string, raw: Record<string, unknown>): SpellEntity {
  const classes = normalizeSpellClasses(
    raw.classes,
    raw.type,
    Number(raw.level ?? 0) || 0,
  );
  const primary = classes[0];
  return {
    id,
    category: "feitiços",
    dmScreen: Boolean(raw.dmScreen),
    name: String(raw.name ?? ""),
    shortDescription: String(raw.shortDescription ?? ""),
    tags: normalizeTags(Array.isArray(raw.tags) ? (raw.tags as string[]) : []),
    thumbnail: String(raw.thumbnail ?? ""),
    completeDescription: String(raw.completeDescription ?? ""),
    scope: "global",
    originId: null,
    isModified: false,
    createdAt: String(raw.createdAt ?? new Date(0).toISOString()),
    updatedAt: String(
      raw.updatedAt ?? raw.createdAt ?? new Date(0).toISOString(),
    ),
    level: primary.level,
    type: primary.type,
    classes,
  };
}

async function main() {
  const db = getDb();
  const snap = await db
    .collection(GLOBAL_COLLECTION)
    .where("category", "==", "feitiços")
    .get();

  const groups = new Map<string, SpellEntity[]>();
  for (const docSnap of snap.docs) {
    const spell = toSpellEntity(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
    );
    const key = slugify(spell.name.trim()) || spell.id;
    const list = groups.get(key);
    if (list) {
      list.push(spell);
    } else {
      groups.set(key, [spell]);
    }
  }

  const updates: SpellEntity[] = [];
  const deletes: string[] = [];
  const report: Array<{
    nome: string;
    mantido: string;
    removidos: number;
    classes: string;
  }> = [];

  for (const group of groups.values()) {
    if (group.length <= 1) continue;
    const { primary, redundantIds } = mergeDuplicateSpellGroup(group);
    updates.push({ ...primary, updatedAt: new Date().toISOString() });
    deletes.push(...redundantIds);
    report.push({
      nome: primary.name,
      mantido: primary.id,
      removidos: redundantIds.length,
      classes: (primary.classes ?? [])
        .map((c) => `${c.type}:${c.level}`)
        .join(", "),
    });
  }

  console.log(`Feitiços analisados: ${snap.size}`);
  console.log(`Grupos duplicados encontrados: ${report.length}`);
  console.log(`Documentos redundantes a remover: ${deletes.length}`);
  if (report.length > 0) {
    console.table(report);
  }

  if (!APPLY) {
    console.log(
      "\nModo --dry-run: nenhuma alteração foi aplicada. Execute com --apply para limpar o Firestore.",
    );
    return;
  }

  const col = db.collection(GLOBAL_COLLECTION);
  type Op =
    | { kind: "set"; entity: SpellEntity }
    | { kind: "delete"; id: string };
  const ops: Op[] = [
    ...updates.map((entity) => ({ kind: "set" as const, entity })),
    ...deletes.map((id) => ({ kind: "delete" as const, id })),
  ];

  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    const slice = ops.slice(i, i + 400);
    for (const op of slice) {
      if (op.kind === "set") {
        batch.set(col.doc(op.entity.id), op.entity);
      } else {
        batch.delete(col.doc(op.id));
      }
    }
    await batch.commit();
  }

  // Invalida o snapshot global para que o servidor reconstrua na próxima sincronização
  const metaSnap = await db.collection(META_COLLECTION).get();
  if (!metaSnap.empty) {
    const metaBatch = db.batch();
    for (const metaDoc of metaSnap.docs) {
      metaBatch.delete(metaDoc.ref);
    }
    await metaBatch.commit();
  }

  console.log("Limpeza de feitiços duplicados no Firestore concluída!");
}

main().catch((err) => {
  console.error("Erro ao deduplicar feitiços:", err);
  process.exit(1);
});
