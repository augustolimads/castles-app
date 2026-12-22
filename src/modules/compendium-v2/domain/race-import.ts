import { normalizeTags, parseListInput, slugify } from "./types";

export const RACE_IMPORT_BATCH_SIZE = 20;
export const MAX_RACES_PER_API_BATCH = 50;

export interface RaceAbilityImportItem {
  id?: string;
  name: string;
  check?: string;
  shortDescription: string;
  completeDescription: string;
  thumbnail: string;
  tags: string[];
}

export interface RaceImportItem {
  id?: string;
  name: string;
  shortDescription: string;
  completeDescription: string;
  dmScreen: boolean;
  thumbnail: string;
  tags: string[];
  attributes: string;
  languages: string[];
  size: string;
  movement: string;
  typicalClasses: string;
  classMod: string;
  vision: string;
  traits: string[];
  abilities: RaceAbilityImportItem[];
}

export interface RaceImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseRaceImportResult =
  | {
      ok: true;
      races: RaceImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: RaceImportValidationError[];
    };

export function normalizeRaceLookupKey(name: string): string {
  return slugify(name.trim());
}

function parseStringArray(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (trimmed) result.push(trimmed);
  }
  return result;
}

function parseLanguagesField(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") {
    return parseListInput(value);
  }
  return parseStringArray(value);
}

/**
 * Valida e normaliza um JSON (texto ou objeto já parseado) no formato
 * de Raças do Compendium v2.
 * Aceita `[ ... ]`, `{ "races": [ ... ] }` ou `{ "racas": [ ... ] }`.
 * Suporta habilidades raciais embutidas em `abilities` (que são criadas/atualizadas em
 * `habilidades` e vinculadas automaticamente em `traits`).
 */
export function parseRaceImportJson(
  input: string | unknown,
): ParseRaceImportResult {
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
    "races" in parsed &&
    Array.isArray((parsed as { races: unknown }).races)
  ) {
    rawList = (parsed as { races: unknown[] }).races;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "racas" in parsed &&
    Array.isArray((parsed as { racas: unknown }).racas)
  ) {
    rawList = (parsed as { racas: unknown[] }).racas;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de raças `[...]` ou um objeto `{ "races": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [{ index: -1, message: "A lista de raças está vazia." }],
    };
  }

  const errors: RaceImportValidationError[] = [];
  const warnings: string[] = [];
  const races: RaceImportItem[] = [];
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

    if (obj.category !== undefined && obj.category !== "raças") {
      errors.push({
        index: idx,
        name: typeof obj.name === "string" ? obj.name : undefined,
        message: `Item #${humanIndex}: category deve ser "raças" (ou omitido).`,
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

    const size = typeof obj.size === "string" ? obj.size.trim() : "";
    if (!size) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campo obrigatório "size" ausente ou vazio.`,
      });
      return;
    }

    const movement =
      typeof obj.movement === "string" ? obj.movement.trim() : "";
    if (!movement) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campo obrigatório "movement" ausente ou vazio.`,
      });
      return;
    }

    const rawTags = parseStringArray(obj.tags);
    if (rawTags === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): tags deve ser um array de strings.`,
      });
      return;
    }

    const rawLanguages = parseLanguagesField(obj.languages);
    if (rawLanguages === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): languages deve ser um array de strings ou string separada por vírgulas.`,
      });
      return;
    }

    const rawTraits = parseStringArray(obj.traits);
    if (rawTraits === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): traits deve ser um array de strings.`,
      });
      return;
    }

    // Validar abilities embutidas (opcional)
    const abilities: RaceAbilityImportItem[] = [];
    if (obj.abilities !== undefined) {
      if (!Array.isArray(obj.abilities)) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"): "abilities" deve ser um array de objetos.`,
        });
        return;
      }

      const seenAbilityNames = new Set<string>();
      let abilityError = false;

      obj.abilities.forEach((rawAb, abIdx) => {
        if (!rawAb || typeof rawAb !== "object" || Array.isArray(rawAb)) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), habilidade #${abIdx + 1}: deve ser um objeto JSON.`,
          });
          abilityError = true;
          return;
        }

        const abObj = rawAb as Record<string, unknown>;
        const abName = typeof abObj.name === "string" ? abObj.name.trim() : "";
        if (!abName) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), habilidade #${abIdx + 1}: campo obrigatório "name" ausente ou vazio.`,
          });
          abilityError = true;
          return;
        }

        const abTags = parseStringArray(abObj.tags);
        if (abTags === null) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), habilidade "${abName}": "tags" deve ser um array de strings.`,
          });
          abilityError = true;
          return;
        }

        const abKey = normalizeRaceLookupKey(abName);
        if (abKey && seenAbilityNames.has(abKey)) {
          warnings.push(
            `Raça "${name}": habilidade duplicada "${abName}" — a última prevalecerá.`,
          );
        }
        if (abKey) seenAbilityNames.add(abKey);

        const check =
          typeof abObj.check === "string" && abObj.check.trim()
            ? abObj.check.trim()
            : undefined;

        abilities.push({
          id:
            typeof abObj.id === "string" && abObj.id.trim()
              ? abObj.id.trim()
              : undefined,
          name: abName,
          ...(check ? { check } : {}),
          shortDescription:
            typeof abObj.shortDescription === "string"
              ? abObj.shortDescription.trim()
              : "",
          completeDescription:
            typeof abObj.completeDescription === "string"
              ? abObj.completeDescription.trim()
              : "",
          thumbnail:
            typeof abObj.thumbnail === "string" ? abObj.thumbnail.trim() : "",
          tags: normalizeTags(abTags),
        });
      });

      if (abilityError) return;
    }

    const nameKey = normalizeRaceLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome de raça duplicado no mesmo JSON: "${name}" (itens #${seenNames.get(nameKey)} e #${humanIndex}) — o último prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    races.push({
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
      attributes:
        typeof obj.attributes === "string"
          ? obj.attributes.trim() || "Nenhum"
          : "Nenhum",
      languages: rawLanguages,
      size,
      movement,
      typicalClasses:
        typeof obj.typicalClasses === "string" ? obj.typicalClasses.trim() : "",
      classMod:
        typeof obj.classMod === "string"
          ? obj.classMod.trim() || "Nenhum"
          : "Nenhum",
      vision:
        typeof obj.vision === "string"
          ? obj.vision.trim() || "Normal"
          : "Normal",
      traits: rawTraits,
      abilities,
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, races, warnings };
}

export function chunkRaceImportItems(
  items: RaceImportItem[],
  batchSize = RACE_IMPORT_BATCH_SIZE,
): RaceImportItem[][] {
  const safeSize = Math.max(1, Math.min(batchSize, MAX_RACES_PER_API_BATCH));
  const chunks: RaceImportItem[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export const RACE_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Anão",
      shortDescription:
        "Povo robusto das montanhas, renomado por sua resistência, perícia em pedra e vigor em combate.",
      attributes: "+1 Constituição, -1 Destreza",
      languages: [
        "Comum",
        "Anão",
        "Gnomo",
        "Goblinóide",
        "Pequenino",
        "Élfico",
        "Ogro",
        "Gigante",
        "Troll",
      ],
      size: "Pequeno",
      movement: "6 metros (20ft)",
      typicalClasses: "Combatente, Trapaceiro, Bárbaro, Clérigo, Bardo",
      classMod: "+2 Encontrar Armadilhas apenas em estruturas",
      vision: "Visão nas Profundezas (36 m)",
      tags: ["raca", "livro-do-jogador"],
      completeDescription:
        "## Descrição\nOs anões são um povo baixo e encorpado, habitantes de salões subterrâneos e fortalezas montanhosas.",
      abilities: [
        {
          name: "Visão nas Profundezas",
          shortDescription:
            "Enxerga na escuridão completa até 36 m em tons de cinza.",
          tags: ["anao", "raca", "visao"],
          completeDescription:
            "Anões enxergam na escuridão completa até 36 metros em tons de cinza, precisando de 1 minuto de adaptação após a extinção de uma fonte de luz.",
        },
      ],
    },
  ],
  null,
  2,
);
