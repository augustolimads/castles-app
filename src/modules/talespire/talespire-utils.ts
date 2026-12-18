import { parseRollFormula } from "@/modules/rolagens/domain/dice-engine";
import type {
  ParsedRollTerm,
  RolledTerm,
  RollGroupResult,
  RollLogEntry,
} from "@/modules/rolagens/domain/types";
import {
  TALESPIRE_MAX_DICE_PER_ROLL,
  TALESPIRE_SUPPORTED_DICE_SIDES,
  type TaleSpireDeeplinkKind,
  type TaleSpireManifest,
  type TaleSpireRollDescriptor,
  type TaleSpireRollResultNode,
  type TaleSpireRollResultsGroup,
} from "./types";

const SUPPORTED_SIDES_SET = new Set<number>(TALESPIRE_SUPPORTED_DICE_SIDES);

export type TaleSpireFormulaConversionResult =
  | {
      ok: true;
      normalizedFormula: string;
      descriptors: TaleSpireRollDescriptor[];
      rollString: string;
      deeplink: string;
      totalDice: number;
    }
  | {
      ok: false;
      reason:
        | "invalid_formula"
        | "no_dice"
        | "unsupported_die"
        | "too_many_dice";
      error: string;
      unsupportedSides?: number[];
    };

/**
 * Remove caracteres reservados do esquema talespire://dice/<Nome>:<Formula>
 * (dois-pontos e barra separam rótulo e grupos no parser do TaleSpire).
 */
export function sanitizeTaleSpireRollLabel(label?: string): string {
  if (!label) return "";
  return label
    .replace(/[:/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/**
 * Formata uma lista de termos parseados em notação compacta aceita pelo TaleSpire
 * (ex.: "1d20+5", "2d12+d4-2").
 */
function formatTermsForTaleSpire(terms: ParsedRollTerm[]): string {
  return terms
    .map((term, idx) => {
      const prefix =
        idx === 0 ? (term.sign < 0 ? "-" : "") : term.sign < 0 ? "-" : "+";
      if (term.kind === "constant") {
        return `${prefix}${term.value}`;
      }
      return `${prefix}${term.count}d${term.sides}`;
    })
    .join("");
}

/**
 * Converte uma fórmula da aplicação (ex.: "d20+5", "6#3d6", "2d12+d4/3d6-2d4/d20")
 * para os descriptors do TS.dice.putDiceInTray e para o deeplink talespire://dice/...
 *
 * Documentação: https://talespire.com/url-scheme
 */
export function convertFormulaToTaleSpire(
  rawFormula: string,
  label?: string,
): TaleSpireFormulaConversionResult {
  const trimmed = rawFormula.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: "invalid_formula",
      error: "Informe uma fórmula de dados para enviar ao TaleSpire.",
    };
  }

  // Suporta fórmulas já no estilo TaleSpire com grupos separados por "/" (ex.: "2d12+d4/3d6-2d4/d20" ou "Ataque:1d20+5/Dano:1d8+3")
  const rawSegments = trimmed
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawSegments.length === 0) {
    return {
      ok: false,
      reason: "invalid_formula",
      error: "Fórmula de dados inválida.",
    };
  }

  const descriptors: TaleSpireRollDescriptor[] = [];
  const unsupportedSidesSet = new Set<number>();
  let totalDice = 0;
  const fallbackLabel = sanitizeTaleSpireRollLabel(label);

  for (const segment of rawSegments) {
    let segmentLabel = "";
    let segmentFormula = segment;

    const colonIndex = segment.indexOf(":");
    if (colonIndex > 0) {
      segmentLabel = sanitizeTaleSpireRollLabel(segment.slice(0, colonIndex));
      segmentFormula = segment.slice(colonIndex + 1).trim();
    }

    const parsedResult = parseRollFormula(segmentFormula);
    if (!parsedResult.ok) {
      return {
        ok: false,
        reason: "invalid_formula",
        error: parsedResult.error,
      };
    }

    const { parsed } = parsedResult;
    const diceTerms = parsed.terms.filter((term) => term.kind === "dice");
    if (diceTerms.length === 0) {
      return {
        ok: false,
        reason: "no_dice",
        error: "O TaleSpire exige pelo menos um dado na fórmula (ex.: 1d20+5).",
      };
    }

    for (const term of diceTerms) {
      if (!SUPPORTED_SIDES_SET.has(term.sides)) {
        unsupportedSidesSet.add(term.sides);
      }
      totalDice += term.count * parsed.repeat;
    }

    const compactGroupExpr = formatTermsForTaleSpire(parsed.terms);
    const effectiveLabel = segmentLabel || fallbackLabel;

    for (let i = 0; i < parsed.repeat; i++) {
      const groupName =
        parsed.repeat > 1
          ? effectiveLabel
            ? `${effectiveLabel} #${i + 1}`
            : `Grupo ${i + 1}`
          : effectiveLabel;

      descriptors.push({
        name: groupName,
        roll: compactGroupExpr,
      });
    }
  }

  if (unsupportedSidesSet.size > 0) {
    const list = Array.from(unsupportedSidesSet)
      .sort((a, b) => a - b)
      .map((s) => `d${s}`)
      .join(", ");
    return {
      ok: false,
      reason: "unsupported_die",
      unsupportedSides: Array.from(unsupportedSidesSet),
      error: `O TaleSpire suporta apenas d4, d6, d8, d10, d12, d20 e d100 (incompatível: ${list}).`,
    };
  }

  if (totalDice > TALESPIRE_MAX_DICE_PER_ROLL) {
    return {
      ok: false,
      reason: "too_many_dice",
      error: `O TaleSpire permite no máximo ${TALESPIRE_MAX_DICE_PER_ROLL} dados por rolagem (fórmula possui ${totalDice}).`,
    };
  }

  const rollString = descriptors.map((d) => d.roll).join("/");
  const deeplinkSegments = descriptors.map((d) => {
    const cleanName = sanitizeTaleSpireRollLabel(d.name);
    if (cleanName) {
      return `${encodeURIComponent(cleanName)}:${d.roll}`;
    }
    return d.roll;
  });

  return {
    ok: true,
    normalizedFormula: trimmed,
    descriptors,
    rollString,
    deeplink: `talespire://dice/${deeplinkSegments.join("/")}`,
    totalDice,
  };
}

/**
 * Monta um deeplink talespire:// validado a partir do tipo e do payload.
 */
export function buildTaleSpireDeeplink(
  kind: TaleSpireDeeplinkKind,
  payload: string,
  label?: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = payload.trim();
  if (!trimmed) {
    return { ok: false, error: "Informe o destino ou fórmula do deeplink." };
  }

  if (kind === "custom") {
    if (!/^talespire:\/\/.+/i.test(trimmed)) {
      return {
        ok: false,
        error: "O deeplink personalizado deve começar com talespire://",
      };
    }
    return { ok: true, url: trimmed };
  }

  if (kind === "dice") {
    const converted = convertFormulaToTaleSpire(trimmed, label);
    if (!converted.ok) {
      return { ok: false, error: converted.error };
    }
    return { ok: true, url: converted.deeplink };
  }

  // Remove prefixo caso o usuário já tenha colado a URL completa
  const stripped = trimmed.replace(
    new RegExp(`^talespire://${kind}/`, "i"),
    "",
  );
  if (!stripped) {
    return {
      ok: false,
      error: `Informe o identificador após talespire://${kind}/.`,
    };
  }

  return {
    ok: true,
    url: `talespire://${kind}/${stripped}`,
  };
}

/**
 * Verifica se uma URL usa o esquema oficial talespire://
 */
export function isTaleSpireDeeplink(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^talespire:\/\/.+/i.test(url.trim());
}

/**
 * Gera o manifest.json oficial para carregar esta aplicação como Symbiote no TaleSpire.
 * Documentação: https://symbiote-docs.talespire.com/
 */
export function buildTaleSpireManifest(entryPoint: string): TaleSpireManifest {
  const normalizedEntryPoint = entryPoint.trim() || "http://localhost:3000";

  return {
    manifestVersion: 1,
    name: "Castles & Crusades App",
    summary:
      "Fichas, calculadora de rolagens, tabelas aleatórias e compêndio para Castles & Crusades integrados ao TaleSpire.",
    entryPoint: normalizedEntryPoint,
    kind: "webView",
    api: {
      version: "0.1",
      initializeEarly: false,
      subscriptions: {
        dice: {
          onRollResults: "handleTaleSpireRollResult",
        },
        symbiote: {
          onStateChangeEvent: "handleTaleSpireStateChange",
        },
      },
    },
    controls: {
      reload: true,
      navigation: true,
    },
    environment: {
      webViewBackgroundColor: "#18181b",
      loadTargetBehavior: "currentTab",
    },
  };
}

/**
 * Achata a árvore de resultado retornada por TS.dice (onRollResults) em RolledTerm[]
 * compatível com o histórico de rolagens (RollLogEntry) da aplicação.
 */
function flattenTaleSpireResultNode(
  node: TaleSpireRollResultNode,
  sign: 1 | -1,
  out: RolledTerm[],
): number {
  if ("value" in node && typeof node.value === "number") {
    const absValue = Math.abs(node.value);
    const effectiveSign: 1 | -1 = node.value < 0 ? (sign === 1 ? -1 : 1) : sign;
    const subtotal = effectiveSign * absValue;
    out.push({
      kind: "constant",
      sign: effectiveSign,
      value: absValue,
      subtotal,
    });
    return subtotal;
  }

  if ("results" in node && Array.isArray(node.results)) {
    const sidesMatch = /d(\d+)/i.exec(node.kind ?? "");
    const sides = sidesMatch ? Number.parseInt(sidesMatch[1], 10) : 20;
    const rolls = node.results.map((r) => Number(r) || 0);
    const diceSum = rolls.reduce((acc, v) => acc + v, 0);
    const subtotal = sign * diceSum;
    out.push({
      kind: "dice",
      sign,
      count: rolls.length,
      sides,
      rolls,
      subtotal,
    });
    return subtotal;
  }

  if ("operands" in node && Array.isArray(node.operands)) {
    const op = node.operator;
    let acc = 0;
    node.operands.forEach((operand, index) => {
      const childSign: 1 | -1 =
        index === 0 ? sign : op === "-" ? (sign === 1 ? -1 : 1) : sign;
      acc += flattenTaleSpireResultNode(operand, childSign, out);
    });
    return acc;
  }

  return 0;
}

/**
 * Converte resultsGroups do evento dice.onRollResults do TaleSpire em um RollLogEntry da aplicação.
 */
export function convertTaleSpireResultsToRollLogEntry(params: {
  rollId: string;
  formula?: string;
  label?: string;
  resultsGroups: TaleSpireRollResultsGroup[];
}): RollLogEntry {
  const groups: RollGroupResult[] = [];
  let grandTotal = 0;

  params.resultsGroups.forEach((group, idx) => {
    const terms: RolledTerm[] = [];
    const total = group.result
      ? flattenTaleSpireResultNode(group.result, 1, terms)
      : 0;
    grandTotal += total;
    groups.push({
      index: idx + 1,
      terms,
      total,
    });
  });

  const derivedFormula =
    params.formula ||
    groups
      .map((g) =>
        g.terms
          .map((t, i) => {
            const prefix =
              i === 0 ? (t.sign < 0 ? "-" : "") : t.sign < 0 ? "-" : "+";
            return t.kind === "dice"
              ? `${prefix}${t.count}d${t.sides}`
              : `${prefix}${t.value}`;
          })
          .join(""),
      )
      .join("/") ||
    "talespire";

  const firstGroupName = params.resultsGroups[0]?.name?.trim();
  const label = params.label?.trim() || firstGroupName || undefined;

  return {
    id: `ts-${params.rollId || Date.now().toString(36)}`,
    formula: derivedFormula,
    repeat: Math.max(1, groups.length),
    groups,
    grandTotal,
    createdAt: new Date().toISOString(),
    source: "talespire",
    label,
  };
}
