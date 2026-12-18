import { v4 as uuidv4 } from "uuid";
import type { MonsterEntity } from "@/modules/compendium-v2/domain/types";
import type { IWeapon } from "./types";

const IGNORED_ATTACK_PATTERNS = [
  /^(?:\d+\s+)?por\s+armas?$/i,
  /^por$/i,
  /^arma(?:s)?$/i,
  /^veja(?:\s+abaixo)?$/i,
  /^nenhum(?:a)?$/i,
  /^n\/?a$/i,
  /^especial$/i,
];

function stripMarkdownFormatting(text: string): string {
  return text.replace(/[*_`~]/g, "").trim();
}

function normalizeForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Formata o bônus de ataque inicial de um monstro a partir do seu DV (nível).
 */
export function formatMonsterAttackBonus(level: number): string {
  const safe = Number.isFinite(level) ? Math.trunc(level) : 0;
  return safe >= 0 ? `+${safe}` : String(safe);
}

/**
 * Normaliza fórmulas de dano extraídas do Compêndio (incluindo pequenos erros de OCR
 * comuns como "ID4+1", "1DIO", "I1D4", "d6").
 */
export function normalizeMonsterDamageFormula(raw: string): string {
  const cleaned = raw
    .trim()
    // Corrige erros comuns de OCR em dados: "ID4" -> "1D4", "I1D4" -> "1D4", "1DIO" -> "1D10", "dI0" -> "d10"
    .replace(/\bI(\d*)([dD])/g, (_, digits: string, d: string) =>
      digits ? `${digits}${d}` : `1${d}`,
    )
    .replace(/([dD])[iIl](0|O)\b/g, "$110")
    .replace(/([dD])(\d*)O\b/g, "$1$20")
    .replace(/\s+/g, "");

  const match = /(\d*)[dD](\d+(?:[+-](?:\d*[dD]\d+|\d+))*)/.exec(cleaned);
  if (!match) return "";

  const count = match[1] ? match[1] : "1";
  const rest = match[2].toLowerCase();
  return `${count}d${rest}`;
}

/**
 * Localiza o texto bruto de ataques em um MonsterEntity:
 * 1) Procura linha "Ataques: ..." dentro de `completeDescription`
 * 2) Como fallback, verifica `shortDescription` (onde o seed grava os ataques originais)
 */
export function extractRawAttacksText(
  monster: Pick<MonsterEntity, "completeDescription" | "shortDescription">,
): string {
  const description = monster.completeDescription ?? "";
  if (description.trim()) {
    const lines = description.split(/\r?\n/);
    for (const line of lines) {
      const cleanLine = stripMarkdownFormatting(line).replace(/^[-•]\s*/, "");
      const match = /^ataques?\s*:\s*(.+)$/i.exec(cleanLine);
      if (match?.[1]?.trim()) {
        return match[1].trim();
      }
    }
  }

  const shortDesc = stripMarkdownFormatting(monster.shortDescription ?? "");
  if (!shortDesc) return "";

  const prefixed = /^ataques?\s*:\s*(.+)$/i.exec(shortDesc);
  if (prefixed?.[1]?.trim()) {
    return prefixed[1].trim();
  }

  // Só usa shortDescription como fallback se parecer uma descrição de ataque
  const normalizedShort = normalizeForMatch(shortDesc);
  if (
    /\([^)]*\)/.test(shortDesc) ||
    /\b(por\s+arma|garra|mordida|tentaculo|ferrao|chifre|chifrada|cauda|asa|soco|mao|pancada|investida|pisoteio|esmagar|esmagamento|bico|pinca|casco|pata|espinho|toque|espada|clava|lanca|arco)/.test(
      normalizedShort,
    )
  ) {
    return shortDesc;
  }

  return "";
}

/**
 * Divide a string de ataques em segmentos individuais (respeitando parênteses),
 * separando por vírgula, ponto e vírgula ou " ou ".
 */
function splitAttackSegments(rawText: string): string[] {
  const segments: string[] = [];
  let current = "";
  let parenDepth = 0;

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    if (ch === "(") {
      parenDepth += 1;
      current += ch;
      continue;
    }
    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
      continue;
    }

    if (parenDepth === 0 && (ch === "," || ch === ";")) {
      if (current.trim()) segments.push(current.trim());
      current = "";
      continue;
    }

    current += ch;
  }

  if (current.trim()) {
    segments.push(current.trim());
  }

  // Também separa conectivos " ou " fora de parênteses (ex.: "Mão (1d6) ou Por Arma")
  const expanded: string[] = [];
  for (const segment of segments) {
    const parts = segment.split(/\s+ou\s+(?![^()]*\))/i);
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed) expanded.push(trimmed);
    }
  }

  return expanded;
}

function cleanAttackName(rawName: string): string {
  return stripMarkdownFormatting(rawName)
    .replace(/^[-–—•,.;:\s]+/, "")
    .replace(/[-–—•,.;:\s]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shouldIgnoreAttackName(name: string): boolean {
  const normalized = normalizeForMatch(name);
  if (!normalized || normalized.length < 2) return true;
  return IGNORED_ATTACK_PATTERNS.some((pattern) => pattern.test(normalized));
}

export interface ParsedMonsterAttack {
  name: string;
  bth: string;
  dmg: string;
  description: string;
}

/**
 * Extrai ataques estruturados de um monstro do Compêndio.
 * - Ignora ataques genéricos como "por arma" ou "veja abaixo"
 * - Cria 1 entrada por tipo de ataque (ex.: "2 garras" com BA "+9" e Dano "1d4")
 */
export function parseMonsterAttacks(
  monster: Pick<
    MonsterEntity,
    "level" | "completeDescription" | "shortDescription"
  >,
): ParsedMonsterAttack[] {
  const rawAttacks = extractRawAttacksText(monster);
  if (!rawAttacks) return [];

  const bth = formatMonsterAttackBonus(monster.level);
  const segments = splitAttackSegments(rawAttacks);
  const results: ParsedMonsterAttack[] = [];

  for (const rawSegment of segments) {
    const cleanedSegment = rawSegment
      .replace(/[-–—]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleanedSegment) continue;

    const parenMatch = /^([^()]+?)\s*\(([^()]*)\)?(.*)$/.exec(cleanedSegment);

    if (parenMatch) {
      const name = cleanAttackName(parenMatch[1]);
      if (shouldIgnoreAttackName(name)) continue;

      const insideParen = parenMatch[2].trim();
      const trailing = cleanAttackName(parenMatch[3] ?? "");
      const dmg = normalizeMonsterDamageFormula(insideParen);

      const noteParts: string[] = [];
      if (!dmg && insideParen) {
        noteParts.push(insideParen);
      }
      if (trailing && !shouldIgnoreAttackName(trailing)) {
        noteParts.push(trailing);
      }

      results.push({
        name,
        bth,
        dmg,
        description: noteParts.join(" — "),
      });
      continue;
    }

    // Sem parênteses (ex.: "4 Tentáculos", "Mordida", "Por Arma")
    const name = cleanAttackName(cleanedSegment.replace(/\s*\([^)]*$/, ""));
    if (shouldIgnoreAttackName(name)) continue;

    results.push({
      name,
      bth,
      dmg: "",
      description: "",
    });
  }

  return results;
}

/**
 * Converte os ataques parseados de um monstro do Compêndio para o formato IWeapon[] da ficha.
 */
export function buildMonsterWeaponsFromCompendium(
  monster?: Pick<
    MonsterEntity,
    "level" | "completeDescription" | "shortDescription"
  >,
): IWeapon[] {
  if (!monster) return [];

  return parseMonsterAttacks(monster).map((attack) => ({
    id: uuidv4(),
    name: attack.name,
    bth: attack.bth,
    dmg: attack.dmg,
    ev: 0,
    icon: "",
    description: attack.description,
  }));
}
