import type { TaleSpireMiniData } from "@/modules/talespire/types";
import { normalizeTags, type SavingThrowType, slugify } from "./types";

export const MONSTER_IMPORT_BATCH_SIZE = 100;
export const MAX_MONSTERS_PER_API_BATCH = 200;

export interface MonsterImportItem {
  id?: string;
  name: string;
  shortDescription: string;
  completeDescription: string;
  dmScreen: boolean;
  thumbnail: string;
  tags: string[];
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
  /** Pode conter IDs de habilidades já existentes OU nomes de habilidades (criadas automaticamente) */
  traits: string[];
  taleSpireMini?: TaleSpireMiniData;
}

export interface MonsterImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseMonsterImportResult =
  | {
      ok: true;
      monsters: MonsterImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: MonsterImportValidationError[];
    };

export function normalizeMonsterLookupKey(name: string): string {
  return slugify(name.trim());
}

function toFiniteNumber(value: unknown, fallback: number): number | null {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeSavingThrow(value: unknown): SavingThrowType | null {
  if (value === undefined || value === null || value === "") return "físico";
  if (typeof value !== "string") return null;
  const norm = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (norm === "mental" || norm === "m") return "mental";
  if (norm === "fisico" || norm === "f") return "físico";
  return null;
}

function parseStringList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean)
      .filter((item, idx, list) => list.indexOf(item) === idx);
  }
  return null;
}

/**
 * Valida e normaliza um JSON (texto ou objeto já parseado) no formato estrito
 * de Monstros do Compendium v2.
 * Aceita `[ ... ]` ou `{ "monsters": [ ... ] }`.
 */
export function parseMonsterImportJson(
  input: string | unknown,
): ParseMonsterImportResult {
  let parsed: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) {
      return {
        ok: false,
        errors: [{ index: -1, message: "O conteúdo JSON está vazio." }],
      };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (error) {
      return {
        ok: false,
        errors: [
          {
            index: -1,
            message: `JSON inválido: ${error instanceof Error ? error.message : "erro de sintaxe"}`,
          },
        ],
      };
    }
  }

  let rawList: unknown[];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "monsters" in parsed &&
    Array.isArray((parsed as { monsters: unknown }).monsters)
  ) {
    rawList = (parsed as { monsters: unknown[] }).monsters;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de monstros `[...]` ou um objeto `{ "monsters": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message: "A lista de monstros está vazia.",
        },
      ],
    };
  }

  const errors: MonsterImportValidationError[] = [];
  const warnings: string[] = [];
  const monsters: MonsterImportItem[] = [];
  const seenNames = new Map<string, number>();

  rawList.forEach((rawItem, idx) => {
    const humanIndex = idx + 1;

    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
      errors.push({
        index: idx,
        message: `Item #${humanIndex}: deve ser um objeto JSON.`,
      });
      return;
    }

    const obj = rawItem as Record<string, unknown>;

    if (obj.category !== undefined && obj.category !== "monstros") {
      errors.push({
        index: idx,
        name: typeof obj.name === "string" ? obj.name : undefined,
        message: `Item #${humanIndex}: category deve ser "monstros" (ou omitido).`,
      });
      return;
    }

    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) {
      errors.push({
        index: idx,
        message: `Item #${humanIndex}: campo obrigatório "name" ausente ou vazio.`,
      });
      return;
    }

    const level = toFiniteNumber(obj.level, 1);
    const ac = toFiniteNumber(obj.ac, 10);
    const hp = toFiniteNumber(obj.hp, 1);
    const mr = toFiniteNumber(obj.mr, 0);

    if (level === null || ac === null || hp === null || mr === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campos level, ac, hp e mr devem ser numéricos.`,
      });
      return;
    }

    const savingThrow = normalizeSavingThrow(obj.savingThrow);
    if (!savingThrow) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): savingThrow deve ser "físico" ou "mental".`,
      });
      return;
    }

    const rawTags = parseStringList(obj.tags);
    if (rawTags === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): tags deve ser um array de strings.`,
      });
      return;
    }

    const rawTraits = parseStringList(obj.traits);
    if (rawTraits === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): traits deve ser um array de strings (IDs ou nomes de habilidades).`,
      });
      return;
    }

    const nameKey = normalizeMonsterLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome duplicado no mesmo JSON: "${name}" (itens #${seenNames.get(nameKey)} e #${humanIndex}) — o último prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    let taleSpireMini: TaleSpireMiniData | undefined;
    if (obj.taleSpireMini && typeof obj.taleSpireMini === "object") {
      const mini = obj.taleSpireMini as Record<string, unknown>;
      if (
        typeof mini.blueprintUrl === "string" &&
        mini.blueprintUrl.trim().startsWith("talespire://")
      ) {
        taleSpireMini = {
          blueprintUrl: mini.blueprintUrl.trim(),
          creatureInfo:
            mini.creatureInfo && typeof mini.creatureInfo === "object"
              ? (mini.creatureInfo as TaleSpireMiniData["creatureInfo"])
              : undefined,
          originalName:
            typeof mini.originalName === "string"
              ? mini.originalName.trim() || undefined
              : undefined,
          isUnique: Boolean(mini.isUnique),
          linkedAt:
            typeof mini.linkedAt === "string" && mini.linkedAt
              ? mini.linkedAt
              : new Date().toISOString(),
        };
      }
    }

    monsters.push({
      id:
        typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : undefined,
      name,
      shortDescription:
        typeof obj.shortDescription === "string"
          ? obj.shortDescription.trim()
          : "",
      completeDescription:
        typeof obj.completeDescription === "string"
          ? obj.completeDescription.trim()
          : "",
      dmScreen: Boolean(obj.dmScreen),
      thumbnail: typeof obj.thumbnail === "string" ? obj.thumbnail.trim() : "",
      tags: normalizeTags(rawTags),
      level,
      ac,
      hp: Math.max(1, hp),
      mr,
      savingThrow,
      inteligencia:
        typeof obj.inteligencia === "string" ? obj.inteligencia.trim() : "",
      movement: typeof obj.movement === "string" ? obj.movement.trim() : "",
      disposition:
        typeof obj.disposition === "string" ? obj.disposition.trim() : "",
      sanity: typeof obj.sanity === "string" ? obj.sanity.trim() : "",
      weather: typeof obj.weather === "string" ? obj.weather.trim() : "",
      biome: typeof obj.biome === "string" ? obj.biome.trim() : "",
      xp:
        typeof obj.xp === "string" || typeof obj.xp === "number"
          ? String(obj.xp).trim()
          : "",
      treasure: typeof obj.treasure === "string" ? obj.treasure.trim() : "",
      quantity: typeof obj.quantity === "string" ? obj.quantity.trim() : "",
      traits: rawTraits,
      ...(taleSpireMini ? { taleSpireMini } : {}),
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, monsters, warnings };
}

/**
 * Divide uma lista de monstros em lotes de tamanho seguro para requisições e Firestore WriteBatch.
 */
export function chunkMonsterImportItems(
  items: MonsterImportItem[],
  batchSize = MONSTER_IMPORT_BATCH_SIZE,
): MonsterImportItem[][] {
  const safeSize = Math.max(1, Math.min(batchSize, MAX_MONSTERS_PER_API_BATCH));
  const chunks: MonsterImportItem[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export const MONSTER_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Ciclope",
      shortDescription: "2 garras (1d4), por arma (3d6)",
      level: 9,
      ac: 15,
      hp: 45,
      mr: 0,
      savingThrow: "físico",
      inteligencia: "Baixa",
      movement: "12 m",
      disposition: "Caótico/Mau",
      sanity: "N/A",
      weather: "Qualquer",
      biome: "Montanhas, Cavernas",
      quantity: "1-4",
      xp: "1.200+9",
      treasure: "Tipo 6",
      tags: ["gigante", "montanhas", "cavernas"],
      traits: ["Baixa Visibilidade", "Força Descomunal"],
      completeDescription:
        "- **Ataques:** 2 garras (1d4), por arma (3d6)\n- **Tamanho:** Grande\n\n## Combate\nPossuem baixa visibilidade (-2 nos ataques), mas causam +2 em qualquer dano corpo a corpo.",
    },
    {
      name: "Goblin",
      shortDescription: "Por arma",
      level: 1,
      ac: 14,
      hp: 4,
      mr: 0,
      savingThrow: "físico",
      inteligencia: "Média",
      movement: "9 m",
      disposition: "Caótico/Mau",
      sanity: "N/A",
      weather: "Temperado",
      biome: "Subterrâneo, Florestas",
      quantity: "4-16",
      xp: "10+1",
      treasure: "Tipo 1",
      tags: ["humanoide", "subterraneo"],
      traits: ["Visão no Escuro"],
      completeDescription:
        "- **Ataques:** Por arma\n- **Tamanho:** Pequeno\n\n## Comportamento\nAtacam em emboscadas e preferem superioridade numérica.",
    },
  ],
  null,
  2,
);
