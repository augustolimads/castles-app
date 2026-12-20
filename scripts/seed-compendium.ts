import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import nextEnv from "@next/env";
import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { charClasses } from "../archive/legacy-data/charClasses.ts";
import { dmTopics } from "../archive/legacy-data/dmTopics.ts";
import { spells as legacySpells } from "../archive/legacy-data/feiticos.ts";
import { items as legacyItems } from "../archive/legacy-data/items.ts";
import { monsters } from "../archive/legacy-data/monsters.ts";
import { races } from "../archive/legacy-data/races.ts";
import { spellsByClass } from "../src/modules/data/gameData.ts";
import {
  CompendiumIconMatcher,
  type MatchableEntity,
  TARGET_ICON_CATEGORIES,
} from "./lib/icon-matcher.ts";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const GLOBAL_COLLECTION = "compendiumGlobal";
const DRY_RUN = process.argv.includes("--dry-run");

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function shortHash(seed: string): string {
  return createHash("sha1").update(seed).digest("hex").slice(0, 8);
}

function makeId(prefix: string, name: string, uniqueSeed: string): string {
  const slug = slugify(name) || "sem-nome";
  return `${prefix}-${slug}-${shortHash(uniqueSeed)}`;
}

function normalizeTags(tags: string[]): string[] {
  return tags
    .map((t) => t.trim().toLowerCase())
    .filter((t) => Boolean(t) && t !== "undefined")
    .filter((t, idx, arr) => arr.indexOf(t) === idx);
}

function parseFirstInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/\./g, "");
  const match = cleaned.match(/-?\d+/);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function titleCaseMonster(raw: string): string {
  const lower = raw.trim().toLowerCase();
  return lower.replace(
    /(^|\s|[-/(])([a-zà-ú])/g,
    (_, sep, ch) => `${sep}${ch.toUpperCase()}`,
  );
}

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

type SeedEntity = Record<string, unknown> & { id: string; category: string };

function buildSeedEntities(): SeedEntity[] {
  const nowIso = new Date().toISOString();
  const entities: SeedEntity[] = [];

  const baseMeta = {
    scope: "global",
    originId: null,
    isModified: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // 1. Regras (dmTopics.ts)
  for (const topic of dmTopics) {
    const id = makeId("rule", topic.title, `dmTopic:${topic.id}`);
    entities.push({
      ...baseMeta,
      id,
      category: "regras",
      dmScreen: true,
      name: topic.title,
      shortDescription: topic.subtitle || "",
      tags: normalizeTags(topic.quickInfo),
      thumbnail: "",
      completeDescription: topic.details.join("\n\n"),
    });
  }

  // 2. Itens (items.ts)
  for (const item of legacyItems) {
    const id = makeId(
      "item",
      item.name,
      `item:${item.id}:${item.type}:${item.name}`,
    );
    const rawTags =
      typeof item.tags === "string" && item.tags !== "undefined"
        ? item.tags.split(",")
        : [];
    const iconValue =
      item.icon && item.icon !== "undefined" ? `/icons/${item.icon}.webp` : "";

    entities.push({
      ...baseMeta,
      id,
      category: "itens",
      dmScreen: false,
      name: item.name,
      shortDescription: item.obs || "",
      type: item.type || "equipamento",
      effect: item.effect || "",
      gold:
        typeof item.gold === "number" && !Number.isNaN(item.gold)
          ? item.gold
          : 0,
      ev:
        typeof item.ev === "number" && !Number.isNaN(item.ev) ? item.ev : null,
      tags: normalizeTags([...rawTags, ...(item.proficience ?? [])]),
      thumbnail: iconValue,
      completeDescription: item.obs || "",
    });
  }

  // 3. Feitiços (spells-example.json + feiticos.ts + gameData.ts spellsByClass)
  // Agrupados por nome normalizado (slug) em um único documento com múltiplas classes/níveis
  const spellsMap = new Map<
    string,
    {
      name: string;
      classes: Array<{
        type: "clerigo" | "druida" | "mago" | "ilusionista";
        level: number;
      }>;
      shortDescription: string;
      completeDescription: string;
    }
  >();

  const upsertSeedSpell = (entry: {
    name: string;
    level: number;
    type: "clerigo" | "druida" | "mago" | "ilusionista";
    shortDescription: string;
    completeDescription: string;
  }) => {
    const key = slugify(entry.name);
    const existing = spellsMap.get(key);
    if (!existing) {
      spellsMap.set(key, {
        name: entry.name,
        classes: [{ type: entry.type, level: entry.level }],
        shortDescription: entry.shortDescription || "",
        completeDescription: entry.completeDescription || "",
      });
      return;
    }
    const hasPair = existing.classes.some(
      (c) => c.type === entry.type && c.level === entry.level,
    );
    if (!hasPair) {
      existing.classes.push({ type: entry.type, level: entry.level });
    }
    if (!existing.shortDescription && entry.shortDescription) {
      existing.shortDescription = entry.shortDescription;
    }
    if (!existing.completeDescription && entry.completeDescription) {
      existing.completeDescription = entry.completeDescription;
    }
  };

  const exampleSpellsPath = resolve(
    process.cwd(),
    "archive/legacy-data/spells-example.json",
  );
  const exampleSpells = JSON.parse(
    readFileSync(exampleSpellsPath, "utf8"),
  ) as Array<{
    name: string;
    level: number;
    shortDescription: string;
    completeDescription: string;
    type: "clerigo" | "druida" | "mago" | "ilusionista";
  }>;

  for (const sp of [...exampleSpells, ...legacySpells]) {
    upsertSeedSpell({
      name: sp.name,
      level: sp.level,
      type: sp.type,
      shortDescription: sp.shortDescription || "",
      completeDescription: sp.completeDescription || "",
    });
  }

  for (const [casterType, levelsObj] of Object.entries(spellsByClass)) {
    const validType = casterType as
      | "clerigo"
      | "druida"
      | "mago"
      | "ilusionista";
    for (const [lvlStr, names] of Object.entries(levelsObj)) {
      const level = Number.parseInt(lvlStr, 10) || 0;
      for (const rawName of names) {
        const formattedName =
          rawName.charAt(0).toUpperCase() + rawName.slice(1);
        upsertSeedSpell({
          name: formattedName,
          level,
          type: validType,
          shortDescription: "",
          completeDescription: "",
        });
      }
    }
  }

  for (const [key, sp] of spellsMap.entries()) {
    const primary = sp.classes[0];
    const id = makeId("spell", sp.name, `spell:${key}`);
    const classTags = sp.classes.flatMap((c) => [c.type, `nivel-${c.level}`]);
    entities.push({
      ...baseMeta,
      id,
      category: "feitiços",
      dmScreen: false,
      level: primary.level,
      name: sp.name,
      type: primary.type,
      classes: sp.classes,
      shortDescription: sp.shortDescription,
      tags: normalizeTags(classTags),
      thumbnail: "",
      completeDescription: sp.completeDescription,
    });
  }

  // 4. Raças + Habilidades raciais (races.ts)
  for (const race of races) {
    const traitIds: string[] = [];

    for (const trait of race.traits) {
      const abilityId = makeId(
        "ability",
        trait.title,
        `race-ability:${race.id}:${trait.id}:${trait.title}`,
      );
      traitIds.push(abilityId);
      entities.push({
        ...baseMeta,
        id: abilityId,
        category: "habilidades",
        dmScreen: false,
        name: trait.title,
        shortDescription: `Habilidade racial (${race.name})`,
        type: race.name,
        tags: normalizeTags([slugify(race.name), "racial"]),
        thumbnail: "",
        completeDescription: trait.description || "",
      });
    }

    const languages = race.languages
      .split(/,|\be\b/i)
      .map((s) => s.trim())
      .filter(Boolean);

    const raceId = makeId("race", race.name, `race:${race.id}`);
    entities.push({
      ...baseMeta,
      id: raceId,
      category: "raças",
      dmScreen: false,
      attributes: race.attributeMod || "",
      name: race.name,
      shortDescription: race.attributeMod || "",
      languages,
      size: race.size || "",
      movement: race.movement || "",
      typicalClasses: race.typicalClasses || "",
      classMod: race.classMod || "",
      vision: race.vision || "",
      tags: normalizeTags([slugify(race.name)]),
      thumbnail: "",
      completeDescription: "",
      traits: traitIds,
    });
  }

  // 5. Classes + Habilidades de classe (charClasses.ts)
  for (const cls of charClasses) {
    const traitIds: string[] = [];

    const normalizedLevels = cls.levels.map((lvl) => {
      for (const ab of lvl.abilities) {
        const abilityId = makeId(
          "ability",
          ab.name,
          `class-ability:${cls.id}:${lvl.level}:${ab.id}:${ab.name}`,
        );
        traitIds.push(abilityId);
        const checkNote =
          ab.check && ab.check !== "-" ? `Teste: ${ab.check}` : "";
        entities.push({
          ...baseMeta,
          id: abilityId,
          category: "habilidades",
          dmScreen: false,
          name: ab.name,
          shortDescription: checkNote,
          type: `${cls.name}-${lvl.level}`,
          tags: normalizeTags([
            slugify(cls.name),
            `nivel-${lvl.level}`,
            "classe",
          ]),
          thumbnail: "",
          completeDescription: ab.description || "",
        });
      }

      return {
        level: lvl.level,
        newHP: lvl.hp,
        attackBonus: parseFirstInt(String(lvl.attackBonus), 0),
        experience: lvl.experience,
      };
    });

    const classId = makeId("class", cls.name, `class:${cls.id}`);
    entities.push({
      ...baseMeta,
      id: classId,
      category: "classes",
      dmScreen: false,
      name: cls.name,
      shortDescription: `${cls.hitDice} • Atributo primário: ${cls.primaryAttribute}`,
      hitDice: cls.hitDice || "",
      disposition: cls.disposition || "",
      primaryAttribute: cls.primaryAttribute || "",
      weapons: cls.armas || "",
      armor: cls.armaduras || "",
      tags: normalizeTags([slugify(cls.name), slugify(cls.primaryAttribute)]),
      thumbnail: "",
      completeDescription: "",
      levels: normalizedLevels,
      traits: traitIds,
    });
  }

  // 6. Monstros + Habilidades de monstros (monsters.ts)
  for (const monster of monsters) {
    const displayName = titleCaseMonster(monster.nome);
    const traitIds: string[] = [];

    const rawAbilities = (monster.habilidades || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => Boolean(s) && s !== "-" && s !== "N/A");

    for (const [idx, abName] of rawAbilities.entries()) {
      const abilityId = makeId(
        "ability",
        abName,
        `monster-ability:${monster.id}:${idx}:${abName}`,
      );
      traitIds.push(abilityId);
      entities.push({
        ...baseMeta,
        id: abilityId,
        category: "habilidades",
        dmScreen: false,
        name: abName,
        shortDescription: `Habilidade de ${displayName}`,
        type: displayName,
        tags: normalizeTags([slugify(displayName), "monstro"]),
        thumbnail: "",
        completeDescription: "",
      });
    }

    const cleanMovement = (monster.movimento || "")
      .replace(/\s*Disposição:.*$/i, "")
      .trim();
    const savingThrow = (monster.jp || "").trim().toUpperCase().startsWith("M")
      ? "mental"
      : "físico";

    const rawDetails = [
      monster.ataques ? `- **Ataques:** ${monster.ataques}` : null,
      monster.tamanho ? `- **Tamanho:** ${monster.tamanho}` : null,
      monster.nivel ? `- **DV original:** ${monster.nivel}` : null,
      monster.pv ? `- **PV original:** ${monster.pv}` : null,
      monster.habilidades
        ? `- **Habilidades (texto original):** ${monster.habilidades}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    const monsterId = makeId("monster", displayName, `monster:${monster.id}`);
    entities.push({
      ...baseMeta,
      id: monsterId,
      category: "monstros",
      dmScreen: false,
      name: displayName,
      level: parseFirstInt(monster.nivel, 0),
      ac: parseFirstInt(monster.ca, 10),
      hp: parseFirstInt(monster.pv, 1),
      mr: parseFirstInt(monster.rm, 0),
      savingThrow,
      inteligencia: monster.inteligencia || "",
      movement: cleanMovement,
      disposition: monster.disposicao || "",
      sanity: monster.sanidade || "",
      weather: monster.clima || "",
      biome: monster.bioma || "",
      xp: monster.xp || "",
      treasure: monster.tesouros || "",
      quantity: monster.numero || "",
      shortDescription: monster.ataques || monster.tamanho || "",
      tags: normalizeTags([
        ...(monster.bioma ? monster.bioma.split(",") : []),
        ...(monster.clima ? monster.clima.split(",") : []),
      ]),
      thumbnail: "",
      completeDescription: rawDetails,
      traits: traitIds,
    });
  }

  // Atribuir ícones de public/new-icons/* para todas as categorias elegíveis
  // (itens, feitiços, habilidades, monstros, raças, classes — exclui regras e listas)
  const iconMatcher = new CompendiumIconMatcher();
  for (const entity of entities) {
    if (!TARGET_ICON_CATEGORIES.has(entity.category)) continue;
    const chosen = iconMatcher.match(entity as unknown as MatchableEntity);
    if (chosen) {
      entity.thumbnail = chosen;
    }
  }

  return entities;
}

async function deleteCollectionInBatches(
  db: FirebaseFirestore.Firestore,
  colRef: FirebaseFirestore.CollectionReference,
): Promise<number> {
  const snap = await colRef.get();
  if (snap.empty) return 0;

  let deleted = 0;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    const chunk = snap.docs.slice(i, i + 400);
    for (const docSnap of chunk) {
      batch.delete(docSnap.ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

async function main() {
  const entities = buildSeedEntities();

  // Validar ausência de undefined e integridade de traits
  const abilityIds = new Set(
    entities.filter((e) => e.category === "habilidades").map((e) => e.id),
  );
  const byCategory: Record<string, number> = {};

  for (const entity of entities) {
    byCategory[entity.category] = (byCategory[entity.category] ?? 0) + 1;

    for (const [k, v] of Object.entries(entity)) {
      if (v === undefined) {
        throw new Error(`Campo undefined em ${entity.id}.${k}`);
      }
    }

    if (Array.isArray(entity.traits)) {
      for (const tid of entity.traits as string[]) {
        if (!abilityIds.has(tid)) {
          throw new Error(`Trait órfão ${tid} em ${entity.id}`);
        }
      }
    }
  }

  console.log("Resumo do seed gerado:");
  console.table(byCategory);
  console.log(`Total de documentos: ${entities.length}`);

  if (DRY_RUN) {
    console.log("--dry-run ativo: nenhuma escrita foi feita no Firestore.");
    return;
  }

  const db = getDb();

  // 1. Limpar compêndio global anterior e compêndios antigos de usuários
  const deletedGlobal = await deleteCollectionInBatches(
    db,
    db.collection(GLOBAL_COLLECTION),
  );
  console.log(`Removidos ${deletedGlobal} documentos de ${GLOBAL_COLLECTION}.`);

  const usersSnap = await db.collection("users").get();
  let deletedUserOld = 0;
  for (const userDoc of usersSnap.docs) {
    deletedUserOld += await deleteCollectionInBatches(
      db,
      userDoc.ref.collection("compendiumV2"),
    );
    deletedUserOld += await deleteCollectionInBatches(
      db,
      userDoc.ref.collection("compendium"),
    );
  }
  console.log(
    `Removidos ${deletedUserOld} documentos antigos de usuários (compendiumV2/compendium).`,
  );

  // 2. Gravar novo catálogo global em lotes de 400
  const globalCol = db.collection(GLOBAL_COLLECTION);
  for (let i = 0; i < entities.length; i += 400) {
    const batch = db.batch();
    const chunk = entities.slice(i, i + 400);
    for (const entity of chunk) {
      batch.set(globalCol.doc(entity.id), entity);
    }
    await batch.commit();
    console.log(
      `Gravados ${Math.min(i + 400, entities.length)} / ${entities.length}...`,
    );
  }

  console.log("Seed do Compendium concluído com sucesso!");
}

main().catch((err) => {
  console.error("Erro no seed:", err);
  process.exit(1);
});
