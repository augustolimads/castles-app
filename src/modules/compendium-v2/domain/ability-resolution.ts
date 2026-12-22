import {
  type AbilityEntity,
  type ClassEntity,
  type CompendiumEntity,
  type MonsterEntity,
  type RaceEntity,
  slugify,
} from "./types";

function scoreAbilityCompleteness(ability: AbilityEntity): number {
  let score = 0;
  const completeLen = ability.completeDescription?.trim().length ?? 0;
  const shortLen = ability.shortDescription?.trim().length ?? 0;
  const thumb = ability.thumbnail?.trim() ?? "";

  if (completeLen > 0) {
    score += 1000 + Math.min(200, Math.floor(completeLen / 10));
  }
  if (shortLen > 0) {
    score += 500 + Math.min(100, Math.floor(shortLen / 5));
  }
  if (thumb) {
    score += thumb.startsWith("/new-icons/") ? 120 : 60;
  }
  if (ability.scope === "user" && ability.isModified) {
    score += 60;
  }
  return score;
}

export function pickRichestAbility(
  candidates: AbilityEntity[],
  preferredSlug?: string,
): AbilityEntity {
  if (candidates.length === 1) return candidates[0];
  return [...candidates].sort((a, b) => {
    if (preferredSlug) {
      const aHasContent =
        (a.completeDescription?.trim().length ?? 0) > 0 ||
        (a.shortDescription?.trim().length ?? 0) > 0;
      const bHasContent =
        (b.completeDescription?.trim().length ?? 0) > 0 ||
        (b.shortDescription?.trim().length ?? 0) > 0;
      const aPreferred =
        aHasContent && slugify(a.type.replace(/-\d+$/, "")) === preferredSlug
          ? 1
          : 0;
      const bPreferred =
        bHasContent && slugify(b.type.replace(/-\d+$/, "")) === preferredSlug
          ? 1
          : 0;
      if (aPreferred !== bPreferred) return bPreferred - aPreferred;
    }
    const scoreDiff = scoreAbilityCompleteness(b) - scoreAbilityCompleteness(a);
    if (scoreDiff !== 0) return scoreDiff;
    if (preferredSlug) {
      const aMatch =
        slugify(a.type.replace(/-\d+$/, "")) === preferredSlug ? 1 : 0;
      const bMatch =
        slugify(b.type.replace(/-\d+$/, "")) === preferredSlug ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
    }
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  })[0];
}

export function extractAbilityLevel(
  ability: Pick<AbilityEntity, "type" | "tags">,
): number {
  const typeMatch = ability.type.match(/-(\d+)$/);
  if (typeMatch) {
    const parsed = Number.parseInt(typeMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
  }
  for (const tag of ability.tags ?? []) {
    const tagMatch = tag.match(/^nivel-(\d+)$/i);
    if (tagMatch) {
      const parsed = Number.parseInt(tagMatch[1], 10);
      if (Number.isFinite(parsed) && parsed >= 1) return parsed;
    }
  }
  return 1;
}

interface AbilityIndex {
  all: AbilityEntity[];
  byId: Map<string, AbilityEntity>;
  byOriginId: Map<string, AbilityEntity>;
  byNameKey: Map<string, AbilityEntity[]>;
}

function buildAbilityIndex(allMerged: CompendiumEntity[]): AbilityIndex {
  const all: AbilityEntity[] = [];
  const byId = new Map<string, AbilityEntity>();
  const byOriginId = new Map<string, AbilityEntity>();
  const byNameKey = new Map<string, AbilityEntity[]>();

  for (const item of allMerged) {
    if (item.category !== "habilidades") continue;
    all.push(item);
    byId.set(item.id, item);
    if (item.originId) {
      byOriginId.set(item.originId, item);
    }
    const nameKey = slugify(item.name.trim());
    if (nameKey) {
      const list = byNameKey.get(nameKey);
      if (list) {
        list.push(item);
      } else {
        byNameKey.set(nameKey, [item]);
      }
    }
  }

  return { all, byId, byOriginId, byNameKey };
}

function resolveToCanonicalAbility(
  ability: AbilityEntity,
  index: AbilityIndex,
  preferredSlug?: string,
): AbilityEntity {
  const nameKey = slugify(ability.name.trim());
  const sameName = nameKey ? index.byNameKey.get(nameKey) : undefined;
  if (!sameName || sameName.length <= 1) return ability;

  const richest = pickRichestAbility(sameName, preferredSlug);
  // Preserva o tipo com nível da habilidade original caso a entidade canônica mais rica seja genérica
  if (
    richest.id !== ability.id &&
    /-\d+$/.test(ability.type) &&
    !/-\d+$/.test(richest.type)
  ) {
    return {
      ...richest,
      type: ability.type,
    };
  }
  return richest;
}

/**
 * Resolve todas as habilidades vinculadas a uma Raça, Classe ou Monstro no Compendium.
 * - Aceita `traits` por ID, `originId` ou nome normalizado (`slugify`).
 * - Para Classes e Raças, também inclui habilidades cujo `type` corresponde à entidade.
 * - Sempre referencia a entidade mais completa de `habilidades` com o mesmo nome normalizado.
 */
export function resolveEntityTraits(
  entry: RaceEntity | ClassEntity | MonsterEntity,
  allMerged: CompendiumEntity[],
): AbilityEntity[] {
  const index = buildAbilityIndex(allMerged);
  const entrySlug = slugify(entry.name.trim());
  const seenNameKeys = new Set<string>();
  const resolved: AbilityEntity[] = [];

  const pushAbility = (rawAbility: AbilityEntity) => {
    const canonical = resolveToCanonicalAbility(rawAbility, index, entrySlug);
    const dedupKey = slugify(canonical.name.trim()) || canonical.id;
    if (seenNameKeys.has(dedupKey)) return;
    seenNameKeys.add(dedupKey);
    resolved.push(canonical);
  };

  for (const traitRef of entry.traits ?? []) {
    const trimmed = traitRef.trim();
    if (!trimmed) continue;

    const byId = index.byId.get(trimmed) ?? index.byOriginId.get(trimmed);
    if (byId) {
      pushAbility(byId);
      continue;
    }

    const nameKey = slugify(trimmed);
    const byName = nameKey ? index.byNameKey.get(nameKey) : undefined;
    if (byName && byName.length > 0) {
      pushAbility(pickRichestAbility(byName, entrySlug));
    }
  }

  if (entry.category === "classes" && entrySlug) {
    for (const ability of index.all) {
      const rawTypeBase = ability.type.replace(/-\d+$/, "").trim();
      const typeSlug = slugify(rawTypeBase);
      if (typeSlug && typeSlug === entrySlug) {
        pushAbility(ability);
      }
    }
  } else if (entry.category === "raças" && entrySlug) {
    for (const ability of index.all) {
      const typeSlug = slugify(ability.type.trim());
      if (typeSlug && typeSlug === entrySlug) {
        pushAbility(ability);
      }
    }
  }

  if (entry.category === "classes") {
    resolved.sort((a, b) => {
      const levelDiff = extractAbilityLevel(a) - extractAbilityLevel(b);
      if (levelDiff !== 0) return levelDiff;
      return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    });
  }

  return resolved;
}
