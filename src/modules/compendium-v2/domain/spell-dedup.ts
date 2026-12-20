import {
  type CompendiumEntity,
  getSpellClasses,
  normalizeSpellClasses,
  normalizeTags,
  type SpellClassLevel,
  type SpellEntity,
  slugify,
} from "./types";

function scoreSpellCompleteness(spell: SpellEntity): number {
  let score = 0;

  const completeLen = spell.completeDescription?.trim().length ?? 0;
  const shortLen = spell.shortDescription?.trim().length ?? 0;
  const classes = getSpellClasses(spell);
  const thumb = spell.thumbnail?.trim() ?? "";

  if (completeLen > 0) {
    score += 1000 + Math.min(200, Math.floor(completeLen / 10));
  }
  if (shortLen > 0) {
    score += 500 + Math.min(100, Math.floor(shortLen / 5));
  }
  if (classes.length > 1) {
    score += 250 + classes.length * 10;
  }
  if (thumb) {
    score += thumb.startsWith("/new-icons/") ? 120 : 60;
  }
  if (spell.scope === "user" && spell.isModified) {
    score += 60;
  }
  // Prefere Title Case ("Criar Água") sobre sentence case ("Criar água") em empate
  const words = spell.name.trim().split(/\s+/);
  if (
    words.length > 1 &&
    words.slice(1).some((w) => w.length > 2 && /^[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(w))
  ) {
    score += 15;
  }

  return score;
}

/**
 * Mescla um grupo de feitiços duplicados (mesmo nome normalizado) preservando
 * o registro mais completo e unindo todas as classes/níveis e tags.
 */
export function mergeDuplicateSpellGroup(group: SpellEntity[]): {
  primary: SpellEntity;
  redundantIds: string[];
} {
  if (group.length <= 1) {
    return { primary: group[0], redundantIds: [] };
  }

  const ranked = [...group].sort((a, b) => {
    const scoreDiff = scoreSpellCompleteness(b) - scoreSpellCompleteness(a);
    if (scoreDiff !== 0) return scoreDiff;
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });

  const winner = ranked[0];
  const redundantIds = ranked.slice(1).map((item) => item.id);

  const allClasses: SpellClassLevel[] = [];
  const allTags: string[] = [];
  let shortDescription = winner.shortDescription?.trim() ?? "";
  let completeDescription = winner.completeDescription?.trim() ?? "";
  let thumbnail = winner.thumbnail?.trim() ?? "";
  let dmScreen = winner.dmScreen;

  for (const item of ranked) {
    allClasses.push(...getSpellClasses(item));
    allTags.push(...item.tags);
    if (!shortDescription && item.shortDescription?.trim()) {
      shortDescription = item.shortDescription.trim();
    }
    if (!completeDescription && item.completeDescription?.trim()) {
      completeDescription = item.completeDescription.trim();
    }
    if (!thumbnail && item.thumbnail?.trim()) {
      thumbnail = item.thumbnail.trim();
    }
    if (item.dmScreen) {
      dmScreen = true;
    }
  }

  const mergedClasses = normalizeSpellClasses(
    allClasses,
    winner.type,
    winner.level,
  );
  const primaryClass = mergedClasses[0];

  const primary: SpellEntity = {
    ...winner,
    shortDescription,
    completeDescription,
    thumbnail,
    dmScreen,
    tags: normalizeTags(allTags),
    classes: mergedClasses,
    type: primaryClass.type,
    level: primaryClass.level,
  };

  return { primary, redundantIds };
}

/**
 * Deduplica uma lista de feitiços por nome normalizado (`slugify(name)`),
 * mantendo o registro mais completo e unindo classes/tags de eventuais duplicatas.
 */
export function deduplicateSpellEntities(spells: SpellEntity[]): SpellEntity[] {
  const groups = new Map<string, SpellEntity[]>();
  const keyOrder: string[] = [];

  for (const spell of spells) {
    const key = slugify(spell.name.trim()) || spell.id;
    const list = groups.get(key);
    if (list) {
      list.push(spell);
    } else {
      groups.set(key, [spell]);
      keyOrder.push(key);
    }
  }

  const result: SpellEntity[] = [];
  for (const key of keyOrder) {
    const group = groups.get(key);
    if (group && group.length > 0) {
      result.push(mergeDuplicateSpellGroup(group).primary);
    }
  }
  return result;
}

/**
 * Deduplica apenas os feitiços dentro de uma lista heterogênea do Compendium,
 * preservando todas as outras categorias intactas na mesma ordem.
 */
export function deduplicateCompendiumEntities(
  entities: CompendiumEntity[],
): CompendiumEntity[] {
  const spellGroups = new Map<string, SpellEntity[]>();
  const hasAnyDuplicate = { value: false };

  for (const entity of entities) {
    if (entity.category !== "feitiços") continue;
    const key = slugify(entity.name.trim()) || entity.id;
    const list = spellGroups.get(key);
    if (list) {
      list.push(entity);
      hasAnyDuplicate.value = true;
    } else {
      spellGroups.set(key, [entity]);
    }
  }

  if (!hasAnyDuplicate.value) {
    return entities;
  }

  const resolvedByKey = new Map<string, SpellEntity>();
  for (const [key, group] of spellGroups.entries()) {
    resolvedByKey.set(key, mergeDuplicateSpellGroup(group).primary);
  }

  const emittedSpellKeys = new Set<string>();
  const result: CompendiumEntity[] = [];

  for (const entity of entities) {
    if (entity.category !== "feitiços") {
      result.push(entity);
      continue;
    }
    const key = slugify(entity.name.trim()) || entity.id;
    if (emittedSpellKeys.has(key)) continue;
    emittedSpellKeys.add(key);
    const merged = resolvedByKey.get(key);
    if (merged) result.push(merged);
  }

  return result;
}
