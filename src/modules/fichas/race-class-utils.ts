import type {
  LegacyCharClass,
  LegacyRace,
} from "@/modules/compendium-v2/data/adapters";
import { slugify } from "@/modules/compendium-v2/domain/types";

export const FALLBACK_RACE_NAMES = [
  "Anão",
  "Elfo",
  "Gnomo",
  "Humano",
  "Meio-Elfo",
  "Meio-Orc",
  "Pequenino",
] as const;

export const FALLBACK_CLASS_NAMES = [
  "Assassino",
  "Bárbaro",
  "Bardo",
  "Cavaleiro",
  "Clérigo",
  "Combatente",
  "Druida",
  "Explorador",
  "Ilusionista",
  "Lutador",
  "Mago",
  "Paladino",
  "Trapaceiro",
] as const;

export interface SelectOption {
  label: string;
  value: string;
}

export function normalizeRaceSlug(raw?: string | null): string {
  const key = slugify((raw ?? "").trim());
  if (!key) return "";
  if (key === "halfling") return "pequenino";
  if (
    key === "meio-humano" ||
    key === "meio-elfo-humano" ||
    key === "meio-elfo-elfo" ||
    key.startsWith("meio-elfo-")
  ) {
    return "meio-elfo";
  }
  return key;
}

export function normalizeClassSlug(raw?: string | null): string {
  const key = slugify((raw ?? "").trim());
  if (!key) return "";
  if (key === "monge") return "lutador";
  return key;
}

export function findCompendiumRace(
  rawRace: string | undefined | null,
  races: LegacyRace[],
): LegacyRace | undefined {
  const trimmed = (rawRace ?? "").trim();
  const key = normalizeRaceSlug(trimmed);
  if (!key) return undefined;

  return races.find((race) => {
    const raceNameKey = normalizeRaceSlug(race.name);
    const raceSlugKey = normalizeRaceSlug(race.slug);
    return (
      race.id === trimmed ||
      raceSlugKey === key ||
      raceNameKey === key ||
      raceNameKey.startsWith(`${key}-`) ||
      key.startsWith(`${raceNameKey}-`)
    );
  });
}

export function findCompendiumClass(
  rawClass: string | undefined | null,
  classes: LegacyCharClass[],
): LegacyCharClass | undefined {
  const trimmed = (rawClass ?? "").trim();
  const key = normalizeClassSlug(trimmed);
  if (!key) return undefined;

  return classes.find((cls) => {
    const clsNameKey = normalizeClassSlug(cls.name);
    const clsSlugKey = normalizeClassSlug(cls.slug);
    return cls.id === trimmed || clsSlugKey === key || clsNameKey === key;
  });
}

export function resolveRaceSelectState(
  rawRace: string | undefined | null,
  races: LegacyRace[],
): { options: SelectOption[]; selectedValue: string } {
  const baseNames =
    races.length > 0 ? races.map((r) => r.name) : [...FALLBACK_RACE_NAMES];

  const options: SelectOption[] = [];
  const byNormalizedSlug = new Map<string, string>();

  for (const name of baseNames) {
    const norm = normalizeRaceSlug(name);
    if (!norm || byNormalizedSlug.has(norm)) continue;
    byNormalizedSlug.set(norm, name);
    options.push({ label: name, value: name });
  }

  const trimmed = (rawRace ?? "").trim();
  if (!trimmed) {
    return { options, selectedValue: "" };
  }

  // Preserva correspondência exata se já existir nas opções
  const exact = options.find((opt) => opt.value === trimmed);
  if (exact) {
    return { options, selectedValue: exact.value };
  }

  const matchedBySlug = byNormalizedSlug.get(normalizeRaceSlug(trimmed));
  if (matchedBySlug) {
    return { options, selectedValue: matchedBySlug };
  }

  // Raça customizada / homebrew: inclui como opção para não ficar em branco
  return {
    options: [{ label: trimmed, value: trimmed }, ...options],
    selectedValue: trimmed,
  };
}

export function resolveClassSelectState(
  rawClass: string | undefined | null,
  classes: LegacyCharClass[],
): { options: SelectOption[]; selectedValue: string } {
  const baseNames =
    classes.length > 0 ? classes.map((c) => c.name) : [...FALLBACK_CLASS_NAMES];

  const options: SelectOption[] = [];
  const byNormalizedSlug = new Map<string, string>();

  for (const name of baseNames) {
    const norm = normalizeClassSlug(name);
    if (!norm || byNormalizedSlug.has(norm)) continue;
    byNormalizedSlug.set(norm, name);
    options.push({ label: name, value: name });
  }

  const trimmed = (rawClass ?? "").trim();
  if (!trimmed) {
    return { options, selectedValue: "" };
  }

  const exact = options.find((opt) => opt.value === trimmed);
  if (exact) {
    return { options, selectedValue: exact.value };
  }

  const matchedBySlug = byNormalizedSlug.get(normalizeClassSlug(trimmed));
  if (matchedBySlug) {
    return { options, selectedValue: matchedBySlug };
  }

  return {
    options: [{ label: trimmed, value: trimmed }, ...options],
    selectedValue: trimmed,
  };
}
