import {
  normalizeSpellType,
  normalizeTags,
  type SpellClassLevel,
  type SpellType,
  slugify,
} from "./types";

export const SPELL_IMPORT_BATCH_SIZE = 100;
export const MAX_SPELLS_PER_API_BATCH = 200;

export interface SpellImportItem {
  id?: string;
  name: string;
  shortDescription: string;
  completeDescription: string;
  dmScreen: boolean;
  thumbnail: string;
  tags: string[];
  classes: SpellClassLevel[];
  level: number;
  type: SpellType;
}

export interface SpellImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseSpellImportResult =
  | {
      ok: true;
      spells: SpellImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: SpellImportValidationError[];
    };

export function normalizeSpellLookupKey(name: string): string {
  return slugify(name.trim());
}

function parseLevel(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const rounded = Math.round(value);
    return rounded >= 0 && rounded <= 9 ? rounded : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      const rounded = Math.round(parsed);
      return rounded >= 0 && rounded <= 9 ? rounded : null;
    }
  }
  return null;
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
 * de Feitiços do Compendium v2.
 * Aceita `[ ... ]`, `{ "spells": [ ... ] }` ou `{ "feiticos": [ ... ] }`.
 * Suporta múltiplas classes/níveis via `classes: [{ type, level }]` ou legado `{ type, level }`.
 */
export function parseSpellImportJson(
  input: string | unknown,
): ParseSpellImportResult {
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
    "spells" in parsed &&
    Array.isArray((parsed as { spells: unknown }).spells)
  ) {
    rawList = (parsed as { spells: unknown[] }).spells;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "feiticos" in parsed &&
    Array.isArray((parsed as { feiticos: unknown }).feiticos)
  ) {
    rawList = (parsed as { feiticos: unknown[] }).feiticos;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de feitiços `[...]` ou um objeto `{ "spells": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [{ index: -1, message: "A lista de feitiços está vazia." }],
    };
  }

  const errors: SpellImportValidationError[] = [];
  const warnings: string[] = [];
  const spells: SpellImportItem[] = [];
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

    if (obj.category !== undefined && obj.category !== "feitiços") {
      errors.push({
        index: idx,
        name: typeof obj.name === "string" ? obj.name : undefined,
        message: `Item #${humanIndex}: category deve ser "feitiços" (ou omitido).`,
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

    const rawTags = parseTagsList(obj.tags);
    if (rawTags === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): tags deve ser um array de strings.`,
      });
      return;
    }

    const resolvedClasses: SpellClassLevel[] = [];
    const seenClassTypes = new Set<SpellType>();

    if (obj.classes !== undefined) {
      if (!Array.isArray(obj.classes) || obj.classes.length === 0) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"): "classes" deve ser um array não vazio de { type, level }.`,
        });
        return;
      }

      let classError = false;
      obj.classes.forEach((rawCls, clsIdx) => {
        if (!rawCls || typeof rawCls !== "object" || Array.isArray(rawCls)) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), classe #${clsIdx + 1}: deve ser um objeto { type, level }.`,
          });
          classError = true;
          return;
        }
        const clsObj = rawCls as Record<string, unknown>;
        const clsType = normalizeSpellType(clsObj.type);
        if (!clsType) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), classe #${clsIdx + 1}: type inválido (use "clerigo", "druida", "mago" ou "ilusionista").`,
          });
          classError = true;
          return;
        }
        const clsLevel = parseLevel(clsObj.level);
        if (clsLevel === null) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), classe #${clsIdx + 1}: level deve ser um inteiro de 0 a 9.`,
          });
          classError = true;
          return;
        }

        if (!seenClassTypes.has(clsType)) {
          seenClassTypes.add(clsType);
          resolvedClasses.push({ type: clsType, level: clsLevel });
        }
      });

      if (classError || resolvedClasses.length === 0) {
        return;
      }
    } else {
      const fallbackType = normalizeSpellType(obj.type);
      const fallbackLevel = parseLevel(obj.level);
      if (!fallbackType || fallbackLevel === null) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"): informe "classes": [{ "type", "level" }] ou os campos "type" e "level" (0 a 9).`,
        });
        return;
      }
      resolvedClasses.push({ type: fallbackType, level: fallbackLevel });
    }

    const nameKey = normalizeSpellLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome duplicado no mesmo JSON: "${name}" (itens #${seenNames.get(nameKey)} e #${humanIndex}) — o último prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    const primary = resolvedClasses[0];

    spells.push({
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
      classes: resolvedClasses,
      level: primary.level,
      type: primary.type,
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, spells, warnings };
}

export function chunkSpellImportItems(
  items: SpellImportItem[],
  batchSize = SPELL_IMPORT_BATCH_SIZE,
): SpellImportItem[][] {
  const safeSize = Math.max(1, Math.min(batchSize, MAX_SPELLS_PER_API_BATCH));
  const chunks: SpellImportItem[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export const SPELL_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Bola de Fogo",
      shortDescription:
        "O conjurador libera uma esfera flamejante que explode em chamas no ponto alvo.",
      classes: [{ type: "mago", level: 3 }],
      tags: ["mago", "fogo", "dano", "livro-do-jogador"],
      completeDescription:
        "- **Classes:** Mago 3º\n- **Alcance:** 45 m\n- **Área de Efeito:** Esfera de 6 m de raio\n- **Duração:** Instantânea\n- **Jogada de Proteção:** Destreza (metade)\n- **Resistência à Magia:** Sim\n- **Componentes:** F, G, M\n\n## Descrição\nO feitiço cria uma explosão de fogo que causa 1d6 pontos de dano por nível do conjurador (máximo 10d6).",
    },
    {
      name: "Viagem Pelo Vento",
      shortDescription:
        "O conjurador transforma a si mesmo e seus aliados em uma nuvem de vapor transportada pelos ventos.",
      classes: [
        { type: "clerigo", level: 6 },
        { type: "druida", level: 7 },
        { type: "ilusionista", level: 8 },
      ],
      tags: ["clerigo", "druida", "ilusionista", "viagem", "livro-do-jogador"],
      completeDescription:
        "- **Classes:** Clérigo 6º, Druida 7º, Ilusionista 8º\n- **Alcance:** Toque\n- **Duração:** 1 hora/nível\n- **Jogada de Proteção:** Nenhuma\n- **Resistência à Magia:** Não\n- **Componentes:** F, G, SS\n\n## Descrição\nPermite viajar pelos ventos em forma gasosa.",
    },
  ],
  null,
  2,
);
