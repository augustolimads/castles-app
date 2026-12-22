import { normalizeItemClassification } from "@/modules/fichas/item-quality";
import type { ItemClassification } from "@/modules/fichas/types";
import { ITEM_TYPES, type ItemType, normalizeTags, slugify } from "./types";

export const ITEM_IMPORT_BATCH_SIZE = 100;
export const MAX_ITEMS_PER_API_BATCH = 250;

export interface ItemImportItem {
  id?: string;
  name: string;
  type: ItemType;
  shortDescription: string;
  completeDescription: string;
  effect: string;
  gold: number;
  ev: number | null;
  classification?: ItemClassification;
  dmScreen: boolean;
  thumbnail: string;
  tags: string[];
}

export interface ItemImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseItemImportResult =
  | {
      ok: true;
      items: ItemImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: ItemImportValidationError[];
    };

export function normalizeItemLookupKey(name: string): string {
  return slugify(name.trim());
}

const ITEM_TYPE_ALIASES: Record<string, ItemType> = {
  alojamento: "alojamento",
  alojamentos: "alojamento",
  arma: "arma",
  armas: "arma",
  armadura: "armadura",
  armaduras: "armadura",
  distancia: "distancia",
  "armas-de-projetil": "distancia",
  projetil: "distancia",
  elmo: "elmo",
  elmos: "elmo",
  equipamento: "equipamento",
  equipamentos: "equipamento",
  escudo: "escudo",
  escudos: "escudo",
  estabulo: "estabulo",
  estabulos: "estabulo",
  municao: "municao",
  municoes: "municao",
  provisoes: "provisoes",
  provisao: "provisoes",
  roupas: "roupas",
  roupa: "roupas",
  tesouro: "tesouro",
  tesouros: "tesouro",
  "item-magico": "tesouro",
  transporte: "transporte",
  transportes: "transporte",
};

export function normalizeItemType(value: unknown): ItemType | null {
  if (typeof value !== "string") return null;
  const key = slugify(value.trim());
  if (!key) return null;
  if (key in ITEM_TYPE_ALIASES) {
    return ITEM_TYPE_ALIASES[key];
  }
  if ((ITEM_TYPES as readonly string[]).includes(key)) {
    return key as ItemType;
  }
  return null;
}

function parseNonNegativeNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) {
    return value >= 0 ? value : null;
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

function parseNullableEv(value: unknown): number | null | "invalid" {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return value >= 0 ? value : "invalid";
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    if (!cleaned || cleaned === "-" || cleaned === "—") return null;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return "invalid";
}

function parseTagsList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) {
    const result: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") return null;
      const trimmed = item.trim();
      if (trimmed) result.push(trimmed);
    }
    return result;
  }
  return null;
}

/**
 * Valida e normaliza um JSON (texto ou objeto já parseado) no formato
 * de Itens do Compendium v2.
 * Aceita `[ ... ]`, `{ "items": [ ... ] }` ou `{ "itens": [ ... ] }`.
 */
export function parseItemImportJson(
  input: string | unknown,
): ParseItemImportResult {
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
    "items" in parsed &&
    Array.isArray((parsed as { items: unknown }).items)
  ) {
    rawList = (parsed as { items: unknown[] }).items;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "itens" in parsed &&
    Array.isArray((parsed as { itens: unknown }).itens)
  ) {
    rawList = (parsed as { itens: unknown[] }).itens;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de itens `[...]` ou um objeto `{ "items": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [{ index: -1, message: "A lista de itens está vazia." }],
    };
  }

  const errors: ItemImportValidationError[] = [];
  const warnings: string[] = [];
  const items: ItemImportItem[] = [];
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

    if (obj.category !== undefined && obj.category !== "itens") {
      errors.push({
        index: idx,
        name: typeof obj.name === "string" ? obj.name : undefined,
        message: `Item #${humanIndex}: category deve ser "itens" (ou omitido).`,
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

    const type = normalizeItemType(obj.type);
    if (!type) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campo "type" inválido. Use um de: ${ITEM_TYPES.join(", ")}.`,
      });
      return;
    }

    const gold = parseNonNegativeNumber(obj.gold);
    if (gold === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): "gold" deve ser um número >= 0.`,
      });
      return;
    }

    const ev = parseNullableEv(obj.ev);
    if (ev === "invalid") {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): "ev" deve ser um número >= 0 ou null.`,
      });
      return;
    }

    const rawTags = parseTagsList(obj.tags);
    if (rawTags === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): "tags" deve ser um array de strings.`,
      });
      return;
    }

    let classification: ItemClassification | undefined;
    if (
      obj.classification !== undefined &&
      obj.classification !== null &&
      obj.classification !== "" &&
      obj.classification !== "comum"
    ) {
      const normalizedCls =
        typeof obj.classification === "string"
          ? normalizeItemClassification(obj.classification)
          : undefined;
      if (!normalizedCls) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"): "classification" inválida ("${String(obj.classification)}").`,
        });
        return;
      }
      classification = normalizedCls;
    }

    const nameKey = normalizeItemLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome duplicado no mesmo JSON: "${name}" (itens #${seenNames.get(nameKey)} e #${humanIndex}) — o último prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    items.push({
      id:
        typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : undefined,
      name,
      type,
      shortDescription:
        typeof obj.shortDescription === "string"
          ? obj.shortDescription.trim()
          : "",
      completeDescription:
        typeof obj.completeDescription === "string"
          ? obj.completeDescription.trim()
          : "",
      effect: typeof obj.effect === "string" ? obj.effect.trim() : "",
      gold,
      ev,
      ...(classification ? { classification } : {}),
      dmScreen: Boolean(obj.dmScreen),
      thumbnail: typeof obj.thumbnail === "string" ? obj.thumbnail.trim() : "",
      tags: normalizeTags(rawTags),
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, items, warnings };
}

export function chunkItemImportItems(
  items: ItemImportItem[],
  batchSize = ITEM_IMPORT_BATCH_SIZE,
): ItemImportItem[][] {
  const safeSize = Math.max(1, Math.min(batchSize, MAX_ITEMS_PER_API_BATCH));
  const chunks: ItemImportItem[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export const ITEM_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Espada Longa",
      type: "arma",
      effect: "1d8",
      gold: 15,
      ev: 3,
      shortDescription: "Arma corpo a corpo de uma mão, lâmina reta de aço.",
      tags: ["arma", "corpo-a-corpo", "livro-do-jogador"],
      completeDescription:
        "- **Tipo:** Arma corpo a corpo\n- **Dano:** 1d8\n- **Custo:** 15 po\n- **EV:** 3\n\nEspada versátil amplamente usada por combatentes, cavaleiros e paladinos.",
    },
    {
      name: "Poção de Cura",
      type: "tesouro",
      classification: "magica",
      effect: "Cura 1d8+1 PV",
      gold: 250,
      ev: 1,
      shortDescription:
        "Elixir mágico que restaura pontos de vida ao ser ingerido.",
      tags: ["tesouro", "pocao", "cura", "monstros-e-tesouros"],
      completeDescription:
        "- **Tipo:** Poção (Tesouro Mágico)\n- **XP:** 200 · **Valor:** 250 po\n\nRestaura 1d8+1 pontos de vida imediatamente ao ser bebida.",
    },
  ],
  null,
  2,
);
