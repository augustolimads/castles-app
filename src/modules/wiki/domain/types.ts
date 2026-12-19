export const WIKI_NOTE_CATEGORIES = [
  "npc",
  "local",
  "faccao",
  "sessao",
  "item",
  "lore",
  "outro",
] as const;

export type WikiNoteCategory = (typeof WIKI_NOTE_CATEGORIES)[number];

export const WIKI_NOTE_CATEGORY_LABELS: Record<WikiNoteCategory, string> = {
  npc: "NPC",
  local: "Local",
  faccao: "Facção",
  sessao: "Sessão",
  item: "Item",
  lore: "Lore",
  outro: "Outro",
};

export interface WikiBook {
  id: string;
  title: string;
  description: string;
  coverImage: string;
  createdAt: string;
  updatedAt: string;
}

export interface WikiNote {
  id: string;
  wikiId: string;
  title: string;
  category: WikiNoteCategory;
  image: string;
  tags: string[];
  content: string;
  createdAt: string;
  updatedAt: string;
}

export type WikiBookSort =
  | "updated_desc"
  | "title_asc"
  | "title_desc"
  | "notes_desc";

export type WikiNoteSort =
  | "updated_desc"
  | "updated_asc"
  | "title_asc"
  | "title_desc";

export function slugifyWikiSegment(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
}

export function generateWikiId(prefix: "wiki" | "nota", title: string): string {
  const slug = slugifyWikiSegment(title) || prefix;
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${slug}-${suffix}`;
}

export function isWikiNoteCategory(value: unknown): value is WikiNoteCategory {
  return (
    typeof value === "string" &&
    WIKI_NOTE_CATEGORIES.includes(value as WikiNoteCategory)
  );
}

export function normalizeWikiTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizeWikiTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of tags) {
    const normalized = normalizeWikiTag(raw);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

export function parseWikiTagsInput(raw: string): string[] {
  return normalizeWikiTags(raw.split(","));
}

export function getWikiUrl(wikiId: string): string {
  return `/wiki/${encodeURIComponent(wikiId)}`;
}

export function getWikiNoteUrl(wikiId: string, noteId: string): string {
  return `/wiki/${encodeURIComponent(wikiId)}/${encodeURIComponent(noteId)}`;
}

export function buildWikiNoteMarkdownLink(
  wikiId: string,
  note: Pick<WikiNote, "id" | "title">,
): string {
  const safeTitle = (note.title || "Nota sem título")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")");
  return `[${safeTitle}](${getWikiNoteUrl(wikiId, note.id)})`;
}

export function parseWikiNoteHref(
  href?: string | null,
): { wikiId: string; noteId: string } | null {
  if (!href) return null;
  const trimmed = href.trim();
  const match = trimmed.match(/^\/wiki\/([^/?#]+)\/([^/?#]+)(?:[?#].*)?$/);
  if (!match) return null;

  try {
    const wikiId = decodeURIComponent(match[1]);
    const noteId = decodeURIComponent(match[2]);
    if (!wikiId || !noteId || noteId === "nova") return null;
    return { wikiId, noteId };
  } catch {
    return null;
  }
}

/**
 * Extrai os IDs de notas referenciadas via links `/wiki/{wikiId}/{noteId}` em Markdown.
 */
export function extractReferencedNoteIds(
  content: string,
  wikiId?: string,
): string[] {
  if (!content) return [];

  const refs = new Set<string>();
  const regex = /\]\((\/wiki\/[^)\s]+)\)/g;
  let match = regex.exec(content);

  while (match !== null) {
    const parsed = parseWikiNoteHref(match[1]);
    if (parsed && (!wikiId || parsed.wikiId === wikiId)) {
      refs.add(parsed.noteId);
    }
    match = regex.exec(content);
  }

  return Array.from(refs);
}

/**
 * Converte Markdown em um trecho limpo de texto para cards e preview no hover.
 */
export function extractMarkdownExcerpt(
  markdown: string,
  maxLength = 180,
): string {
  if (!markdown) return "";

  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[>\-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}
