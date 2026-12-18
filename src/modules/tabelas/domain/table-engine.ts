import {
  evaluateRollFormula,
  parseRollFormula,
} from "@/modules/rolagens/domain/dice-engine";
import type { RollLogEntry } from "@/modules/rolagens/domain/types";
import type { RollTable, RollTableRow, RollTableSort } from "./types";

export interface DrawnTableResult {
  tableId: string;
  tableName: string;
  formula: string;
  rollEntry: RollLogEntry;
  total: number;
  matchedRows: RollTableRow[];
  nestedResults: DrawnTableResult[];
}

export type RollTableExecutionResult =
  | { ok: true; result: DrawnTableResult; drawnRowIds: string[] }
  | { ok: false; error: string };

/**
 * Calcula o menor valor possível de uma fórmula (ex.: 2d6 -> 2, 1d20 -> 1, 1d6+2 -> 3).
 */
export function getFormulaMinTotal(formula: string): number | null {
  const parsed = parseRollFormula(formula);
  if (!parsed.ok) return null;

  let min = 0;
  for (const term of parsed.parsed.terms) {
    if (term.kind === "constant") {
      min += term.sign * term.value;
    } else {
      min += term.sign > 0 ? term.count : -term.count * term.sides;
    }
  }
  return min;
}

/**
 * Calcula o maior valor possível de uma fórmula (ex.: 2d6 -> 12, 1d100 -> 100).
 */
export function getFormulaMaxTotal(formula: string): number | null {
  const parsed = parseRollFormula(formula);
  if (!parsed.ok) return null;

  let max = 0;
  for (const term of parsed.parsed.terms) {
    if (term.kind === "constant") {
      max += term.sign * term.value;
    } else {
      max += term.sign > 0 ? term.count * term.sides : -term.count;
    }
  }
  return max;
}

/**
 * Recalcula os intervalos [rangeMin, rangeMax] de forma contígua com base no peso (weight)
 * de cada linha, iniciando no valor mínimo da fórmula (ou 1 se inválida).
 */
export function balanceRowRanges(
  rows: RollTableRow[],
  formula?: string,
): { rows: RollTableRow[]; suggestedFormula: string } {
  const minStart = formula?.trim() ? (getFormulaMinTotal(formula) ?? 1) : 1;
  let cursor = minStart;

  const updated = rows.map((row) => {
    const weight = Math.max(1, Math.round(Number(row.weight) || 1));
    const rangeMin = cursor;
    const rangeMax = cursor + weight - 1;
    cursor = rangeMax + 1;
    return {
      ...row,
      weight,
      rangeMin,
      rangeMax,
    };
  });

  const totalSpan = updated.reduce((sum, row) => sum + row.weight, 0);
  const suggestedFormula =
    totalSpan >= 2 && minStart === 1
      ? `1d${totalSpan}`
      : formula || `1d${Math.max(2, totalSpan)}`;

  return { rows: updated, suggestedFormula };
}

/**
 * Rola uma tabela e retorna as linhas sorteadas (respeitando reposição, travas e sub-tabelas).
 */
export function rollOnTable(
  table: RollTable,
  allTablesById: Record<string, RollTable> = {},
  rng: () => number = Math.random,
  visitedTableIds: Set<string> = new Set(),
): RollTableExecutionResult {
  if (table.rows.length === 0) {
    return {
      ok: false,
      error: "Adicione pelo menos uma linha à tabela antes de rolar.",
    };
  }

  const availableRows = table.rows.filter((row) => !row.drawn);
  if (availableRows.length === 0) {
    return {
      ok: false,
      error:
        "Todos os resultados já foram sorteados ou travados. Clique em Resetar para liberar novamente.",
    };
  }

  const formulaToUse =
    table.formula.trim() || `1d${Math.max(2, table.rows.length)}`;
  const parsed = parseRollFormula(formulaToUse);
  if (!parsed.ok) {
    return { ok: false, error: `Fórmula inválida: ${parsed.error}` };
  }

  let chosenEntry: RollLogEntry | null = null;
  let chosenTotal = 0;
  let matchedRows: RollTableRow[] = [];

  // Quando sem reposição, tenta até 25 rolagens da fórmula para cair num intervalo ainda disponível
  const maxAttempts = table.drawWithReplacement ? 1 : 25;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const evalRes = evaluateRollFormula(formulaToUse, rng);
    if (!evalRes.ok) {
      return { ok: false, error: evalRes.error };
    }
    const total = evalRes.entry.groups[0]?.total ?? evalRes.entry.grandTotal;
    const hits = availableRows.filter(
      (row) => total >= row.rangeMin && total <= row.rangeMax,
    );

    chosenEntry = evalRes.entry;
    chosenTotal = total;
    if (hits.length > 0) {
      matchedRows = hits;
      break;
    }
  }

  // Fallback ponderado quando sem reposição e as tentativas aleatórias caíram só em itens já sorteados
  if (matchedRows.length === 0 && !table.drawWithReplacement && chosenEntry) {
    const totalWeight = availableRows.reduce(
      (sum, row) => sum + Math.max(1, row.weight || 1),
      0,
    );
    let ticket = rng() * totalWeight;
    let picked = availableRows[0];
    for (const row of availableRows) {
      ticket -= Math.max(1, row.weight || 1);
      if (ticket <= 0) {
        picked = row;
        break;
      }
    }
    matchedRows = [picked];
    chosenTotal = picked.rangeMin;
  }

  if (!chosenEntry) {
    return { ok: false, error: "Não foi possível executar a rolagem." };
  }

  const nextVisited = new Set(visitedTableIds);
  nextVisited.add(table.id);

  const nestedResults: DrawnTableResult[] = [];
  for (const row of matchedRows) {
    if (
      row.type === "table" &&
      row.targetTableId &&
      !nextVisited.has(row.targetTableId)
    ) {
      const targetTable = allTablesById[row.targetTableId];
      if (targetTable) {
        const sub = rollOnTable(targetTable, allTablesById, rng, nextVisited);
        if (sub.ok) {
          nestedResults.push(sub.result);
        }
      }
    }
  }

  const drawnRowIds = table.drawWithReplacement
    ? []
    : matchedRows.map((row) => row.id);

  return {
    ok: true,
    drawnRowIds,
    result: {
      tableId: table.id,
      tableName: table.name,
      formula: chosenEntry.formula,
      rollEntry: chosenEntry,
      total: chosenTotal,
      matchedRows,
      nestedResults,
    },
  };
}

/**
 * Resolve uma tabela a partir de um total rolado externamente (ex.: resultado real do TaleSpire).
 */
export function resolveTableWithExternalTotal(
  table: RollTable,
  externalTotal: number,
  allTablesById: Record<string, RollTable> = {},
  rng: () => number = Math.random,
  visitedTableIds: Set<string> = new Set(),
): RollTableExecutionResult {
  if (table.rows.length === 0) {
    return {
      ok: false,
      error: "Adicione pelo menos uma linha à tabela antes de rolar.",
    };
  }

  const availableRows = table.rows.filter((row) => !row.drawn);
  if (availableRows.length === 0) {
    return {
      ok: false,
      error:
        "Todos os resultados já foram sorteados ou travados. Clique em Resetar para liberar novamente.",
    };
  }

  const formulaToUse =
    table.formula.trim() || `1d${Math.max(2, table.rows.length)}`;
  const matchedRows = availableRows.filter(
    (row) => externalTotal >= row.rangeMin && externalTotal <= row.rangeMax,
  );

  const syntheticEntry: RollLogEntry = {
    id: `ts-table-${Date.now().toString(36)}`,
    formula: formulaToUse,
    repeat: 1,
    groups: [
      {
        index: 1,
        terms: [
          {
            kind: "constant",
            sign: 1,
            value: externalTotal,
            subtotal: externalTotal,
          },
        ],
        total: externalTotal,
      },
    ],
    grandTotal: externalTotal,
    createdAt: new Date().toISOString(),
    label: table.name,
    source: "talespire",
  };

  const nextVisited = new Set(visitedTableIds);
  nextVisited.add(table.id);

  const nestedResults: DrawnTableResult[] = [];
  for (const row of matchedRows) {
    if (
      row.type === "table" &&
      row.targetTableId &&
      !nextVisited.has(row.targetTableId)
    ) {
      const targetTable = allTablesById[row.targetTableId];
      if (targetTable) {
        const sub = rollOnTable(targetTable, allTablesById, rng, nextVisited);
        if (sub.ok) {
          nestedResults.push(sub.result);
        }
      }
    }
  }

  const drawnRowIds = table.drawWithReplacement
    ? []
    : matchedRows.map((row) => row.id);

  return {
    ok: true,
    drawnRowIds,
    result: {
      tableId: table.id,
      tableName: table.name,
      formula: formulaToUse,
      rollEntry: syntheticEntry,
      total: externalTotal,
      matchedRows,
      nestedResults,
    },
  };
}

/**
 * Filtra e ordena tabelas localmente para a tela de listagem (semelhante ao Compêndio).
 */
export function queryRollTables(
  tables: RollTable[],
  options: {
    search?: string;
    tags?: string[];
    sort?: RollTableSort;
  },
): RollTable[] {
  const searchNorm = (options.search ?? "").trim().toLowerCase();
  const requiredTags = (options.tags ?? [])
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const filtered = tables.filter((table) => {
    if (searchNorm) {
      const inName = table.name.toLowerCase().includes(searchNorm);
      const inDesc = table.description.toLowerCase().includes(searchNorm);
      const inFormula = table.formula.toLowerCase().includes(searchNorm);
      const inTags = table.tags.some((t) =>
        t.toLowerCase().includes(searchNorm),
      );
      if (!inName && !inDesc && !inFormula && !inTags) {
        return false;
      }
    }

    if (requiredTags.length > 0) {
      const tableTagSet = new Set(table.tags.map((t) => t.toLowerCase()));
      const hasAll = requiredTags.every((tag) => tableTagSet.has(tag));
      if (!hasAll) return false;
    }

    return true;
  });

  const sort = options.sort ?? "name_asc";
  return [...filtered].sort((a, b) => {
    if (sort === "name_desc") {
      return b.name.localeCompare(a.name, "pt-BR");
    }
    if (sort === "updated_desc") {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    return a.name.localeCompare(b.name, "pt-BR");
  });
}
