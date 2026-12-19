import { parseRollFormula } from "@/modules/rolagens/domain/dice-engine";
import { getFormulaMinTotal } from "./table-engine";
import {
  generateRollTableRowId,
  type RollTableRow,
  type RollTableRowType,
} from "./types";

export interface RollTableImportRow extends RollTableRow {
  /** Nome opcional da tabela destino (para vincular sub-tabelas no mesmo lote ou já salvas) */
  targetTableName?: string;
}

export interface RollTableImportItem {
  id?: string;
  name: string;
  description: string;
  thumbnail: string;
  tags: string[];
  formula: string;
  drawWithReplacement: boolean;
  displayRollToLog: boolean;
  rows: RollTableImportRow[];
}

export interface RollTableImportValidationError {
  index: number;
  name?: string;
  message: string;
}

export type ParseTableImportResult =
  | {
      ok: true;
      tables: RollTableImportItem[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: RollTableImportValidationError[];
    };

export function normalizeTableLookupKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toFiniteInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.round(parsed);
    }
  }
  return null;
}

function parseRangeShorthand(value: unknown): [number, number] | null {
  if (Array.isArray(value) && value.length === 2) {
    const min = toFiniteInt(value[0]);
    const max = toFiniteInt(value[1]);
    if (min !== null && max !== null) {
      return min <= max ? [min, max] : [max, min];
    }
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    const n = Math.round(value);
    return [n, n];
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const match = /^(-?\d+)\s*(?:[-–—]\s*(-?\d+))?$/.exec(trimmed);
    if (match) {
      const min = Number.parseInt(match[1], 10);
      const max = match[2] !== undefined ? Number.parseInt(match[2], 10) : min;
      return min <= max ? [min, max] : [max, min];
    }
  }

  return null;
}

function parseTagsList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") {
    return Array.from(
      new Set(
        value
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    );
  }
  if (Array.isArray(value)) {
    const tags: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") return null;
      const clean = item.trim().toLowerCase();
      if (clean && !tags.includes(clean)) {
        tags.push(clean);
      }
    }
    return tags;
  }
  return null;
}

/**
 * Valida e normaliza um JSON (texto ou objeto já parseado) no formato de
 * Tabelas de Rolagem em lote.
 * Aceita `[ ... ]`, `{ "tables": [ ... ] }` ou `{ "tabelas": [ ... ] }`.
 */
export function parseTableImportJson(
  input: string | unknown,
): ParseTableImportResult {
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
    "tables" in parsed &&
    Array.isArray((parsed as { tables: unknown }).tables)
  ) {
    rawList = (parsed as { tables: unknown[] }).tables;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "tabelas" in parsed &&
    Array.isArray((parsed as { tabelas: unknown }).tabelas)
  ) {
    rawList = (parsed as { tabelas: unknown[] }).tabelas;
  } else {
    return {
      ok: false,
      errors: [
        {
          index: -1,
          message:
            'Formato inválido: envie um array JSON de tabelas `[...]` ou um objeto `{ "tables": [...] }`.',
        },
      ],
    };
  }

  if (rawList.length === 0) {
    return {
      ok: false,
      errors: [{ index: -1, message: "A lista de tabelas está vazia." }],
    };
  }

  const errors: RollTableImportValidationError[] = [];
  const warnings: string[] = [];
  const tables: RollTableImportItem[] = [];
  const seenNames = new Map<string, number>();

  rawList.forEach((rawItem, idx) => {
    const humanIndex = idx + 1;

    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
      errors.push({
        index: idx,
        message: `Tabela #${humanIndex}: deve ser um objeto JSON.`,
      });
      return;
    }

    const obj = rawItem as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) {
      errors.push({
        index: idx,
        message: `Tabela #${humanIndex}: campo obrigatório "name" ausente ou vazio.`,
      });
      return;
    }

    const rawTags = parseTagsList(obj.tags);
    if (rawTags === null) {
      errors.push({
        index: idx,
        name,
        message: `Tabela #${humanIndex} ("${name}"): "tags" deve ser um array de strings (ou string separada por vírgulas).`,
      });
      return;
    }

    if (!Array.isArray(obj.rows) || obj.rows.length === 0) {
      errors.push({
        index: idx,
        name,
        message: `Tabela #${humanIndex} ("${name}"): campo obrigatório "rows" deve ser um array com pelo menos 1 linha.`,
      });
      return;
    }

    const rawFormula =
      typeof obj.formula === "string" ? obj.formula.trim() : "";
    if (rawFormula) {
      const formulaCheck = parseRollFormula(rawFormula);
      if (!formulaCheck.ok) {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"): fórmula "${rawFormula}" inválida (${formulaCheck.error}).`,
        });
        return;
      }
    }

    const parsedRows: RollTableImportRow[] = [];
    let rowHasError = false;
    let cursor = rawFormula ? (getFormulaMinTotal(rawFormula) ?? 1) : 1;

    obj.rows.forEach((rawRow, rowIdx) => {
      const humanRow = rowIdx + 1;

      if (!rawRow || typeof rawRow !== "object" || Array.isArray(rawRow)) {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: deve ser um objeto JSON.`,
        });
        rowHasError = true;
        return;
      }

      const r = rawRow as Record<string, unknown>;
      const rawType =
        r.type === undefined || r.type === null || r.type === ""
          ? "text"
          : r.type;
      if (rawType !== "text" && rawType !== "table") {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: "type" deve ser "text" ou "table".`,
        });
        rowHasError = true;
        return;
      }

      const type: RollTableRowType = rawType;
      const targetTableId =
        typeof r.targetTableId === "string" && r.targetTableId.trim()
          ? r.targetTableId.trim()
          : undefined;
      const targetTableName =
        typeof r.targetTableName === "string" && r.targetTableName.trim()
          ? r.targetTableName.trim()
          : undefined;
      const text =
        typeof r.text === "string"
          ? r.text.trim()
          : type === "table" && targetTableName
            ? `Rolar em ${targetTableName}`
            : "";

      if (type === "text" && !text) {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: campo "text" é obrigatório para linhas de texto.`,
        });
        rowHasError = true;
        return;
      }

      if (type === "table" && !targetTableId && !targetTableName) {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: linhas do tipo "table" precisam de "targetTableId" ou "targetTableName".`,
        });
        rowHasError = true;
        return;
      }

      let rangeMin: number | null =
        r.rangeMin !== undefined && r.rangeMin !== null && r.rangeMin !== ""
          ? toFiniteInt(r.rangeMin)
          : null;
      let rangeMax: number | null =
        r.rangeMax !== undefined && r.rangeMax !== null && r.rangeMax !== ""
          ? toFiniteInt(r.rangeMax)
          : null;

      if (
        (r.rangeMin !== undefined &&
          r.rangeMin !== null &&
          r.rangeMin !== "" &&
          rangeMin === null) ||
        (r.rangeMax !== undefined &&
          r.rangeMax !== null &&
          r.rangeMax !== "" &&
          rangeMax === null)
      ) {
        errors.push({
          index: idx,
          name,
          message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: "rangeMin" e "rangeMax" devem ser números inteiros.`,
        });
        rowHasError = true;
        return;
      }

      if (rangeMin === null && rangeMax === null && r.range !== undefined) {
        const parsedRange = parseRangeShorthand(r.range);
        if (!parsedRange) {
          errors.push({
            index: idx,
            name,
            message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: "range" inválido (use ex.: "1-3", "4" ou [1, 3]).`,
          });
          rowHasError = true;
          return;
        }
        [rangeMin, rangeMax] = parsedRange;
      }

      let weight: number;
      if (r.weight !== undefined && r.weight !== null && r.weight !== "") {
        const parsedWeight = toFiniteInt(r.weight);
        if (parsedWeight === null || parsedWeight < 1) {
          errors.push({
            index: idx,
            name,
            message: `Tabela #${humanIndex} ("${name}"), linha #${humanRow}: "weight" deve ser um inteiro >= 1.`,
          });
          rowHasError = true;
          return;
        }
        weight = parsedWeight;
      } else if (rangeMin !== null && rangeMax !== null) {
        weight = Math.max(1, Math.abs(rangeMax - rangeMin) + 1);
      } else {
        weight = 1;
      }

      if (rangeMin === null && rangeMax === null) {
        rangeMin = cursor;
        rangeMax = cursor + weight - 1;
      } else if (rangeMin !== null && rangeMax === null) {
        rangeMax = rangeMin;
      } else if (rangeMin === null && rangeMax !== null) {
        rangeMin = rangeMax;
      }

      if (rangeMin !== null && rangeMax !== null && rangeMin > rangeMax) {
        const tmp = rangeMin;
        rangeMin = rangeMax;
        rangeMax = tmp;
      }

      cursor = (rangeMax ?? cursor) + 1;

      parsedRows.push({
        id:
          typeof r.id === "string" && r.id.trim()
            ? r.id.trim()
            : generateRollTableRowId(),
        type,
        text:
          text ||
          (targetTableName ? `Rolar em ${targetTableName}` : "Sub-tabela"),
        ...(targetTableId ? { targetTableId } : {}),
        ...(targetTableName ? { targetTableName } : {}),
        ...(typeof r.icon === "string" && r.icon.trim()
          ? { icon: r.icon.trim() }
          : {}),
        weight,
        rangeMin: rangeMin ?? 1,
        rangeMax: rangeMax ?? 1,
        drawn: Boolean(r.drawn),
      });
    });

    if (rowHasError) {
      return;
    }

    const maxRange = parsedRows.reduce(
      (max, row) => Math.max(max, row.rangeMax),
      2,
    );
    const effectiveFormula = rawFormula || `1d${Math.max(2, maxRange)}`;

    const nameKey = normalizeTableLookupKey(name);
    if (nameKey && seenNames.has(nameKey)) {
      warnings.push(
        `Nome duplicado no mesmo JSON: "${name}" (tabelas #${seenNames.get(nameKey)} e #${humanIndex}) — a última prevalecerá no upsert.`,
      );
    }
    if (nameKey) {
      seenNames.set(nameKey, humanIndex);
    }

    tables.push({
      id:
        typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : undefined,
      name,
      description:
        typeof obj.description === "string" ? obj.description.trim() : "",
      thumbnail: typeof obj.thumbnail === "string" ? obj.thumbnail.trim() : "",
      tags: rawTags,
      formula: effectiveFormula,
      drawWithReplacement:
        obj.drawWithReplacement === undefined
          ? true
          : Boolean(obj.drawWithReplacement),
      displayRollToLog:
        obj.displayRollToLog === undefined
          ? true
          : Boolean(obj.displayRollToLog),
      rows: parsedRows,
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, tables, warnings };
}

export const TABLE_IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      name: "Insanidade",
      description:
        "Tabela do feitiço Insanidade (Livro do Jogador, p. 179). Role 1d4 para determinar o tipo de aflição mental.",
      formula: "1d4",
      drawWithReplacement: true,
      displayRollToLog: true,
      tags: ["feitiço", "livro-do-jogador", "insanidade"],
      rows: [
        { rangeMin: 1, rangeMax: 1, text: "Delírio" },
        { rangeMin: 2, rangeMax: 2, text: "Demência" },
        { rangeMin: 3, rangeMax: 3, text: "Histeria" },
        { rangeMin: 4, rangeMax: 4, text: "Esquizofrenia" },
      ],
    },
    {
      name: "Familiar Invocado (Exemplo com Sub-tabela)",
      description:
        "Exemplo mostrando como vincular uma linha a outra tabela pelo nome usando targetTableName.",
      formula: "1d20",
      drawWithReplacement: true,
      displayRollToLog: true,
      tags: ["feitiço", "familiar"],
      rows: [
        { rangeMin: 1, rangeMax: 10, text: "Corvo (Visão aguçada)" },
        { rangeMin: 11, rangeMax: 19, text: "Gato (Mover-se em silêncio)" },
        {
          rangeMin: 20,
          rangeMax: 20,
          type: "table",
          targetTableName: "Insanidade",
          text: "Rolar em Insanidade (exemplo de sub-tabela)",
        },
      ],
    },
  ],
  null,
  2,
);
