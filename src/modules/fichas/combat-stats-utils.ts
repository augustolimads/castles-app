import type { LegacyCharClass } from "@/modules/compendium-v2/data/adapters";
import { setAttributeMod } from "./attributeLogic";
import type { CharacterState, IItem } from "./types";

export type EncumbranceLevel = "normal" | "heavy" | "overloaded";

export interface DynamicAcResult {
  base: number;
  rawDexMod: number;
  appliedDexMod: number;
  useDexMod: boolean;
  dexDeniedByOverload: boolean;
  equippedArmorBonus: number;
  equippedArmorItems: Array<{ id: string; name: string; ac: number }>;
  manualBonus: number;
  head: number;
  total: number;
}

export interface DynamicBaResult {
  level: number;
  className: string;
  baseFromClassOrLevel: number;
  source: "class" | "level";
  manualBonus: number;
  override: number | null;
  total: number;
}

export interface DynamicSpeedResult {
  baseFt: number;
  bonusFt: number;
  unencumberedFt: number;
  penaltyFt: number;
  finalFt: number;
  finalMeters: number;
  ftText: string;
  mText: string;
  combined: string;
  encumbranceLevel: EncumbranceLevel;
}

function normalizeLookup(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function getEncumbranceLevel(
  total: number,
  rating: number,
  enc3x: number,
): EncumbranceLevel {
  if (enc3x > 0 && total > enc3x) return "overloaded";
  if (rating > 0 && total > rating) return "heavy";
  return "normal";
}

export function parseSpeedToFeet(
  rawSpeed: string | number | undefined | null,
  fallback = 30,
): number {
  if (
    typeof rawSpeed === "number" &&
    Number.isFinite(rawSpeed) &&
    rawSpeed >= 0
  ) {
    return rawSpeed;
  }

  if (typeof rawSpeed !== "string") return fallback;
  const trimmed = rawSpeed.trim().toLowerCase();
  if (!trimmed) return fallback;

  // Prioriza valor em pés / ft se presente (ex.: "30ft (9m)", "20 pés")
  const ftMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(?:ft|pes|pés|')/);
  if (ftMatch) {
    const parsed = Number(ftMatch[1].replace(",", "."));
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }

  // Se estiver apenas em metros (ex.: "9m"), converte usando 5ft = 1.5m (1ft = 0.3m)
  const mMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*m(?:etros?)?\b/);
  if (mMatch) {
    const meters = Number(mMatch[1].replace(",", "."));
    if (Number.isFinite(meters) && meters >= 0) {
      return Math.round(meters / 0.3);
    }
  }

  // Fallback para número simples (assume ft)
  const numMatch = trimmed.match(/(\d+(?:[.,]\d+)?)/);
  if (numMatch) {
    const parsed = Number(numMatch[1].replace(",", "."));
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }

  return fallback;
}

export function feetToMeters(ft: number): number {
  if (!Number.isFinite(ft) || ft <= 0) return 0;
  return Number((ft * 0.3).toFixed(1));
}

export function formatMeters(meters: number): string {
  if (!Number.isFinite(meters)) return "0m";
  const formatted = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(meters);
  return `${formatted}m`;
}

export function formatFeet(ft: number): string {
  if (!Number.isFinite(ft)) return "0ft";
  const formatted = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(ft);
  return `${formatted}ft`;
}

export function formatSignedBonus(value: number): string {
  if (!Number.isFinite(value)) return "+0";
  return value >= 0 ? `+${value}` : String(value);
}

export function calculateDynamicAc(
  character: Pick<CharacterState, "attr" | "ac">,
  items: IItem[],
  encumbranceLevel: EncumbranceLevel,
): DynamicAcResult {
  const base =
    character.ac.base !== undefined &&
    character.ac.base !== null &&
    Number.isFinite(Number(character.ac.base))
      ? Number(character.ac.base)
      : 10;

  const dexValue = Number(character.attr.dex.value || 10);
  const rawDexMod = Number.parseInt(setAttributeMod(dexValue), 10) || 0;
  const useDexMod = character.ac.useDexMod !== false;
  const dexDeniedByOverload =
    useDexMod && encumbranceLevel === "overloaded" && rawDexMod > 0;
  const appliedDexMod = !useDexMod ? 0 : dexDeniedByOverload ? 0 : rawDexMod;

  const equippedArmorItems = (items || [])
    .filter(
      (item) =>
        Boolean(item.equipped) &&
        item.customArmorClass !== undefined &&
        item.customArmorClass !== null &&
        Number.isFinite(Number(item.customArmorClass)) &&
        Number(item.customArmorClass) !== 0,
    )
    .map((item) => ({
      id: item.id,
      name: item.name || "Equipamento",
      ac: Number(item.customArmorClass),
    }));

  const equippedArmorBonus = equippedArmorItems.reduce(
    (sum, entry) => sum + entry.ac,
    0,
  );

  const manualBonus =
    character.ac.bonus !== undefined &&
    character.ac.bonus !== null &&
    Number.isFinite(Number(character.ac.bonus))
      ? Number(character.ac.bonus)
      : 0;

  const head = Number.isFinite(Number(character.ac.head))
    ? Number(character.ac.head)
    : 0;

  const total = base + appliedDexMod + equippedArmorBonus + manualBonus;

  return {
    base,
    rawDexMod,
    appliedDexMod,
    useDexMod,
    dexDeniedByOverload,
    equippedArmorBonus,
    equippedArmorItems,
    manualBonus,
    head,
    total,
  };
}

export function calculateDynamicBa(
  character: Pick<CharacterState, "info" | "stats">,
  charClasses: LegacyCharClass[],
): DynamicBaResult {
  const rawLevel = Number(character.info.level || 1);
  const level =
    Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.floor(rawLevel) : 1;
  const className = (character.info.charClass || "").trim();

  let baseFromClassOrLevel = level;
  let source: "class" | "level" = "level";

  if (className && charClasses.length > 0) {
    const normalizedTarget = normalizeLookup(className);
    const matchedClass = charClasses.find(
      (c) =>
        normalizeLookup(c.name) === normalizedTarget ||
        normalizeLookup(c.slug) === normalizedTarget,
    );

    if (matchedClass && matchedClass.levels.length > 0) {
      const exactLevel = matchedClass.levels.find((l) => l.level === level);
      const fallbackLevel =
        exactLevel ??
        [...matchedClass.levels]
          .filter((l) => l.level <= level)
          .sort((a, b) => b.level - a.level)[0] ??
        matchedClass.levels[0];

      if (fallbackLevel) {
        const parsedBonus = Number.parseInt(
          String(fallbackLevel.attackBonus).replace("+", "").trim(),
          10,
        );
        if (!Number.isNaN(parsedBonus)) {
          baseFromClassOrLevel = parsedBonus;
          source = "class";
        }
      }
    }
  }

  const manualBonus =
    character.stats.bthBonus !== undefined &&
    character.stats.bthBonus !== null &&
    Number.isFinite(Number(character.stats.bthBonus))
      ? Number(character.stats.bthBonus)
      : 0;

  const hasOverride =
    character.stats.bthOverride !== undefined &&
    character.stats.bthOverride !== null &&
    Number.isFinite(Number(character.stats.bthOverride));
  const override = hasOverride ? Number(character.stats.bthOverride) : null;

  const total =
    override !== null ? override : baseFromClassOrLevel + manualBonus;

  return {
    level,
    className,
    baseFromClassOrLevel,
    source,
    manualBonus,
    override,
    total,
  };
}

export function calculateDynamicSpeed(
  character: Pick<CharacterState, "stats">,
  encumbranceLevel: EncumbranceLevel,
): DynamicSpeedResult {
  const baseFt =
    character.stats.speedBaseFt !== undefined &&
    character.stats.speedBaseFt !== null &&
    Number.isFinite(Number(character.stats.speedBaseFt))
      ? Math.max(0, Number(character.stats.speedBaseFt))
      : parseSpeedToFeet(character.stats.speed, 30);

  const bonusFt =
    character.stats.speedBonusFt !== undefined &&
    character.stats.speedBonusFt !== null &&
    Number.isFinite(Number(character.stats.speedBonusFt))
      ? Number(character.stats.speedBonusFt)
      : 0;

  const unencumberedFt = Math.max(0, baseFt + bonusFt);

  let finalFt = unencumberedFt;
  if (encumbranceLevel === "overloaded") {
    finalFt = unencumberedFt > 0 ? Math.min(unencumberedFt, 5) : 0;
  } else if (encumbranceLevel === "heavy") {
    finalFt = unencumberedFt > 0 ? Math.max(5, unencumberedFt - 10) : 0;
  }

  const penaltyFt = finalFt - unencumberedFt;
  const finalMeters = feetToMeters(finalFt);
  const ftText = formatFeet(finalFt);
  const mText = formatMeters(finalMeters);

  return {
    baseFt,
    bonusFt,
    unencumberedFt,
    penaltyFt,
    finalFt,
    finalMeters,
    ftText,
    mText,
    combined: `${ftText} (${mText})`,
    encumbranceLevel,
  };
}
