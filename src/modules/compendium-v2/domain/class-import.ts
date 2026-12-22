import { type ClassLevel, normalizeTags, slugify } from "./types";

export const CLASS_IMPORT_BATCH_SIZE = 20;
export const MAX_CLASSES_PER_API_BATCH = 50;

export interface ClassAbilityImportItem {
  id?: string;
  name: string;
  level: number;
  check?: string;
  shortDescription: string;
  completeDescription: string;
  thumbnail: string;
  tags: string[];
}

export interface ClassImportItem {
  id?: string;
  name: string;
  shortDescription: string;
  completeDescription: string;
  dmScreen: boolean;
  thumbnail: string;
  tags: string[];
  hitDice: string;
  disposition: string;
  primaryAttribute: string;
  weapons: string;
  armor: string;
  levels: ClassLevel[];
  traits: string[];
  abilities: ClassAbilityImportItem[];
}

export interface ClassImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseClassImportResult =
  | {
      ok: true;
      classes: ClassImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: ClassImportValidationError[];
    };

export function normalizeClassLookupKey(name: string): string {
  return slugify(name.trim());
}

function parseInteger(value: unknown, min: number, max: number): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const rounded = Math.round(value);
    return rounded >= min && rounded <= max ? rounded : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      const rounded = Math.round(parsed);
      return rounded >= min && rounded <= max ? rounded : null;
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

/**
 * Valida e normaliza um JSON (texto ou objeto já parseado) no formato
 * de Classes do Compendium v2.
 * Aceita `[ ... ]` ou `{ "classes": [ ... ] }`.
 * Suporta habilidades embutidas em `abilities` (que são criadas/atualizadas em
 * `habilidades` e vinculadas automaticamente em `traits`).
 */
export function parseClassImportJson(
  input: string | unknown,
): ParseClassImportResult {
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
    "classes" in parsed &&
    Array.isArray((parsed as { classes: unknown }).classes)
  ) {
    rawList = (parsed as { classes: unknown[] }).classes;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de classes `[...]` ou um objeto `{ "classes": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [{ index: -1, message: "A lista de classes está vazia." }],
    };
  }

  const errors: ClassImportValidationError[] = [];
  const warnings: string[] = [];
  const classes: ClassImportItem[] = [];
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

    if (obj.category !== undefined && obj.category !== "classes") {
      errors.push({
        index: idx,
        name: typeof obj.name === "string" ? obj.name : undefined,
        message: `Item #${humanIndex}: category deve ser "classes" (ou omitido).`,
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

    const hitDice = typeof obj.hitDice === "string" ? obj.hitDice.trim() : "";
    if (!hitDice) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campo obrigatório "hitDice" ausente ou vazio.`,
      });
      return;
    }

    const primaryAttribute =
      typeof obj.primaryAttribute === "string"
        ? obj.primaryAttribute.trim()
        : "";
    if (!primaryAttribute) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): campo obrigatório "primaryAttribute" ausente ou vazio.`,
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

    const rawTraits = parseStringArray(obj.traits);
    if (rawTraits === null) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): traits deve ser um array de strings.`,
      });
      return;
    }

    // Validar tabela de níveis (levels)
    if (!Array.isArray(obj.levels) || obj.levels.length === 0) {
      errors.push({
        index: idx,
        name,
        message: `Item #${humanIndex} ("${name}"): "levels" deve ser um array não vazio de { level, newHP, attackBonus, experience }.`,
      });
      return;
    }

    const levels: ClassLevel[] = [];
    const seenLevels = new Set<number>();
    let levelError = false;

    obj.levels.forEach((rawLevel, lvlIdx) => {
      if (
        !rawLevel ||
        typeof rawLevel !== "object" ||
        Array.isArray(rawLevel)
      ) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"), nível #${lvlIdx + 1}: deve ser um objeto { level, newHP, attackBonus, experience }.`,
        });
        levelError = true;
        return;
      }

      const lvlObj = rawLevel as Record<string, unknown>;
      const level = parseInteger(lvlObj.level, 1, 99);
      if (level === null) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"), nível #${lvlIdx + 1}: "level" deve ser um inteiro >= 1.`,
        });
        levelError = true;
        return;
      }

      if (seenLevels.has(level)) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"): nível ${level} duplicado em "levels".`,
        });
        levelError = true;
        return;
      }
      seenLevels.add(level);

      const newHP =
        typeof lvlObj.newHP === "string"
          ? lvlObj.newHP.trim()
          : typeof lvlObj.newHP === "number" && Number.isFinite(lvlObj.newHP)
            ? String(lvlObj.newHP)
            : "";
      if (!newHP) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"), nível ${level}: campo obrigatório "newHP" ausente ou vazio.`,
        });
        levelError = true;
        return;
      }

      const attackBonus = parseInteger(lvlObj.attackBonus, -10, 99);
      if (attackBonus === null) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"), nível ${level}: "attackBonus" deve ser um inteiro.`,
        });
        levelError = true;
        return;
      }

      const experience = parseInteger(lvlObj.experience, 0, 1_000_000_000);
      if (experience === null) {
        errors.push({
          index: idx,
          name,
          message: `Item #${humanIndex} ("${name}"), nível ${level}: "experience" deve ser um inteiro >= 0.`,
        });
        levelError = true;
        return;
      }

      levels.push({ level, newHP, attackBonus, experience });
    });

    if (levelError) return;

    levels.sort((a, b) => a.level - b.level);

    // Validar abilities embutidas (opcional)
    const abilities: ClassAbilityImportItem[] = [];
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

        const abLevel = parseInteger(abObj.level ?? 1, 1, 99);
        if (abLevel === null) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), habilidade "${abName}": "level" deve ser um inteiro >= 1.`,
          });
          abilityError = true;
          return;
        }

        const abTags = parseTagsList(abObj.tags);
        if (abTags === null) {
          errors.push({
            index: idx,
            name,
            message: `Item #${humanIndex} ("${name}"), habilidade "${abName}": "tags" deve ser um array de strings.`,
          });
          abilityError = true;
          return;
        }

        const abKey = normalizeClassLookupKey(abName);
        if (abKey && seenAbilityNames.has(abKey)) {
          warnings.push(
            `Classe "${name}": habilidade duplicada "${abName}" — a última prevalecerá.`,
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
          level: abLevel,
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

    const nameKey = normalizeClassLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome de classe duplicado no mesmo JSON: "${name}" (itens #${seenNames.get(nameKey)} e #${humanIndex}) — o último prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    classes.push({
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
      hitDice,
      disposition:
        typeof obj.disposition === "string" ? obj.disposition.trim() : "",
      primaryAttribute,
      weapons: typeof obj.weapons === "string" ? obj.weapons.trim() : "",
      armor: typeof obj.armor === "string" ? obj.armor.trim() : "",
      levels,
      traits: rawTraits,
      abilities,
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, classes, warnings };
}

export function chunkClassImportItems(
  items: ClassImportItem[],
  batchSize = CLASS_IMPORT_BATCH_SIZE,
): ClassImportItem[][] {
  const safeSize = Math.max(1, Math.min(batchSize, MAX_CLASSES_PER_API_BATCH));
  const chunks: ClassImportItem[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

export const CLASS_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Combatente",
      shortDescription:
        "Mestre das armas e táticas marciais, linha de frente em qualquer batalha.",
      hitDice: "d10",
      disposition: "Qualquer",
      primaryAttribute: "Força",
      weapons: "Qualquer",
      armor: "Qualquer",
      tags: ["classe", "marcial", "livro-do-jogador"],
      completeDescription:
        "## Visão Geral\nCombatentes são guerreiros treinados no domínio completo de armas, armaduras e táticas de combate.",
      levels: [
        { level: 1, newHP: "d10", attackBonus: 1, experience: 0 },
        { level: 2, newHP: "d10", attackBonus: 2, experience: 2001 },
      ],
      abilities: [
        {
          name: "Especialização em Arma",
          level: 1,
          shortDescription:
            "Concede +1 nas jogadas de ataque e dano com uma arma escolhida.",
          tags: ["combatente", "nivel-1", "combate"],
          completeDescription:
            "No 1º nível, o combatente escolhe uma arma específica e recebe +1 para acertar e +1 no dano com ela.",
        },
      ],
    },
  ],
  null,
  2,
);
