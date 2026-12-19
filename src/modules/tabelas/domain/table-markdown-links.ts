import { normalizeTableLookupKey } from "./table-import";
import type { RollTable } from "./types";

export type RollTableSummary = Pick<RollTable, "id" | "name">;

export interface ResolvedRollTableLink {
  kind: "table" | "group";
  href: string;
  title: string;
  matchedTableName?: string;
  matchedCount: number;
}

export interface RollTableLinkIndex {
  exactMap: Map<string, RollTableSummary>;
  baseNameMap: Map<string, RollTableSummary[]>;
  prefixGroupMap: Map<
    string,
    {
      searchQuery: string;
      tables: RollTableSummary[];
    }
  >;
}

export type TextTableSegment =
  | { type: "text"; value: string }
  | {
      type: "link";
      value: string;
      href: string;
      title: string;
      match: ResolvedRollTableLink;
    };

const TABELA_PREFIX_RE = /(?:^|[^\p{L}\p{N}_])(Tabela\s*:\s*)/giu;

const TRAILING_DICE_RE =
  /^\s*(?:\(\s*(?:\d*d(?:\d+|%)(?:\s*[+-]\s*\d+)?)\s*\)|\{\s*(?:\d*d(?:\d+|%)(?:\s*[+-]\s*\d+)?)\s*\}|\d*d(?:\d+|%)(?:\s*[+-]\s*\d+)?)(?=$|[\s.,;:!?|)\]])/i;

const PARENTHETICAL_SUFFIX_RE = /\s*\(([^)]+)\)\s*$/;

const SPELL_VARIANT_HINT_RE = /\b(feiti[cç]o|magia|encantamento)\b/i;

function compareBaseCandidates(
  a: RollTableSummary,
  b: RollTableSummary,
): number {
  const aParen = PARENTHETICAL_SUFFIX_RE.exec(a.name)?.[1] ?? "";
  const bParen = PARENTHETICAL_SUFFIX_RE.exec(b.name)?.[1] ?? "";

  const aIsSpell = SPELL_VARIANT_HINT_RE.test(aParen) ? 1 : 0;
  const bIsSpell = SPELL_VARIANT_HINT_RE.test(bParen) ? 1 : 0;
  if (aIsSpell !== bIsSpell) {
    return bIsSpell - aIsSpell;
  }

  return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
}

/**
 * Constrói índice em memória para casamento inteligente de nomes de tabelas:
 * 1) Nome exato normalizado (sem acentos/caixa/pontuação);
 * 2) Nome base sem sufixo entre parênteses (ex.: "Confusão" -> "Confusão (Feitiço)",
 *    "Bestas Mágicas" -> "Bestas Mágicas (Familiar)");
 * 3) Grupo por prefixo antes de ":" (ex.: "Teletransporte" -> "/tabelas?search=Teletransporte").
 */
export function buildRollTableLinkIndex(
  tables: RollTableSummary[],
): RollTableLinkIndex {
  const exactMap = new Map<string, RollTableSummary>();
  const baseNameMap = new Map<string, RollTableSummary[]>();
  const prefixGroupMap = new Map<
    string,
    { searchQuery: string; tables: RollTableSummary[] }
  >();

  for (const table of tables) {
    const cleanName = table.name.trim();
    if (!cleanName) continue;

    const exactKey = normalizeTableLookupKey(cleanName);
    if (exactKey && !exactMap.has(exactKey)) {
      exactMap.set(exactKey, table);
    }

    if (PARENTHETICAL_SUFFIX_RE.test(cleanName)) {
      const baseName = cleanName.replace(PARENTHETICAL_SUFFIX_RE, "").trim();
      const baseKey = normalizeTableLookupKey(baseName);
      if (baseKey) {
        const list = baseNameMap.get(baseKey) ?? [];
        list.push(table);
        baseNameMap.set(baseKey, list);
      }
    }

    const colonIndex = cleanName.indexOf(":");
    if (colonIndex > 0) {
      const prefix = cleanName.slice(0, colonIndex).trim();
      const prefixKey = normalizeTableLookupKey(prefix);
      if (prefixKey) {
        const existing = prefixGroupMap.get(prefixKey);
        if (existing) {
          existing.tables.push(table);
        } else {
          prefixGroupMap.set(prefixKey, {
            searchQuery: prefix,
            tables: [table],
          });
        }
      }
    }
  }

  for (const list of baseNameMap.values()) {
    list.sort(compareBaseCandidates);
  }

  for (const group of prefixGroupMap.values()) {
    group.tables.sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
    );
  }

  return { exactMap, baseNameMap, prefixGroupMap };
}

/**
 * Resolve um candidato de nome de tabela contra o índice seguindo a ordem de prioridade:
 * 1) Match exato
 * 2) Match por nome base (ignorando sufixo entre parênteses)
 * 3) Match por grupo de prefixo (antes de ":")
 */
export function resolveRollTableName(
  rawCandidate: string,
  index: RollTableLinkIndex,
): ResolvedRollTableLink | null {
  const key = normalizeTableLookupKey(rawCandidate);
  if (!key) return null;

  const exact = index.exactMap.get(key);
  if (exact) {
    return {
      kind: "table",
      href: `/tabelas/${exact.id}`,
      title: `Abrir tabela: ${exact.name}`,
      matchedTableName: exact.name,
      matchedCount: 1,
    };
  }

  const baseMatches = index.baseNameMap.get(key);
  if (baseMatches && baseMatches.length > 0) {
    const best = baseMatches[0];
    return {
      kind: "table",
      href: `/tabelas/${best.id}`,
      title: `Abrir tabela: ${best.name}`,
      matchedTableName: best.name,
      matchedCount: 1,
    };
  }

  const group = index.prefixGroupMap.get(key);
  if (group && group.tables.length > 0) {
    if (group.tables.length === 1) {
      const single = group.tables[0];
      return {
        kind: "table",
        href: `/tabelas/${single.id}`,
        title: `Abrir tabela: ${single.name}`,
        matchedTableName: single.name,
        matchedCount: 1,
      };
    }

    return {
      kind: "group",
      href: `/tabelas?search=${encodeURIComponent(group.searchQuery)}`,
      title: `Ver ${group.tables.length} tabelas de ${group.searchQuery}`,
      matchedCount: group.tables.length,
    };
  }

  return null;
}

function collectCandidateEndPositions(clause: string): number[] {
  const positions = new Set<number>();
  const trimmedLen = clause.trimEnd().length;
  if (trimmedLen > 0) {
    positions.add(trimmedLen);
  }

  for (let i = 1; i < clause.length; i += 1) {
    const ch = clause[i];
    if (
      ch === " " ||
      ch === "\t" ||
      ch === "." ||
      ch === "," ||
      ch === ";" ||
      ch === ":" ||
      ch === "|" ||
      ch === "(" ||
      ch === "{" ||
      ch === "]" ||
      ch === "—" ||
      ch === "–"
    ) {
      positions.add(i);
    } else if (ch === ")") {
      positions.add(i + 1);
    }
  }

  return Array.from(positions).sort((a, b) => b - a);
}

/**
 * Segmenta uma string de texto encontrando referências no padrão
 * `Tabela: Nome da tabela [rolagem]` cujo nome corresponda a alguma tabela
 * cadastrada em `/tabelas`.
 */
export function parseTableLinksInText(
  text: string,
  index: RollTableLinkIndex,
): TextTableSegment[] {
  if (
    !text ||
    (index.exactMap.size === 0 &&
      index.baseNameMap.size === 0 &&
      index.prefixGroupMap.size === 0)
  ) {
    return [{ type: "text", value: text }];
  }

  const segments: TextTableSegment[] = [];
  let cursor = 0;

  TABELA_PREFIX_RE.lastIndex = 0;
  let prefixMatch = TABELA_PREFIX_RE.exec(text);

  while (prefixMatch !== null) {
    const fullMatch = prefixMatch[0];
    const prefixToken = prefixMatch[1];
    const labelStart =
      prefixMatch.index + (fullMatch.length - prefixToken.length);
    const afterPrefix = prefixMatch.index + fullMatch.length;

    if (labelStart < cursor) {
      prefixMatch = TABELA_PREFIX_RE.exec(text);
      continue;
    }

    // Limita a busca da cláusula até quebra de linha, barra de coluna ou fim de frase forte
    const rest = text.slice(afterPrefix);
    const stopMatch = /[\r\n|;!?[\]]/.exec(rest);
    const clauseEnd = Math.min(stopMatch ? stopMatch.index : rest.length, 140);
    const clause = rest.slice(0, clauseEnd);

    const candidateEnds = collectCandidateEndPositions(clause);
    let matchedEndOffset = -1;
    let resolved: ResolvedRollTableLink | null = null;

    for (const endPos of candidateEnds) {
      const candidateSlice = clause.slice(0, endPos);
      const trimmedSlice = candidateSlice.trimEnd();
      if (
        !trimmedSlice ||
        trimmedSlice.length !== candidateSlice.length ||
        /[.,;:!?—–-]$/.test(trimmedSlice)
      ) {
        continue;
      }

      const candidateResolution = resolveRollTableName(trimmedSlice, index);
      if (candidateResolution) {
        // Inclui rolagem opcional logo após o nome (ex.: " d100", " 1d20", " (1d4)", " {d100}")
        const afterName = clause.slice(endPos);
        const diceMatch = TRAILING_DICE_RE.exec(afterName);
        matchedEndOffset = endPos + (diceMatch ? diceMatch[0].length : 0);
        resolved = candidateResolution;
        break;
      }
    }

    if (resolved && matchedEndOffset > 0) {
      const linkEnd = afterPrefix + matchedEndOffset;
      if (labelStart > cursor) {
        segments.push({
          type: "text",
          value: text.slice(cursor, labelStart),
        });
      }

      segments.push({
        type: "link",
        value: text.slice(labelStart, linkEnd).trimEnd(),
        href: resolved.href,
        title: resolved.title,
        match: resolved,
      });

      cursor = linkEnd;
      TABELA_PREFIX_RE.lastIndex = cursor;
    }

    prefixMatch = TABELA_PREFIX_RE.exec(text);
  }

  if (cursor === 0) {
    return [{ type: "text", value: text }];
  }

  if (cursor < text.length) {
    segments.push({
      type: "text",
      value: text.slice(cursor),
    });
  }

  return segments;
}

interface MdastNode {
  type: string;
  value?: string;
  url?: string;
  title?: string | null;
  children?: MdastNode[];
}

const SKIPPED_PARENT_TYPES = new Set([
  "link",
  "linkReference",
  "definition",
  "code",
  "inlineCode",
  "html",
]);

function transformMdastChildren(
  node: MdastNode,
  index: RollTableLinkIndex,
): void {
  if (!node.children || SKIPPED_PARENT_TYPES.has(node.type)) {
    return;
  }

  const nextChildren: MdastNode[] = [];
  let changed = false;

  for (const child of node.children) {
    if (child.type === "text" && typeof child.value === "string") {
      const segments = parseTableLinksInText(child.value, index);
      if (segments.length === 1 && segments[0].type === "text") {
        nextChildren.push(child);
      } else {
        changed = true;
        for (const segment of segments) {
          if (segment.type === "text") {
            nextChildren.push({ type: "text", value: segment.value });
          } else {
            nextChildren.push({
              type: "link",
              url: segment.href,
              title: segment.title,
              children: [{ type: "text", value: segment.value }],
            });
          }
        }
      }
    } else {
      transformMdastChildren(child, index);
      nextChildren.push(child);
    }
  }

  if (changed) {
    node.children = nextChildren;
  }
}

/**
 * Plugin remark que transforma dinamicamente menções `Tabela: ...` em links
 * para `/tabelas/[id]` ou `/tabelas?search=...` diretamente na AST Markdown,
 * preservando blocos de código, links já existentes e formatação inline.
 */
export function remarkRollTableLinks(index: RollTableLinkIndex) {
  return (tree: MdastNode) => {
    if (
      index.exactMap.size === 0 &&
      index.baseNameMap.size === 0 &&
      index.prefixGroupMap.size === 0
    ) {
      return;
    }
    transformMdastChildren(tree, index);
  };
}

export function isRollTableInternalHref(href?: string): boolean {
  if (!href) return false;
  return (
    href === "/tabelas" ||
    href.startsWith("/tabelas/") ||
    href.startsWith("/tabelas?")
  );
}
