import type {
  ParsedRollFormula,
  ParsedRollTerm,
  RolledTerm,
  RollGroupResult,
  RollLogEntry,
} from "./types";

export const MAX_REPEAT_GROUPS = 50;
export const MAX_DICE_PER_TERM = 200;
export const MAX_DIE_SIDES = 10_000;
export const MAX_TOTAL_DICE = 1_000;

export type ParseFormulaResult =
  | { ok: true; parsed: ParsedRollFormula }
  | { ok: false; error: string };

export type EvaluateRollResult =
  | { ok: true; entry: RollLogEntry }
  | { ok: false; error: string };

/**
 * Faz o parse e validação de fórmulas de rolagem de RPG.
 * Exemplos aceitos: "1d6", "d8", "d20+5", "4d4+10", "6#3d6", "2#1d20+1d4-2".
 */
export function parseRollFormula(rawInput: string): ParseFormulaResult {
  const cleaned = rawInput.replace(/\s+/g, "").toLowerCase();
  if (!cleaned) {
    return { ok: false, error: "Digite uma fórmula para rolar (ex.: d20+5)." };
  }

  let repeat = 1;
  let expr = cleaned;

  const hashParts = cleaned.split("#");
  if (hashParts.length > 2) {
    return {
      ok: false,
      error: "Use apenas um '#' para definir repetições (ex.: 6#3d6).",
    };
  }

  if (hashParts.length === 2) {
    const [repeatStr, rest] = hashParts;
    if (!/^\d+$/.test(repeatStr)) {
      return {
        ok: false,
        error: "Antes de '#' informe um número inteiro (ex.: 6#3d6).",
      };
    }
    repeat = Number.parseInt(repeatStr, 10);
    if (repeat < 1 || repeat > MAX_REPEAT_GROUPS) {
      return {
        ok: false,
        error: `A quantidade de grupos antes de '#' deve ser entre 1 e ${MAX_REPEAT_GROUPS}.`,
      };
    }
    if (!rest) {
      return {
        ok: false,
        error: "Informe a rolagem após '#' (ex.: 6#3d6).",
      };
    }
    expr = rest;
  }

  if (/^[+-]$/.test(expr) || /[+-]$/.test(expr) || /[+-]{2,}/.test(expr)) {
    return {
      ok: false,
      error: "Fórmula incompleta ou com operadores repetidos.",
    };
  }

  const normalizedExpr =
    expr.startsWith("+") || expr.startsWith("-") ? expr : `+${expr}`;
  const termRegex = /([+-])([^+-]+)/g;
  const terms: ParsedRollTerm[] = [];
  let matchedLength = 0;
  let dicePerGroup = 0;

  for (const match of normalizedExpr.matchAll(termRegex)) {
    const full = match[0];
    const signChar = match[1];
    const token = match[2];
    matchedLength += full.length;

    const sign: 1 | -1 = signChar === "-" ? -1 : 1;

    const diceMatch = /^(\d*)d(\d+)$/.exec(token);
    if (diceMatch) {
      const count = diceMatch[1] ? Number.parseInt(diceMatch[1], 10) : 1;
      const sides = Number.parseInt(diceMatch[2], 10);

      if (count < 1 || count > MAX_DICE_PER_TERM) {
        return {
          ok: false,
          error: `Cada termo pode rolar entre 1 e ${MAX_DICE_PER_TERM} dados.`,
        };
      }
      if (sides < 2 || sides > MAX_DIE_SIDES) {
        return {
          ok: false,
          error: `Um dado deve ter entre 2 e ${MAX_DIE_SIDES.toLocaleString("pt-BR")} faces.`,
        };
      }

      dicePerGroup += count;
      terms.push({ kind: "dice", sign, count, sides });
      continue;
    }

    if (/^\d+$/.test(token)) {
      const value = Number.parseInt(token, 10);
      if (!Number.isSafeInteger(value)) {
        return { ok: false, error: "Número muito grande na fórmula." };
      }
      terms.push({ kind: "constant", sign, value });
      continue;
    }

    return {
      ok: false,
      error: `Termo inválido na fórmula: "${token}".`,
    };
  }

  if (matchedLength !== normalizedExpr.length || terms.length === 0) {
    return {
      ok: false,
      error: "Fórmula inválida. Exemplos: 1d6, d20+5, 4d4+10, 6#3d6.",
    };
  }

  if (dicePerGroup * repeat > MAX_TOTAL_DICE) {
    return {
      ok: false,
      error: `Limite máximo de ${MAX_TOTAL_DICE.toLocaleString("pt-BR")} dados por rolagem excedido.`,
    };
  }

  const normalized = repeat > 1 ? `${repeat}#${expr}` : expr;

  return {
    ok: true,
    parsed: {
      raw: rawInput.trim(),
      normalized,
      repeat,
      terms,
    },
  };
}

function defaultRng(): number {
  return Math.random();
}

function createRollId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `roll-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `roll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Executa a fórmula de rolagem e devolve o resultado detalhado por grupo.
 */
export function evaluateRollFormula(
  rawInput: string,
  rng: () => number = defaultRng,
): EvaluateRollResult {
  const parsedResult = parseRollFormula(rawInput);
  if (!parsedResult.ok) {
    return parsedResult;
  }

  const { parsed } = parsedResult;
  const groups: RollGroupResult[] = [];
  let grandTotal = 0;

  for (let i = 0; i < parsed.repeat; i++) {
    const rolledTerms: RolledTerm[] = [];
    let groupTotal = 0;

    for (const term of parsed.terms) {
      if (term.kind === "constant") {
        const subtotal = term.sign * term.value;
        groupTotal += subtotal;
        rolledTerms.push({
          kind: "constant",
          sign: term.sign,
          value: term.value,
          subtotal,
        });
      } else {
        const rolls: number[] = [];
        let diceSum = 0;
        for (let j = 0; j < term.count; j++) {
          const val = Math.floor(rng() * term.sides) + 1;
          rolls.push(val);
          diceSum += val;
        }
        const subtotal = term.sign * diceSum;
        groupTotal += subtotal;
        rolledTerms.push({
          kind: "dice",
          sign: term.sign,
          count: term.count,
          sides: term.sides,
          rolls,
          subtotal,
        });
      }
    }

    grandTotal += groupTotal;
    groups.push({
      index: i + 1,
      terms: rolledTerms,
      total: groupTotal,
    });
  }

  return {
    ok: true,
    entry: {
      id: createRollId(),
      formula: parsed.normalized,
      repeat: parsed.repeat,
      groups,
      grandTotal,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Insere tokens da calculadora de forma inteligente na fórmula atual:
 * - Digitar "4" e depois "d4" gera "4d4"
 * - Clicar em "d8" logo após "1d6" insere "+d8" (evitando "1d6d8")
 * - Evita operadores duplicados ("++", "+-") e mais de um "#"
 */
export function appendCalculatorToken(current: string, token: string): string {
  const trimmed = current.replace(/\s+/g, "");

  if (token === "#") {
    if (trimmed.includes("#") || !/^\d+$/.test(trimmed)) {
      return trimmed;
    }
    return `${trimmed}#`;
  }

  if (token === "+" || token === "-") {
    if (!trimmed) {
      return token === "-" ? "-" : "";
    }
    if (trimmed.endsWith("#")) {
      return token === "-" ? `${trimmed}-` : trimmed;
    }
    if (trimmed.endsWith("+") || trimmed.endsWith("-")) {
      return `${trimmed.slice(0, -1)}${token}`;
    }
    return `${trimmed}${token}`;
  }

  if (token.startsWith("d")) {
    if (!trimmed || /[+#-]$/.test(trimmed)) {
      return `${trimmed}${token}`;
    }
    // Se termina com um número isolado (ex: "4", "6#3", "d20+2"), acopla diretamente ("4d4", "6#3d6", "d20+2d6")
    const afterDelimiter = trimmed.split(/[+#-]/).pop() ?? "";
    if (/^\d+$/.test(afterDelimiter)) {
      return `${trimmed}${token}`;
    }
    // Se já termina em um dado completo (ex: "1d6"), soma automaticamente ("1d6+d8")
    return `${trimmed}+${token}`;
  }

  // Dígito 0-9
  return `${trimmed}${token}`;
}

/**
 * Formata o detalhamento textual de um grupo rolado (ex.: "3d6 [5, 4, 3] + 2").
 */
export function formatRollGroupBreakdown(group: RollGroupResult): string {
  return group.terms
    .map((term, idx) => {
      const prefix =
        idx === 0 ? (term.sign < 0 ? "-" : "") : term.sign < 0 ? " - " : " + ";

      if (term.kind === "constant") {
        return `${prefix}${term.value}`;
      }
      return `${prefix}${term.count}d${term.sides} [${term.rolls.join(", ")}]`;
    })
    .join("");
}
