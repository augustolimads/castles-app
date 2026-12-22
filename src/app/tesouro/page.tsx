"use client";

import {
  Backpack,
  Castle,
  Check,
  ChevronDown,
  Coins,
  Compass,
  Copy,
  Crown,
  Dices,
  Flame,
  FlaskConical,
  Gem,
  Palette,
  Pin,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Users,
  WandSparkles,
} from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { addLootToContainerInStorage } from "@/modules/containers/use-containers";
import {
  ensureGroupContainer,
  type SheetGroup,
  usePinnedSheetGroups,
  useSheetGroups,
} from "@/modules/fichas/use-sheet-groups";
import { useItems } from "@/modules/itens/use-items";
import {
  ANTIQUES_TABLE,
  ARMOR_BONUS_TABLE,
  ARMOR_CATEGORIES_TABLE,
  ARMOR_TABLE,
  ARTIFACTS_TABLE,
  CURSED_ITEMS_TABLE,
  EXTRAORDINARY_REFERENCE_TABLE,
  type ExtraordinaryItemEntry,
  GEMS_TABLE,
  HANDCRAFTED_ITEMS_TABLE,
  JEWELRY_TABLE,
  lookupRange,
  MAGIC_REFERENCE_TABLE,
  MASTERWORK_WEAPONS_TABLE,
  MATERIAL_USED_TABLE,
  MISC_MAGIC_REFERENCE_TABLE,
  MISC_MAGIC_SUBTABLES,
  MISC_WEAPONS_TABLE,
  POTIONS_TABLE,
  RINGS_TABLE,
  RODS_STAVES_WANDS_TABLE,
  SCROLLS_TABLE,
  SHIELD_ENCHANTMENTS_TABLE,
  SHIELDS_TABLE,
  SPECIAL_ARMOR_TABLE,
  SPECIAL_MISC_WEAPONS_TABLE,
  SPECIAL_SWORDS_TABLE,
  SWORDS_TABLE,
  TREASURE_TYPES,
  WEAPON_BONUS_TABLE,
  WEAPON_CATEGORIES_TABLE,
  WORN_CEREMONIAL_TABLE,
} from "./treasure-data";
import { buildLootPayloadFromTreasure } from "./treasure-to-container";

type TreasureMode = "normal" | "lair" | "hoard";

type ItemKind =
  | "weapon"
  | "armor"
  | "jewelry"
  | "ceremonial"
  | "handcrafted"
  | "antique"
  | "potion"
  | "scroll"
  | "ring"
  | "wand"
  | "cursed"
  | "artifact"
  | "misc";

type GemItem = {
  rawRoll: number;
  adjustedRoll: number;
  penalty: number;
  name: string;
  value: number;
};

type DetailedItem = {
  name: string;
  detail: string;
  kind: ItemKind;
  valuePo?: number;
  xpValue?: number | null;
  note?: string;
};

type GoldResult = {
  value: number;
  roll: string;
  lairMultiplier: number;
  appliedMultiplier: number;
  chance: number;
  chanceRoll: number;
};

type GemsResult = {
  numGems: number;
  gems: GemItem[];
  totalValue: number;
  rollSummary: string;
  rollPenalty: number;
};

type SectionResult = {
  numItems: number;
  items: DetailedItem[];
  rollSummary: string;
};

type MagicResult = SectionResult & {
  chance: number;
  maxXP: number | null;
  rerollsForMaxXP: number;
};

type TreasureResult = {
  treasureType: number;
  mode: TreasureMode;
  gold: GoldResult | null;
  gems: GemsResult | null;
  extraordinaryItems: SectionResult | null;
  magicItems: MagicResult | null;
};

const TREASURE_TYPE_NUMBERS = Array.from({ length: 18 }, (_, i) => i + 1);

const MODE_OPTIONS: {
  id: TreasureMode;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "normal",
    label: "Normal",
    shortLabel: "Fora do covil",
    description:
      "Criatura fora do covil: ouro rola apenas os dados base (sem multiplicador de covil).",
  },
  {
    id: "lair",
    label: "Covil",
    shortLabel: "Em seu covil",
    description:
      "Criatura no covil: aplica o multiplicador de ouro da Tabela 1.0 (×10 a ×400).",
  },
  {
    id: "hoard",
    label: "Covil — Coleção",
    shortLabel: "Acumuladora",
    description:
      "Criatura acumuladora no covil (ex.: dragões): ouro do covil ×100 e o dobro de jogadas e quantidades nas demais tabelas.",
  },
];

function rollDie(sides: number) {
  return Math.floor(Math.random() * sides) + 1;
}

function rollDice(count: number, sides: number) {
  const rolls = Array.from({ length: count }, () => rollDie(sides));
  const total = rolls.reduce((sum, current) => sum + current, 0);
  return { total, output: `${count}d${sides} (${rolls.join("+")})` };
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function formatPo(value: number | string): string {
  if (typeof value === "number") {
    return `${value.toLocaleString("pt-BR")} PO`;
  }
  return value;
}

function formatXp(xp: number | string): string {
  if (typeof xp === "number") {
    return `${xp.toLocaleString("pt-BR")} XP`;
  }
  return xp;
}

function generateGold(
  treasureType: number,
  mode: TreasureMode,
): GoldResult | null {
  const config = TREASURE_TYPES[treasureType]?.gold;
  if (!config) return null;

  const chanceRoll = rollDie(100);
  if (chanceRoll > config.chance) return null;

  const diceRoll = rollDice(config.dice, config.sides);
  const appliedMultiplier =
    mode === "normal"
      ? 1
      : mode === "lair"
        ? config.lairMultiplier
        : config.lairMultiplier * 100;

  return {
    value: diceRoll.total * appliedMultiplier,
    roll: diceRoll.output,
    lairMultiplier: config.lairMultiplier,
    appliedMultiplier,
    chance: config.chance,
    chanceRoll,
  };
}

function generateGems(
  treasureType: number,
  mode: TreasureMode,
): GemsResult | null {
  const config = TREASURE_TYPES[treasureType]?.gems;
  if (!config) return null;

  const rollAttempts = mode === "hoard" ? 2 : 1;
  const qtyMultiplier = mode === "hoard" ? 2 : 1;
  const gems: GemItem[] = [];
  const rollNotes: string[] = [];
  let totalValue = 0;

  for (let attempt = 0; attempt < rollAttempts; attempt++) {
    const chanceRoll = rollDie(100);
    if (chanceRoll > config.chance) continue;

    const diceRoll = rollDice(1, config.diceSides);
    const baseCount = diceRoll.total + config.bonus;
    const count = baseCount * qtyMultiplier;

    const baseExpr =
      config.bonus > 0
        ? `${diceRoll.output} + ${config.bonus}`
        : diceRoll.output;
    rollNotes.push(qtyMultiplier > 1 ? `(${baseExpr}) × 2` : baseExpr);

    for (let i = 0; i < count; i++) {
      const rawRoll = rollDie(100);
      const adjustedRoll = Math.max(1, rawRoll - config.rollPenalty);
      const tier = lookupRange(GEMS_TABLE, adjustedRoll);
      const name = pickRandom(tier.gems);

      gems.push({
        rawRoll,
        adjustedRoll,
        penalty: config.rollPenalty,
        name,
        value: tier.value,
      });
      totalValue += tier.value;
    }
  }

  if (gems.length === 0) return null;

  return {
    numGems: gems.length,
    gems,
    totalValue,
    rollSummary: rollNotes.join(" + "),
    rollPenalty: config.rollPenalty,
  };
}

function resolveExtraordinaryEntry(
  entry: ExtraordinaryItemEntry,
  itemRoll: number,
  tableLabel: string,
  kind: ItemKind,
): DetailedItem {
  const isButtons = kind === "jewelry" && entry.name === "Botões";
  const buttonCount = isButtons ? rollDie(3) + 1 : null;
  const baseName = buttonCount ? `${buttonCount} ${entry.name}` : entry.name;

  const spec = entry.valueSpec;

  if (spec.kind === "fixed") {
    const unit = spec.currency === "pp" ? "PP" : "PO";
    return {
      name: baseName,
      detail: `${tableLabel} · d100: ${itemRoll} · ${spec.value.toLocaleString("pt-BR")} ${unit}`,
      kind,
      valuePo: spec.currency === "pp" ? undefined : spec.value,
      note: entry.note,
    };
  }

  if (spec.kind === "variable") {
    return {
      name: baseName,
      detail: `${tableLabel} · d100: ${itemRoll} · Valor variável`,
      kind,
      note: spec.note ?? entry.note,
    };
  }

  if (spec.kind === "dice") {
    const diceRoll = rollDice(spec.dice, spec.sides);
    const mult = spec.multiplier ?? 1;
    const total = diceRoll.total * mult;
    const formula = mult > 1 ? `${diceRoll.output} × ${mult}` : diceRoll.output;
    const extraPieces =
      entry.name === "Louça Fina" ? ` (${rollDie(12)} peças)` : "";

    return {
      name: `${baseName}${extraPieces}`,
      detail: `${tableLabel} · d100: ${itemRoll} · ${total.toLocaleString("pt-BR")} PO [${formula}]`,
      kind,
      valuePo: total,
      note: spec.note ?? entry.note,
    };
  }

  // spec.kind === "material" -> Tabela 3.6: Material Utilizado
  const matRoll = rollDie(100);
  const mat = lookupRange(MATERIAL_USED_TABLE, matRoll);
  return {
    name: `${baseName} (${mat.material})`,
    detail: `${tableLabel} · d100: ${itemRoll} · Tab. 3.6 d100: ${matRoll} · ${mat.value.toLocaleString("pt-BR")} PO`,
    kind,
    valuePo: mat.value,
    note: entry.note,
  };
}

function generateExtraordinaryItems(
  treasureType: number,
  mode: TreasureMode,
): SectionResult | null {
  const config = TREASURE_TYPES[treasureType]?.extraordinary;
  if (!config) return null;

  const rollAttempts = mode === "hoard" ? 2 : 1;
  const qtyMultiplier = mode === "hoard" ? 2 : 1;
  const details: DetailedItem[] = [];
  const rollNotes: string[] = [];

  for (let attempt = 0; attempt < rollAttempts; attempt++) {
    const chanceRoll = rollDie(100);
    if (chanceRoll > config.chance) continue;

    const diceRoll = rollDice(1, config.diceSides);
    const baseCount = diceRoll.total + config.bonus;
    const count = baseCount * qtyMultiplier;

    const baseExpr =
      config.bonus > 0
        ? `${diceRoll.output} + ${config.bonus}`
        : diceRoll.output;
    rollNotes.push(qtyMultiplier > 1 ? `(${baseExpr}) × 2` : baseExpr);

    for (let i = 0; i < count; i++) {
      const tableRoll = rollDie(20);
      const ref = lookupRange(EXTRAORDINARY_REFERENCE_TABLE, tableRoll);
      const itemRoll = rollDie(100);

      if (ref.subtable === "3.1") {
        const entry = lookupRange(MASTERWORK_WEAPONS_TABLE, itemRoll);
        details.push(
          resolveExtraordinaryEntry(entry, itemRoll, "Tab. 3.1", "weapon"),
        );
      } else if (ref.subtable === "3.2") {
        const entry = lookupRange(JEWELRY_TABLE, itemRoll);
        details.push(
          resolveExtraordinaryEntry(entry, itemRoll, "Tab. 3.2", "jewelry"),
        );
      } else if (ref.subtable === "3.3") {
        const entry = lookupRange(WORN_CEREMONIAL_TABLE, itemRoll);
        details.push(
          resolveExtraordinaryEntry(entry, itemRoll, "Tab. 3.3", "ceremonial"),
        );
      } else if (ref.subtable === "3.4") {
        const entry = lookupRange(HANDCRAFTED_ITEMS_TABLE, itemRoll);
        details.push(
          resolveExtraordinaryEntry(entry, itemRoll, "Tab. 3.4", "handcrafted"),
        );
      } else {
        const entry = lookupRange(ANTIQUES_TABLE, itemRoll);
        details.push(
          resolveExtraordinaryEntry(entry, itemRoll, "Tab. 3.5", "antique"),
        );
      }
    }
  }

  if (details.length === 0) return null;

  return {
    numItems: details.length,
    items: details,
    rollSummary: rollNotes.join(" + "),
  };
}

interface RolledMagicCandidate {
  item: DetailedItem;
  effectiveMinXP: number | null; // null = artefato (acima de qualquer limite)
}

function rollSingleMagicCandidate(): RolledMagicCandidate {
  const tableRoll = rollDie(100);
  const ref = lookupRange(MAGIC_REFERENCE_TABLE, tableRoll);

  if (ref.subtable === "4.1") {
    const roll = rollDie(100);
    const entry = lookupRange(POTIONS_TABLE, roll);
    const xpNum = typeof entry.xp === "number" ? entry.xp : 0;
    return {
      item: {
        name: entry.name,
        detail: `Tab. 4.1 · d100: ${roll} · ${formatPo(entry.value)} · ${formatXp(entry.xp)}`,
        kind: "potion",
        valuePo: typeof entry.value === "number" ? entry.value : undefined,
        xpValue: xpNum,
      },
      effectiveMinXP: xpNum,
    };
  }

  if (ref.subtable === "4.2") {
    const roll = rollDie(100);
    const entry = lookupRange(SCROLLS_TABLE, roll);
    const xpNum = typeof entry.xp === "number" ? entry.xp : 0;
    return {
      item: {
        name: entry.name,
        detail: `Tab. 4.2 · d100: ${roll} · ${formatPo(entry.value)} · ${formatXp(entry.xp)}`,
        kind: "scroll",
        valuePo: typeof entry.value === "number" ? entry.value : undefined,
        xpValue: xpNum,
      },
      effectiveMinXP: xpNum,
    };
  }

  if (ref.subtable === "4.3") {
    const catRoll = rollDie(100);
    const cat = lookupRange(WEAPON_CATEGORIES_TABLE, catRoll);

    if (cat.subtable === "4.3A") {
      const swordRoll = rollDie(100);
      const sword = lookupRange(SWORDS_TABLE, swordRoll);
      const bonusRoll = rollDie(100);
      const bonus = lookupRange(WEAPON_BONUS_TABLE, bonusRoll);
      return {
        item: {
          name: `${sword.name} ${bonus.bonus}`,
          detail: `Tab. 4.3A d100: ${swordRoll} · Bônus 4.3B d100: ${bonusRoll} · ${formatPo(bonus.value)} · ${formatXp(bonus.xp)}`,
          kind: "weapon",
          valuePo: bonus.value,
          xpValue: bonus.xp,
        },
        effectiveMinXP: bonus.xp,
      };
    }

    if (cat.subtable === "4.3C") {
      const specialRoll = rollDie(100);
      const special = lookupRange(SPECIAL_SWORDS_TABLE, specialRoll);
      const swordRoll = rollDie(100);
      const sword = lookupRange(SWORDS_TABLE, swordRoll);
      const xpNum = typeof special.xp === "number" ? special.xp : 0;
      return {
        item: {
          name: `${special.name} (${sword.name})`,
          detail: `Tab. 4.3C d100: ${specialRoll} · Tipo 4.3A d100: ${swordRoll} · ${formatPo(special.value)} · ${formatXp(special.xp)}`,
          kind: "weapon",
          valuePo:
            typeof special.value === "number" ? special.value : undefined,
          xpValue: xpNum,
        },
        effectiveMinXP: xpNum,
      };
    }

    if (cat.subtable === "4.3D") {
      const weaponRoll = rollDie(100);
      const weapon = lookupRange(MISC_WEAPONS_TABLE, weaponRoll);
      const bonusRoll = rollDie(100);
      const bonus = lookupRange(WEAPON_BONUS_TABLE, bonusRoll);
      return {
        item: {
          name: `${weapon.name} ${bonus.bonus}`,
          detail: `Tab. 4.3D d100: ${weaponRoll} · Bônus 4.3B d100: ${bonusRoll} · ${formatPo(bonus.value)} · ${formatXp(bonus.xp)}`,
          kind: "weapon",
          valuePo: bonus.value,
          xpValue: bonus.xp,
        },
        effectiveMinXP: bonus.xp,
      };
    }

    // 4.3E: Armas Diversas Especiais
    const specialRoll = rollDie(100);
    const special = lookupRange(SPECIAL_MISC_WEAPONS_TABLE, specialRoll);
    const bonusRoll = rollDie(100);
    const bonus = lookupRange(WEAPON_BONUS_TABLE, bonusRoll);
    const xpNum = typeof special.xp === "number" ? special.xp : 0;
    return {
      item: {
        name: `${special.name} (${bonus.bonus} se aplicável)`,
        detail: `Tab. 4.3E d100: ${specialRoll} · Bônus 4.3B d100: ${bonusRoll} · ${formatPo(special.value)} · ${formatXp(special.xp)}`,
        kind: "weapon",
        valuePo: typeof special.value === "number" ? special.value : undefined,
        xpValue: xpNum,
      },
      effectiveMinXP: xpNum,
    };
  }

  if (ref.subtable === "4.4") {
    const catRoll = rollDie(100);
    const cat = lookupRange(ARMOR_CATEGORIES_TABLE, catRoll);

    if (cat.subtable === "4.4A") {
      const shieldRoll = rollDie(100);
      const shield = lookupRange(SHIELDS_TABLE, shieldRoll);
      const bonusRoll = rollDie(100);
      const bonus = lookupRange(ARMOR_BONUS_TABLE, bonusRoll);

      if (shield.isSpecialEnchantment) {
        const enchRoll = rollDie(100);
        const ench = lookupRange(SHIELD_ENCHANTMENTS_TABLE, enchRoll);
        let baseRoll = rollDie(99);
        let baseShield = lookupRange(SHIELDS_TABLE, baseRoll);
        while (ench.disallowPavis && baseShield.name === "Pavis") {
          baseRoll = rollDie(99);
          baseShield = lookupRange(SHIELDS_TABLE, baseRoll);
        }
        return {
          item: {
            name: `${ench.name} (${baseShield.name}) ${bonus.bonus}`,
            detail: `Tab. 4.4A: 100 · Tab. 4.4B d100: ${enchRoll} · Base d99: ${baseRoll} · Bônus 4.4E d100: ${bonusRoll} · ${formatPo(bonus.value)} · ${formatXp(bonus.xp)}`,
            kind: "armor",
            valuePo: bonus.value,
            xpValue: bonus.xp,
          },
          effectiveMinXP: bonus.xp,
        };
      }

      return {
        item: {
          name: `${shield.name} ${bonus.bonus}`,
          detail: `Tab. 4.4A d100: ${shieldRoll} · Bônus 4.4E d100: ${bonusRoll} · ${formatPo(bonus.value)} · ${formatXp(bonus.xp)}`,
          kind: "armor",
          valuePo: bonus.value,
          xpValue: bonus.xp,
        },
        effectiveMinXP: bonus.xp,
      };
    }

    // 4.4C: Armadura
    const armorRoll = rollDie(100);
    const armor = lookupRange(ARMOR_TABLE, armorRoll);

    if (armor.isSpecialArmor) {
      const specialRoll = rollDie(100);
      const special = lookupRange(SPECIAL_ARMOR_TABLE, specialRoll);
      let baseName = special.name;
      let baseNote = "";
      if (special.rollBaseArmor) {
        const baseRoll = rollDie(99);
        const baseArmor = lookupRange(ARMOR_TABLE, baseRoll);
        baseName = `${baseArmor.name} de ${special.name}`;
        baseNote = ` · Base 4.4C d99: ${baseRoll}`;
      }
      const minXP =
        typeof special.xp === "number" ? special.xp : (special.minXP ?? 1000);
      return {
        item: {
          name: baseName,
          detail: `Tab. 4.4C: 100 · Tab. 4.4D d100: ${specialRoll}${baseNote} · ${formatPo(special.value)} · ${formatXp(special.xp)}`,
          kind: "armor",
          valuePo:
            typeof special.value === "number" ? special.value : undefined,
          xpValue: typeof special.xp === "number" ? special.xp : null,
        },
        effectiveMinXP: minXP,
      };
    }

    const bonusRoll = rollDie(100);
    const bonus = lookupRange(ARMOR_BONUS_TABLE, bonusRoll);
    return {
      item: {
        name: `${armor.name} ${bonus.bonus}`,
        detail: `Tab. 4.4C d100: ${armorRoll} · Bônus 4.4E d100: ${bonusRoll} · ${formatPo(bonus.value)} · ${formatXp(bonus.xp)}`,
        kind: "armor",
        valuePo: bonus.value,
        xpValue: bonus.xp,
      },
      effectiveMinXP: bonus.xp,
    };
  }

  if (ref.subtable === "4.5") {
    const subRefRoll = rollDie(100);
    const subRef = lookupRange(MISC_MAGIC_REFERENCE_TABLE, subRefRoll);
    const itemRoll = rollDie(100);
    const entry = lookupRange(MISC_MAGIC_SUBTABLES[subRef.subtable], itemRoll);
    const minXP =
      typeof entry.xp === "number" ? entry.xp : (entry.minXP ?? 1000);
    return {
      item: {
        name: entry.name,
        detail: `Tab. ${subRef.subtable} · d100: ${itemRoll} · ${formatPo(entry.value)} · ${formatXp(entry.xp)}`,
        kind: "misc",
        valuePo: typeof entry.value === "number" ? entry.value : undefined,
        xpValue: typeof entry.xp === "number" ? entry.xp : null,
        note: entry.note,
      },
      effectiveMinXP: minXP,
    };
  }

  if (ref.subtable === "4.6") {
    const roll = rollDie(100);
    const entry = lookupRange(RINGS_TABLE, roll);
    const minXP =
      typeof entry.xp === "number" ? entry.xp : (entry.minXP ?? 1000);
    return {
      item: {
        name: entry.name,
        detail: `Tab. 4.6 · d100: ${roll} · ${formatPo(entry.value)} · ${formatXp(entry.xp)}`,
        kind: "ring",
        valuePo: typeof entry.value === "number" ? entry.value : undefined,
        xpValue: typeof entry.xp === "number" ? entry.xp : null,
        note: entry.note,
      },
      effectiveMinXP: minXP,
    };
  }

  if (ref.subtable === "4.7") {
    const roll = rollDie(100);
    const entry = lookupRange(RODS_STAVES_WANDS_TABLE, roll);
    const xpNum = typeof entry.xp === "number" ? entry.xp : 0;
    return {
      item: {
        name: entry.name,
        detail: `Tab. 4.7 · d100: ${roll} · ${formatPo(entry.value)} · ${formatXp(entry.xp)}`,
        kind: "wand",
        valuePo: typeof entry.value === "number" ? entry.value : undefined,
        xpValue: xpNum,
      },
      effectiveMinXP: xpNum,
    };
  }

  if (ref.subtable === "4.8") {
    const roll = rollDie(100);
    const entry = lookupRange(CURSED_ITEMS_TABLE, roll);
    return {
      item: {
        name: entry.name,
        detail: `Tab. 4.8 · d100: ${roll} · Item amaldiçoado (sem valor / 0 XP)`,
        kind: "cursed",
        xpValue: 0,
      },
      effectiveMinXP: 0,
    };
  }

  // 4.9 Artefatos
  const roll = rollDie(100);
  const entry = lookupRange(ARTIFACTS_TABLE, roll);
  return {
    item: {
      name: entry.name,
      detail: `Tab. 4.9 · d100: ${roll} · Artefato lendário (inestimável / sem XP)`,
      kind: "artifact",
      xpValue: null,
    },
    effectiveMinXP: null,
  };
}

function generateMagicItems(
  treasureType: number,
  mode: TreasureMode,
): MagicResult | null {
  const config = TREASURE_TYPES[treasureType]?.magic;
  if (!config) return null;

  const rollAttempts = mode === "hoard" ? 2 : 1;
  const qtyMultiplier = mode === "hoard" ? 2 : 1;
  const details: DetailedItem[] = [];
  const rollNotes: string[] = [];
  let rerollsForMaxXP = 0;

  for (let attempt = 0; attempt < rollAttempts; attempt++) {
    const chanceRoll = rollDie(100);
    if (chanceRoll > config.chance) continue;

    let baseCount = 1;
    let baseExpr = "1";
    if (config.diceSides > 1) {
      const diceRoll = rollDice(1, config.diceSides);
      baseCount = diceRoll.total + config.bonus;
      baseExpr =
        config.bonus > 0
          ? `${diceRoll.output} + ${config.bonus}`
          : diceRoll.output;
    }

    const count = baseCount * qtyMultiplier;
    rollNotes.push(qtyMultiplier > 1 ? `(${baseExpr}) × 2` : baseExpr);

    for (let i = 0; i < count; i++) {
      let chosen = rollSingleMagicCandidate();

      if (config.maxXP !== null) {
        let tries = 0;
        while (
          tries < 250 &&
          (chosen.effectiveMinXP === null ||
            chosen.effectiveMinXP > config.maxXP)
        ) {
          chosen = rollSingleMagicCandidate();
          tries++;
          rerollsForMaxXP++;
        }
      }

      details.push(chosen.item);
    }
  }

  if (details.length === 0) return null;

  return {
    numItems: details.length,
    items: details,
    rollSummary: rollNotes.join(" + "),
    chance: config.chance,
    maxXP: config.maxXP,
    rerollsForMaxXP,
  };
}

function renderItemIcon(kind: ItemKind) {
  const cls = "size-4 shrink-0";
  switch (kind) {
    case "weapon":
      return <Swords className={cls} />;
    case "armor":
      return <Shield className={cls} />;
    case "jewelry":
    case "ring":
      return <Gem className={cls} />;
    case "ceremonial":
      return <Crown className={cls} />;
    case "handcrafted":
      return <Palette className={cls} />;
    case "potion":
      return <FlaskConical className={cls} />;
    case "scroll":
      return <ScrollText className={cls} />;
    case "wand":
      return <WandSparkles className={cls} />;
    case "cursed":
      return <Skull className={cls} />;
    case "artifact":
      return <Star className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

function getModeLabel(mode: TreasureMode): string {
  return MODE_OPTIONS.find((opt) => opt.id === mode)?.label ?? "Normal";
}

function buildCopySummary(result: TreasureResult): string {
  const lines: string[] = [
    `Tesouro — Tipo ${result.treasureType} (${getModeLabel(result.mode)})`,
  ];

  lines.push("");
  if (result.gold) {
    const multText =
      result.gold.appliedMultiplier > 1
        ? ` × ${result.gold.appliedMultiplier.toLocaleString("pt-BR")}`
        : "";
    lines.push(
      `Ouro: ${result.gold.value.toLocaleString("pt-BR")} PO (${result.gold.roll}${multText})`,
    );
  } else {
    lines.push("Ouro: nenhum");
  }

  if (result.gems) {
    lines.push(
      `Gemas (${result.gems.numGems} · ${result.gems.totalValue.toLocaleString("pt-BR")} PO):`,
    );
    for (const gem of result.gems.gems) {
      const rollText =
        gem.penalty > 0
          ? `d100: ${gem.rawRoll} - ${gem.penalty} = ${gem.adjustedRoll}`
          : `d100: ${gem.rawRoll}`;
      lines.push(
        `- ${gem.name} (${rollText}) — ${gem.value.toLocaleString("pt-BR")} PO`,
      );
    }
  } else {
    lines.push("Gemas: nenhuma");
  }

  if (result.extraordinaryItems) {
    lines.push(
      `Itens Extraordinários (${result.extraordinaryItems.numItems}):`,
    );
    for (const item of result.extraordinaryItems.items) {
      lines.push(`- ${item.name} (${item.detail})`);
    }
  } else {
    lines.push("Itens Extraordinários: nenhum");
  }

  if (result.magicItems) {
    lines.push(`Itens Mágicos (${result.magicItems.numItems}):`);
    for (const item of result.magicItems.items) {
      lines.push(`- ${item.name} (${item.detail})`);
    }
  } else {
    lines.push("Itens Mágicos: nenhum");
  }

  return lines.join("\n");
}

function Tesouro() {
  const [mode, setMode] = useState<TreasureMode>("normal");
  const [result, setResult] = useState<TreasureResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [addedToGroupName, setAddedToGroupName] = useState<string | null>(null);

  const { groups } = useSheetGroups();
  const { pinnedGroupIds } = usePinnedSheetGroups();
  const { items: catalogItems } = useItems();

  const pinnedGroups = useMemo(() => {
    const byId = new Map(groups.map((g) => [g.id, g]));
    return pinnedGroupIds
      .map((id) => byId.get(id))
      .filter((g): g is SheetGroup => Boolean(g));
  }, [groups, pinnedGroupIds]);

  const unpinnedGroups = useMemo(() => {
    const pinnedSet = new Set(pinnedGroups.map((g) => g.id));
    return groups.filter((g) => !pinnedSet.has(g.id));
  }, [groups, pinnedGroups]);

  const handleGenerate = (
    treasureType: number,
    targetMode: TreasureMode = mode,
  ) => {
    setCopied(false);
    setAddedToGroupName(null);
    setResult({
      treasureType,
      mode: targetMode,
      gold: generateGold(treasureType, targetMode),
      gems: generateGems(treasureType, targetMode),
      extraordinaryItems: generateExtraordinaryItems(treasureType, targetMode),
      magicItems: generateMagicItems(treasureType, targetMode),
    });
  };

  const handleAddToGroup = (targetGroup: SheetGroup) => {
    if (!result || addedToGroupName) return;

    const container = ensureGroupContainer(targetGroup.id);
    if (!container) {
      toast.error("Não foi possível localizar a bagagem do grupo selecionado.");
      return;
    }

    const payload = buildLootPayloadFromTreasure(result, catalogItems);
    const res = addLootToContainerInStorage(container.id, payload);
    if (!res.ok) {
      toast.error("Falha ao adicionar tesouro à bagagem do grupo.");
      return;
    }

    setAddedToGroupName(targetGroup.name);
    const parts: string[] = [];
    if (res.addedGold > 0) {
      parts.push(`+${res.addedGold.toLocaleString("pt-BR")} PO`);
    }
    if (res.addedItemsCount > 0) {
      parts.push(
        `${res.addedItemsCount} ${res.addedItemsCount === 1 ? "item" : "itens"}`,
      );
    }

    toast.success(`Tesouro enviado para "${targetGroup.name}"!`, {
      description:
        parts.length > 0
          ? `${parts.join(" e ")} adicionados à bagagem do grupo.`
          : "Bagagem atualizada.",
    });
  };

  const handleModeChange = (nextMode: TreasureMode) => {
    setMode(nextMode);
    if (result) {
      handleGenerate(result.treasureType, nextMode);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(buildCopySummary(result));
      setCopied(true);
      toast.success("Tesouro copiado para a área de transferência!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o resumo.");
    }
  };

  const activeModeMeta =
    MODE_OPTIONS.find((opt) => opt.id === mode) ?? MODE_OPTIONS[0];
  const extraordinaryGoldSum =
    result?.extraordinaryItems?.items.reduce(
      (sum, item) => sum + (item.valuePo ?? 0),
      0,
    ) ?? 0;
  const totalGoldEstimate =
    (result?.gold?.value ?? 0) +
    (result?.gems?.totalValue ?? 0) +
    extraordinaryGoldSum;
  const hasAnything = Boolean(
    result &&
      (result.gold ||
        result.gems ||
        result.extraordinaryItems ||
        result.magicItems),
  );

  return (
    <div className="flex w-full flex-col gap-6 py-4 px-2 sm:px-4 md:py-6 md:px-6">
      <header className="relative overflow-hidden rounded-3xl border bg-muted/20 shadow-sm">
        <div className="relative h-44 w-full sm:h-52 lg:h-60">
          <Image
            src="/Tesouro.jpg"
            alt="Capa do Gerador de Tesouros"
            fill
            priority
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.18),transparent_35%),linear-gradient(120deg,rgba(24,20,17,0.62),rgba(120,53,15,0.78))]" />
        </div>

        <div className="absolute left-4 top-4 z-30 sm:left-5 sm:top-5">
          <SidebarTrigger className="bg-black/25 text-white hover:bg-black/45 hover:text-white" />
        </div>

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
          <div className="flex items-end gap-3.5">
            <div className="hidden lg:flex relative size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/50 bg-black/35 shadow-lg backdrop-blur-xs sm:size-22">
              <Image
                src="/icons/coins.svg"
                alt="Ícone de tesouro"
                width={52}
                height={52}
                className="object-contain drop-shadow"
              />
            </div>
            <div className="space-y-1 text-white pointer-events-none">
              <p className="hidden md:block text-xs uppercase tracking-[0.25em] text-white/75">
                Treasure Generator
              </p>
              <h1 className="text-2xl font-semibold sm:text-3xl">
                Gerador de Tesouros
              </h1>
              <p className="text-sm text-white/80">
                Tabelas oficiais de Monstros & Tesouros (Tipos 1 a 18), com
                suporte a encontro normal, covil e coleção.
              </p>
            </div>
          </div>

          {result && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => handleGenerate(result.treasureType)}
                className="cursor-pointer shadow-sm"
              >
                <Dices className="mr-1.5 size-4" />
                Rolar Tipo {result.treasureType}
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <CardTitle className="text-base sm:text-lg">
                  Configuração da Rolagem
                </CardTitle>
                <CardDescription>
                  Defina se o tesouro é de encontro normal, covil ou criatura
                  acumuladora e selecione o Tipo de Tesouro (1 a 18).
                </CardDescription>
              </div>
              {result && (
                <Badge variant="secondary" className="text-xs">
                  Tipo {result.treasureType} · {getModeLabel(result.mode)}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Modificador: Normal vs Covil vs Covil (Coleção) */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {MODE_OPTIONS.map((option) => {
                  const active = mode === option.id;
                  const Icon =
                    option.id === "normal"
                      ? Compass
                      : option.id === "lair"
                        ? Castle
                        : Flame;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleModeChange(option.id)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all",
                        active
                          ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/25"
                          : "border-border/70 bg-muted/20 text-muted-foreground hover:border-primary/40 hover:bg-accent/50 hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg border",
                          active
                            ? "border-primary/30 bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-tight text-foreground">
                          {option.label}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {option.shortLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <strong className="text-foreground">Regra ativa:</strong>{" "}
                {activeModeMeta.description}
              </p>
            </div>

            {/* Grade de Tipos de Tesouro 1-18 */}
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Tipo de Tesouro (1 a 18)
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-9">
                {TREASURE_TYPE_NUMBERS.map((value) => {
                  const isSelected = result?.treasureType === value;
                  const cfg = TREASURE_TYPES[value];
                  return (
                    <Button
                      key={value}
                      type="button"
                      aria-label={`Gerar Tesouro Tipo ${value}`}
                      title={`Tipo ${value} — Ouro: ${cfg.gold.dice}d${cfg.gold.sides}${mode === "normal" ? "" : mode === "lair" ? ` ×${cfg.gold.lairMultiplier}` : ` ×${(cfg.gold.lairMultiplier * 100).toLocaleString("pt-BR")}`}`}
                      onClick={() => handleGenerate(value)}
                      variant={isSelected ? "default" : "outline"}
                      className={cn(
                        "h-10 cursor-pointer font-semibold transition-all",
                        isSelected
                          ? "ring-2 ring-primary/30 shadow-xs"
                          : "hover:border-primary/50 hover:bg-accent/70",
                      )}
                    >
                      <span className="mr-1 text-[11px] font-normal opacity-70">
                        T
                      </span>
                      {value}
                    </Button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {!result ? (
          <Card className="border-dashed border-border/80">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Dices className="size-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">
                  Nenhum tesouro gerado ainda
                </h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  Escolha o modificador ({activeModeMeta.label}) e clique em um
                  Tipo de Tesouro de 1 a 18 acima para rolar nas tabelas do
                  livro.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">
                  Tesouro Tipo {result.treasureType}
                </h2>
                <Badge
                  variant={result.mode === "normal" ? "secondary" : "default"}
                  className="text-xs"
                >
                  {getModeLabel(result.mode)}
                </Badge>
                {totalGoldEstimate > 0 && (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  >
                    <Coins className="mr-1 size-3.5" />
                    {totalGoldEstimate.toLocaleString("pt-BR")} PO (estimado)
                  </Badge>
                )}
                {!hasAnything && (
                  <Badge variant="secondary" className="text-xs">
                    Nenhum tesouro nesta rolagem
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasAnything &&
                  (addedToGroupName ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled
                      title={`Tesouro desta rolagem já adicionado à bagagem de "${addedToGroupName}"`}
                      className="gap-1.5 border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 opacity-100"
                    >
                      <Check className="size-3.5" />
                      Adicionado ({addedToGroupName})
                    </Button>
                  ) : pinnedGroups.length === 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleAddToGroup(pinnedGroups[0])}
                      title={`Adicionar moedas e itens à bagagem do grupo fixado "${pinnedGroups[0].name}"`}
                      className="gap-1.5 cursor-pointer"
                    >
                      <Backpack className="size-3.5" />
                      Adicionar para {pinnedGroups[0].name}
                    </Button>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="sm"
                          disabled={groups.length === 0}
                          title={
                            pinnedGroups.length >= 2
                              ? "Escolha qual grupo fixado receberá o tesouro"
                              : "Nenhum grupo fixado — escolha um grupo para enviar o tesouro"
                          }
                          className="gap-1.5 cursor-pointer"
                        >
                          <Backpack className="size-3.5" />
                          Adicionar para o grupo
                          <ChevronDown className="size-3.5 opacity-80" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-60">
                        {pinnedGroups.length > 0 ? (
                          <>
                            <DropdownMenuLabel className="flex items-center gap-1.5 text-xs">
                              <Pin className="size-3 text-primary" />
                              Grupos fixados
                            </DropdownMenuLabel>
                            {pinnedGroups.map((group) => (
                              <DropdownMenuItem
                                key={group.id}
                                onClick={() => handleAddToGroup(group)}
                                className="cursor-pointer"
                              >
                                <Users className="size-3.5 text-primary" />
                                <span className="truncate font-medium">
                                  {group.name}
                                </span>
                              </DropdownMenuItem>
                            ))}
                            {unpinnedGroups.length > 0 && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-xs text-muted-foreground">
                                  Outros grupos
                                </DropdownMenuLabel>
                                {unpinnedGroups.map((group) => (
                                  <DropdownMenuItem
                                    key={group.id}
                                    onClick={() => handleAddToGroup(group)}
                                    className="cursor-pointer"
                                  >
                                    <Users className="size-3.5 text-muted-foreground" />
                                    <span className="truncate">
                                      {group.name}
                                    </span>
                                  </DropdownMenuItem>
                                ))}
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <DropdownMenuLabel className="text-xs text-muted-foreground font-normal leading-snug">
                              Nenhum grupo fixado (fixe um em{" "}
                              <span className="font-mono">/fichas</span> para
                              envio em 1 clique). Escolha abaixo:
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {groups.map((group) => (
                              <DropdownMenuItem
                                key={group.id}
                                onClick={() => handleAddToGroup(group)}
                                className="cursor-pointer"
                              >
                                <Users className="size-3.5 text-muted-foreground" />
                                <span className="truncate">{group.name}</span>
                              </DropdownMenuItem>
                            ))}
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleGenerate(result.treasureType)}
                  className="cursor-pointer"
                >
                  <Dices className="mr-1.5 size-3.5" />
                  Rolar novamente
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopy()}
                  className="cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="mr-1.5 size-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 size-3.5" />
                      Copiar
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setResult(null);
                    setAddedToGroupName(null);
                  }}
                  className="cursor-pointer text-muted-foreground"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Limpar
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Ouro */}
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Coins className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">Dinheiro</CardTitle>
                        <CardDescription className="text-xs">
                          {result.mode === "normal"
                            ? "Sem multiplicador de covil"
                            : result.mode === "lair"
                              ? `Multiplicador de covil (×${result.gold?.lairMultiplier ?? TREASURE_TYPES[result.treasureType].gold.lairMultiplier})`
                              : `Covil ×${TREASURE_TYPES[result.treasureType].gold.lairMultiplier} · Coleção ×100`}
                        </CardDescription>
                      </div>
                    </div>
                    {result.gold ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      >
                        {result.gold.roll}
                        {result.gold.appliedMultiplier > 1
                          ? ` × ${result.gold.appliedMultiplier.toLocaleString("pt-BR")}`
                          : ""}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        0 PO
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {result.gold ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-3">
                      <span className="text-2xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
                        {result.gold.value.toLocaleString("pt-BR")} PO
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        Chance {result.gold.chanceRoll}/{result.gold.chance}%
                      </span>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
                      Nenhuma moeda encontrada nesta rolagem.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Gemas */}
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                        <Gem className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">Gemas</CardTitle>
                        <CardDescription className="text-xs">
                          {result.gems
                            ? `${result.gems.numGems} ${result.gems.numGems === 1 ? "gema" : "gemas"} · ${result.gems.totalValue.toLocaleString("pt-BR")} PO`
                            : "Pedras preciosas (Tabela 2.0)"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.gems ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="font-mono text-xs border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                        >
                          {result.gems.rollSummary}
                        </Badge>
                        {result.gems.rollPenalty > 0 && (
                          <Badge
                            variant="secondary"
                            className="font-mono text-xs"
                          >
                            Ajuste -{result.gems.rollPenalty} no d%
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        0
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {result.gems ? (
                    <ul className="space-y-2">
                      {result.gems.gems.map((gem, index) => (
                        <li
                          key={`${gem.name}-${gem.rawRoll}-${index}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <Gem className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            <span className="font-medium">{gem.name}</span>
                            <span className="font-mono text-xs text-muted-foreground">
                              {gem.penalty > 0
                                ? `d100: ${gem.rawRoll} - ${gem.penalty} = ${gem.adjustedRoll}`
                                : `d100: ${gem.rawRoll}`}
                            </span>
                          </div>
                          <Badge
                            variant="secondary"
                            className="font-mono text-xs"
                          >
                            {gem.value.toLocaleString("pt-BR")} PO
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
                      Nenhuma gema encontrada nesta rolagem.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Itens Extraordinários */}
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Crown className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">
                          Itens Extraordinários
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {result.extraordinaryItems
                            ? `${result.extraordinaryItems.numItems} ${result.extraordinaryItems.numItems === 1 ? "item encontrado" : "itens encontrados"}`
                            : "Armas obra-prima, joias, artesanato e antiguidades"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.extraordinaryItems ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      >
                        {result.extraordinaryItems.rollSummary}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        0
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {result.extraordinaryItems ? (
                    <ul className="space-y-2">
                      {result.extraordinaryItems.items.map((item, index) => (
                        <li
                          key={`${item.name}-${index}`}
                          className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5"
                        >
                          <span className="mt-0.5 text-emerald-600 dark:text-emerald-400">
                            {renderItemIcon(item.kind)}
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-sm font-medium leading-snug">
                              {item.name}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.detail}
                            </p>
                            {item.note && (
                              <p className="text-xs text-muted-foreground">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
                      Nenhum item extraordinário encontrado nesta rolagem.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Itens Mágicos */}
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400">
                        <WandSparkles className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">
                          Itens Mágicos
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {result.magicItems
                            ? `${result.magicItems.numItems} ${result.magicItems.numItems === 1 ? "item encontrado" : "itens encontrados"}`
                            : "Poções, pergaminhos, armas, armaduras e relíquias"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.magicItems ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="font-mono text-xs border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                        >
                          {result.magicItems.rollSummary}
                        </Badge>
                        {result.magicItems.maxXP !== null && (
                          <Badge
                            variant="secondary"
                            className="font-mono text-xs"
                          >
                            Máx.{" "}
                            {result.magicItems.maxXP.toLocaleString("pt-BR")} XP
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        0
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {result.magicItems ? (
                    <ul className="space-y-2">
                      {result.magicItems.items.map((item, index) => (
                        <li
                          key={`${item.name}-${index}`}
                          className={cn(
                            "flex items-start gap-2.5 rounded-lg border px-3 py-2.5",
                            item.kind === "cursed"
                              ? "border-destructive/30 bg-destructive/5"
                              : item.kind === "artifact"
                                ? "border-amber-500/30 bg-amber-500/5"
                                : "border-border/60 bg-muted/30",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5",
                              item.kind === "cursed"
                                ? "text-destructive"
                                : item.kind === "artifact"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-violet-600 dark:text-violet-400",
                            )}
                          >
                            {renderItemIcon(item.kind)}
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-sm font-medium leading-snug">
                              {item.name}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.detail}
                            </p>
                            {item.note && (
                              <p className="text-xs text-muted-foreground">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
                      Nenhum item mágico encontrado nesta rolagem.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default Tesouro;
