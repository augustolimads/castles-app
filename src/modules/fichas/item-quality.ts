import type { CSSProperties } from "react";
import type { ItemClassification } from "./types";

export type ItemQualitySelectValue = "comum" | ItemClassification;

export interface ItemQualityDefinition {
  value: ItemClassification;
  label: string;
  shortLabel: string;
  ruleHint: string;
  /** Wrapper externo que cria a borda colorida/gradiente + aura */
  thumbFrameClass: string;
  /** Estilos inline garantidos (gradiente + box-shadow de aura) para a thumbnail */
  thumbFrameStyle: CSSProperties;
  /** Borda sólida/destacada para slots quadrados (ex.: inventário mobile) */
  slotBorderClass: string;
  /** Classe extra para cards/linhas de item, equipamento e arma */
  cardClass: string;
  /** Estilos inline garantidos (borderColor + aura box-shadow) para cards/linhas */
  cardStyle: CSSProperties;
  /** Badge curta exibida ao lado do nome do item */
  badgeClass: string;
  /** Estilos inline garantidos (gradiente, borda, texto e aura) para a badge */
  badgeStyle: CSSProperties;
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
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #c084fc 0%, #a855f7 50%, #c026d3 100%)",
        boxShadow: "0 0 8px rgba(168, 85, 247, 0.75)",
      },
      slotBorderClass: "border-purple-500",
      cardClass: "bg-purple-500/8 hover:bg-purple-500/14",
      cardStyle: {
        borderColor: "rgba(168, 85, 247, 0.85)",
        boxShadow:
          "0 0 10px rgba(168, 85, 247, 0.4), inset 0 0 8px rgba(168, 85, 247, 0.12)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background: "linear-gradient(135deg, #9333ea 0%, #c026d3 100%)",
        borderColor: "#e879f9",
        color: "#ffffff",
        boxShadow: "0 0 6px rgba(168, 85, 247, 0.55)",
      },
      swatchClass: "bg-purple-500",
    },
    expert: {
      value: "expert",
      label: "Obra-prima",
      shortLabel: "Obra-prima",
      ruleHint:
        "Regra C&C: +1 no ataque OU +1 no dano (+1 CA em armadura/escudo). Custo típico: 10×.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #fcd34d 0%, #a8a29e 50%, #d97706 100%)",
        boxShadow: "0 0 8px rgba(202, 168, 94, 0.72)",
      },
      slotBorderClass: "border-amber-400/80",
      cardClass: "bg-amber-500/8 hover:bg-amber-500/14",
      cardStyle: {
        borderColor: "rgba(202, 168, 94, 0.85)",
        boxShadow:
          "0 0 9px rgba(202, 168, 94, 0.38), inset 0 0 7px rgba(202, 168, 94, 0.12)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #b45309 0%, #78716c 55%, #b45309 100%)",
        borderColor: "#fbbf24",
        color: "#fffbeb",
        boxShadow: "0 0 6px rgba(202, 168, 94, 0.5)",
      },
      swatchClass:
        "bg-gradient-to-br from-amber-300 via-stone-400 to-amber-500",
    },
    "greater expert": {
      value: "greater expert",
      label: "Obra-prima superior",
      shortLabel: "Superior",
      ruleHint:
        "Regra C&C: +1 no ataque E +1 no dano (+1 CA e absorve 1 de dano em armadura). Custo típico: 25×.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #fef08a 0%, #fbbf24 50%, #ca8a04 100%)",
        boxShadow: "0 0 9px rgba(245, 158, 11, 0.85)",
      },
      slotBorderClass: "border-amber-400",
      cardClass: "bg-amber-400/10 hover:bg-amber-400/16",
      cardStyle: {
        borderColor: "rgba(245, 158, 11, 0.9)",
        boxShadow:
          "0 0 11px rgba(245, 158, 11, 0.45), inset 0 0 9px rgba(245, 158, 11, 0.14)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #d97706 100%)",
        borderColor: "#fef08a",
        color: "#451a03",
        boxShadow: "0 0 7px rgba(245, 158, 11, 0.6)",
      },
      swatchClass:
        "bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600",
    },
    prateada: {
      value: "prateada",
      label: "Prateada",
      shortLabel: "Prata",
      ruleHint:
        "Regra C&C: acerta criaturas imunes a armas comuns; dano dobrado contra licantropos e poltergeists.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #f4f4f5 0%, #d4d4d8 50%, #94a3b8 100%)",
        boxShadow: "0 0 8px rgba(212, 212, 216, 0.85)",
      },
      slotBorderClass: "border-zinc-300",
      cardClass: "bg-slate-300/10 hover:bg-slate-300/18",
      cardStyle: {
        borderColor: "rgba(203, 213, 225, 0.9)",
        boxShadow:
          "0 0 10px rgba(203, 213, 225, 0.45), inset 0 0 8px rgba(226, 232, 240, 0.14)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #f4f4f5 0%, #cbd5e1 55%, #94a3b8 100%)",
        borderColor: "#e2e8f0",
        color: "#0f172a",
        boxShadow: "0 0 6px rgba(203, 213, 225, 0.6)",
      },
      swatchClass: "bg-zinc-300 border border-zinc-400/60",
    },
    "ferro-frio": {
      value: "ferro-frio",
      label: "Ferro frio",
      shortLabel: "Ferro frio",
      ruleHint:
        "Regra C&C: ferro ou cobre batido a frio; permitido a druidas e eficaz contra certas criaturas extraplanares.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #71717a 0%, #3f3f46 50%, #27272a 100%)",
        boxShadow: "0 0 8px rgba(82, 82, 91, 0.85)",
      },
      slotBorderClass: "border-zinc-600",
      cardClass: "bg-zinc-600/12 hover:bg-zinc-600/20",
      cardStyle: {
        borderColor: "rgba(113, 113, 122, 0.9)",
        boxShadow:
          "0 0 9px rgba(82, 82, 91, 0.5), inset 0 0 8px rgba(82, 82, 91, 0.16)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #52525b 0%, #3f3f46 55%, #18181b 100%)",
        borderColor: "#a1a1aa",
        color: "#f4f4f5",
        boxShadow: "0 0 6px rgba(82, 82, 91, 0.6)",
      },
      swatchClass: "bg-zinc-700",
    },
    adamantina: {
      value: "adamantina",
      label: "Adamantina",
      shortLabel: "Adam.",
      ruleHint:
        "Regra C&C: bônus natural (não mágico) de +4 no ataque/dano ou +4 na CA e resistência contra quebra.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #fef9c3 0%, #fef08a 50%, #fde68a 100%)",
        boxShadow: "0 0 9px rgba(253, 224, 71, 0.85)",
      },
      slotBorderClass: "border-yellow-200",
      cardClass: "bg-yellow-200/12 hover:bg-yellow-200/20",
      cardStyle: {
        borderColor: "rgba(250, 204, 21, 0.85)",
        boxShadow:
          "0 0 11px rgba(253, 224, 71, 0.45), inset 0 0 8px rgba(254, 240, 138, 0.15)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #fef9c3 0%, #fde047 60%, #facc15 100%)",
        borderColor: "#fef08a",
        color: "#422006",
        boxShadow: "0 0 7px rgba(253, 224, 71, 0.65)",
      },
      swatchClass: "bg-yellow-200 border border-yellow-400/60",
    },
    mitral: {
      value: "mitral",
      label: "Mitral",
      shortLabel: "Mitral",
      ruleHint:
        "Regra C&C: metal raríssimo e leve; bônus natural (não mágico) de +5 no ataque/dano ou +5 na CA.",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #2dd4bf 0%, #0891b2 50%, #115e59 100%)",
        boxShadow: "0 0 9px rgba(20, 184, 166, 0.82)",
      },
      slotBorderClass: "border-teal-500",
      cardClass: "bg-teal-500/8 hover:bg-teal-500/14",
      cardStyle: {
        borderColor: "rgba(20, 184, 166, 0.88)",
        boxShadow:
          "0 0 11px rgba(20, 184, 166, 0.42), inset 0 0 8px rgba(20, 184, 166, 0.14)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #14b8a6 0%, #0891b2 55%, #0f766e 100%)",
        borderColor: "#5eead4",
        color: "#ffffff",
        boxShadow: "0 0 7px rgba(20, 184, 166, 0.55)",
      },
      swatchClass: "bg-teal-600",
    },
    plumadeira: {
      value: "plumadeira",
      label: "Plumadeira",
      shortLabel: "Plumad.",
      ruleHint:
        "Regra C&C: madeira mágica tão dura quanto carvalho com metade do peso (+25% no custo; itens de madeira).",
      thumbFrameClass: "p-[2px]",
      thumbFrameStyle: {
        background:
          "linear-gradient(135deg, #d9a87c 0%, #b98252 50%, #966134 100%)",
        boxShadow: "0 0 8px rgba(185, 130, 82, 0.8)",
      },
      slotBorderClass: "border-[#b98252]",
      cardClass: "bg-[#b98252]/10 hover:bg-[#b98252]/16",
      cardStyle: {
        borderColor: "rgba(185, 130, 82, 0.88)",
        boxShadow:
          "0 0 10px rgba(185, 130, 82, 0.42), inset 0 0 8px rgba(185, 130, 82, 0.14)",
      },
      badgeClass: "font-semibold",
      badgeStyle: {
        background:
          "linear-gradient(135deg, #b98252 0%, #966134 60%, #784820 100%)",
        borderColor: "#e3b88f",
        color: "#fff7ed",
        boxShadow: "0 0 6px rgba(185, 130, 82, 0.55)",
      },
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

export function getItemQualityCardVisuals(classification?: string | null): {
  className?: string;
  style?: CSSProperties;
  hasQuality: boolean;
} {
  const quality = getItemQualityMeta(classification);
  if (!quality) {
    return { hasQuality: false };
  }
  return {
    className: quality.cardClass,
    style: quality.cardStyle,
    hasQuality: true,
  };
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
