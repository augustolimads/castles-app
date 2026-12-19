import type { ItemClassification } from "./types";

export type ItemQualitySelectValue = "comum" | ItemClassification;

export interface ItemQualityDefinition {
  value: ItemClassification;
  label: string;
  shortLabel: string;
  ruleHint: string;
  /** Wrapper externo que cria a borda colorida/gradiente + aura com drop-shadow */
  thumbFrameClass: string;
  /** Borda sólida/destacada para slots quadrados (ex.: inventário mobile) */
  slotBorderClass: string;
  /** Badge curta exibida ao lado do nome do item */
  badgeClass: string;
  /** Bolinha de amostra usada no Select */
  swatchClass: string;
}

export const ITEM_QUALITY_ORDER: readonly ItemClassification[] = [
  "magica",
  "expert",
  "greater expert",
  "prateada",
  "ferro-frio",
  "adamantina",
  "mitral",
  "plumadeira",
] as const;

export const ITEM_QUALITIES: Record<ItemClassification, ItemQualityDefinition> =
  {
    magica: {
      value: "magica",
      label: "Mágica",
      shortLabel: "Mágica",
      ruleHint:
        "Item encantado (+1 a +5 e/ou propriedades mágicas). Ajuste os bônus nos campos abaixo.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-purple-400 via-purple-500 to-fuchsia-600 drop-shadow-[0_0_5px_rgba(168,85,247,0.75)]",
      slotBorderClass:
        "border-purple-500 drop-shadow-[0_0_5px_rgba(168,85,247,0.65)]",
      badgeClass:
        "border-purple-500/50 bg-purple-500/15 text-purple-700 dark:bg-purple-500/20 dark:text-purple-200",
      swatchClass: "bg-purple-500",
    },
    expert: {
      value: "expert",
      label: "Obra-prima",
      shortLabel: "Obra-prima",
      ruleHint:
        "Regra C&C: +1 no ataque OU +1 no dano (+1 CA em armadura/escudo). Custo típico: 10×.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-amber-300 via-stone-400 to-amber-500 drop-shadow-[0_0_5px_rgba(202,168,94,0.7)]",
      slotBorderClass:
        "border-amber-400/80 drop-shadow-[0_0_5px_rgba(202,168,94,0.65)]",
      badgeClass:
        "border-amber-500/45 bg-gradient-to-r from-amber-500/20 via-stone-400/25 to-amber-500/20 text-amber-900 dark:text-amber-200",
      swatchClass:
        "bg-gradient-to-br from-amber-300 via-stone-400 to-amber-500",
    },
    "greater expert": {
      value: "greater expert",
      label: "Obra-prima superior",
      shortLabel: "Superior",
      ruleHint:
        "Regra C&C: +1 no ataque E +1 no dano (+1 CA e absorve 1 de dano em armadura). Custo típico: 25×.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600 drop-shadow-[0_0_6px_rgba(245,158,11,0.85)]",
      slotBorderClass:
        "border-amber-400 drop-shadow-[0_0_6px_rgba(245,158,11,0.8)]",
      badgeClass:
        "border-amber-400/65 bg-gradient-to-r from-yellow-400/25 via-amber-400/30 to-yellow-500/25 text-amber-950 dark:text-yellow-200",
      swatchClass:
        "bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600",
    },
    prateada: {
      value: "prateada",
      label: "Prateada",
      shortLabel: "Prata",
      ruleHint:
        "Regra C&C: acerta criaturas imunes a armas comuns; dano dobrado contra licantropos e poltergeists.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-zinc-100 via-zinc-300 to-slate-300 drop-shadow-[0_0_5px_rgba(212,212,216,0.85)]",
      slotBorderClass:
        "border-zinc-300 drop-shadow-[0_0_5px_rgba(212,212,216,0.75)]",
      badgeClass:
        "border-zinc-400/60 bg-zinc-200/70 text-zinc-800 dark:border-zinc-300/45 dark:bg-zinc-300/20 dark:text-zinc-100",
      swatchClass: "bg-zinc-300 border border-zinc-400/60",
    },
    "ferro-frio": {
      value: "ferro-frio",
      label: "Ferro frio",
      shortLabel: "Ferro frio",
      ruleHint:
        "Regra C&C: ferro ou cobre batido a frio; permitido a druidas e eficaz contra certas criaturas extraplanares.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-zinc-500 via-zinc-700 to-zinc-800 drop-shadow-[0_0_5px_rgba(82,82,91,0.85)]",
      slotBorderClass:
        "border-zinc-600 drop-shadow-[0_0_5px_rgba(82,82,91,0.8)]",
      badgeClass:
        "border-zinc-600/60 bg-zinc-700/15 text-zinc-800 dark:border-zinc-500/60 dark:bg-zinc-700/45 dark:text-zinc-200",
      swatchClass: "bg-zinc-700",
    },
    adamantina: {
      value: "adamantina",
      label: "Adamantina",
      shortLabel: "Adam.",
      ruleHint:
        "Regra C&C: bônus natural (não mágico) de +4 no ataque/dano ou +4 na CA e resistência contra quebra.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-yellow-100 via-yellow-200 to-amber-200 drop-shadow-[0_0_6px_rgba(254,240,138,0.9)]",
      slotBorderClass:
        "border-yellow-200 drop-shadow-[0_0_6px_rgba(254,240,138,0.85)]",
      badgeClass:
        "border-yellow-400/60 bg-yellow-200/50 text-yellow-950 dark:border-yellow-200/50 dark:bg-yellow-200/20 dark:text-yellow-100",
      swatchClass: "bg-yellow-200 border border-yellow-400/60",
    },
    mitral: {
      value: "mitral",
      label: "Mitral",
      shortLabel: "Mitral",
      ruleHint:
        "Regra C&C: metal raríssimo e leve; bônus natural (não mágico) de +5 no ataque/dano ou +5 na CA.",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-teal-400 via-cyan-600 to-teal-800 drop-shadow-[0_0_6px_rgba(13,148,136,0.8)]",
      slotBorderClass:
        "border-teal-600 drop-shadow-[0_0_6px_rgba(13,148,136,0.75)]",
      badgeClass:
        "border-teal-600/55 bg-teal-600/15 text-teal-900 dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200",
      swatchClass: "bg-teal-600",
    },
    plumadeira: {
      value: "plumadeira",
      label: "Plumadeira",
      shortLabel: "Plumad.",
      ruleHint:
        "Regra C&C: madeira mágica tão dura quanto carvalho com metade do peso (+25% no custo; itens de madeira).",
      thumbFrameClass:
        "p-[2px] bg-gradient-to-br from-[#d9a87c] via-[#b98252] to-[#966134] drop-shadow-[0_0_5px_rgba(185,130,82,0.8)]",
      slotBorderClass:
        "border-[#b98252] drop-shadow-[0_0_5px_rgba(185,130,82,0.75)]",
      badgeClass:
        "border-[#b98252]/60 bg-[#c99567]/20 text-[#6e421d] dark:border-[#d9a87c]/50 dark:bg-[#c99567]/25 dark:text-[#ebd0b3]",
      swatchClass: "bg-[#b98252]",
    },
  };

export const ITEM_QUALITY_OPTIONS: ItemQualityDefinition[] =
  ITEM_QUALITY_ORDER.map((key) => ITEM_QUALITIES[key]);

export function normalizeItemClassification(
  value?: string | null,
): ItemClassification | undefined {
  if (!value) return undefined;

  const normalized = value
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  switch (normalized) {
    case "magica":
    case "magico":
      return "magica";
    case "expert":
    case "obra-prima":
    case "obra prima":
      return "expert";
    case "greater expert":
    case "obra-prima superior":
    case "obra prima superior":
    case "superior":
      return "greater expert";
    case "prateada":
    case "prateado":
    case "prata":
      return "prateada";
    case "ferro-frio":
    case "ferro frio":
      return "ferro-frio";
    case "adamantina":
    case "adamantino":
      return "adamantina";
    case "mitral":
    case "mithral":
      return "mitral";
    case "plumadeira":
      return "plumadeira";
    default:
      return undefined;
  }
}

export function getItemQualityMeta(
  classification?: string | null,
): ItemQualityDefinition | null {
  const normalized = normalizeItemClassification(classification);
  return normalized ? ITEM_QUALITIES[normalized] : null;
}

export function toQualitySelectValue(
  classification?: string | null,
): ItemQualitySelectValue {
  return normalizeItemClassification(classification) ?? "comum";
}

export function fromQualitySelectValue(
  value: string,
): ItemClassification | undefined {
  if (value === "comum") return undefined;
  return normalizeItemClassification(value);
}
