"use client";

import {
  Check,
  Coins,
  Copy,
  Crown,
  Dices,
  FlaskConical,
  Gem,
  Palette,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  WandSparkles,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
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
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import * as treasureData from "./treasure-data";
import {
  antiqueMaterialValues,
  antiquesTable,
  armorCategoriesTable,
  artifactsTable,
  cursedItemsTable,
  expertWeaponsTable,
  extraordinaryItemsReference,
  extraordinaryItemsTable,
  gemsTable,
  goldTable,
  handcraftedItemsTable,
  handcraftedMaterialValues,
  jewelryMaterialValues,
  jewelryTable,
  magicItemsReference,
  magicItemsTable,
  miscellaneousMagicTable,
  potionsTable,
  ringsTable,
  rodsStavesWandsTable,
  scrollsTable,
  specificGemsTable,
  weaponCategoriesTable,
  wornCeremonialMaterialValues,
  wornCeremonialTable,
} from "./treasure-data";

type NumberMap<T> = Record<number, T>;

type GoldConfig = {
  chance: number;
  dice: number;
  sides: number;
  multiplier: number;
};
type GemsConfig = {
  chance: number;
  diceSides: number;
  bonus: number;
  valueReduction: number | null;
};
type ItemConfig = { chance: number; diceSides: number; bonus: number };
type MagicConfig = ItemConfig & { maxXP: number | null };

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
  roll: number;
  name: string;
  baseValue: number;
  finalValue: number;
};
type DetailedItem = { name: string; detail: string; kind: ItemKind };
type NamedRollItem = {
  name: string;
  value?: number | string;
  xp?: number | string;
};

type GoldResult = { value: number; roll: string; multiplier: number };
type GemsResult = {
  numGems: number;
  gems: GemItem[];
  totalValue: number;
  roll: string;
  bonus: number;
  valueReduction: number | null;
};
type SectionResult = {
  numItems: number;
  items: DetailedItem[];
  roll: string;
  bonus: number;
};
type MagicResult = SectionResult & {
  chance: number;
  chanceRoll: number;
  maxXP: number | null;
};

type TreasureResult = {
  treasureType: number;
  gold: GoldResult | null;
  gems: GemsResult | null;
  extraordinaryItems: SectionResult | null;
  magicItems: MagicResult | null;
};

const listButtons = [...Array(18).keys()].map((item) => item + 1);

function rollDie(sides: number) {
  return Math.floor(Math.random() * sides) + 1;
}

function rollDice(count: number, sides: number) {
  const rolls = Array.from({ length: count }, () => rollDie(sides));
  const total = rolls.reduce((sum, current) => sum + current, 0);
  return { total, output: `${count}d${sides} (${rolls.join("+")})` };
}

function formatName(text: string) {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function generateGold(treasureType: number): GoldResult | null {
  const config = (goldTable as NumberMap<GoldConfig>)[treasureType];
  if (!config) return null;

  const chanceRoll = rollDie(100);
  if (chanceRoll > config.chance) return null;

  const diceRoll = rollDice(config.dice, config.sides);
  return {
    value: diceRoll.total * config.multiplier,
    roll: diceRoll.output,
    multiplier: config.multiplier,
  };
}

function generateGems(treasureType: number): GemsResult | null {
  const config = (gemsTable as NumberMap<GemsConfig>)[treasureType];
  if (!config) return null;

  const chanceRoll = rollDie(100);
  if (chanceRoll > config.chance) return null;

  const diceRoll = rollDice(1, config.diceSides);
  const numGems = diceRoll.total + config.bonus;
  const gems: GemItem[] = [];
  let totalValue = 0;

  for (let i = 0; i < numGems; i++) {
    const gemRoll = rollDie(100);
    const gemData = (
      specificGemsTable as NumberMap<{ name: string; value: number }>
    )[gemRoll];
    const reductionPercent = config.valueReduction ?? 0;
    const finalValue = Math.floor(
      (gemData.value * (100 - reductionPercent)) / 100,
    );

    gems.push({
      roll: gemRoll,
      name: gemData.name,
      baseValue: gemData.value,
      finalValue,
    });
    totalValue += finalValue;
  }

  return {
    numGems,
    gems,
    totalValue,
    roll: diceRoll.output,
    bonus: config.bonus,
    valueReduction: config.valueReduction,
  };
}

function generateExpertWeapon(): DetailedItem {
  const roll = rollDie(100);
  const weapon = (
    expertWeaponsTable as NumberMap<{ name: string; value: number }>
  )[roll];
  const valueText =
    weapon.value < 1
      ? `${Math.round(weapon.value * 100)} prata`
      : `${weapon.value} ouro`;
  return {
    name: weapon.name,
    detail: `d100: ${roll} · ${valueText}`,
    kind: "weapon",
  };
}

function generateJewelry(): DetailedItem {
  const itemRoll = rollDie(100);
  const jewelry = (
    jewelryTable as NumberMap<{
      name: string;
      material: string;
      special?: string;
    }>
  )[itemRoll];

  const valueRoll = rollDie(100);
  const valueIndex = Math.ceil(valueRoll / 10) - 1;
  const materialValues = (jewelryMaterialValues as Record<string, number[]>)[
    jewelry.material
  ];
  const value = materialValues[valueIndex];
  const quantity = jewelry.special ? `${rollDie(3) + 1} ` : "";
  return {
    name: `${quantity}${jewelry.name} (${jewelry.material})`,
    detail: `Item: ${itemRoll} · Valor: ${valueRoll} · ${value} ouro`,
    kind: "jewelry",
  };
}

function generateMaterialBasedItem(
  table: NumberMap<{ name: string; material?: string; value?: number }>,
  valuesByMaterial: Record<string, number[]>,
  kind: ItemKind,
): DetailedItem {
  const itemRoll = rollDie(100);
  const item = table[itemRoll];

  if (!item.material) {
    return {
      name: item.name,
      detail: `Item: ${itemRoll} · ${item.value} ouro`,
      kind,
    };
  }

  const valueRoll = rollDie(100);
  const valueIndex = Math.ceil(valueRoll / 10) - 1;
  const value = valuesByMaterial[item.material][valueIndex];

  return {
    name: `${item.name} (${item.material})`,
    detail: `Item: ${itemRoll} · Valor: ${valueRoll} · ${value} ouro`,
    kind,
  };
}

function generateExtraordinaryItems(
  treasureType: number,
): SectionResult | null {
  const config = (extraordinaryItemsTable as NumberMap<ItemConfig>)[
    treasureType
  ];
  if (!config) return null;

  const chanceRoll = rollDie(100);
  if (chanceRoll > config.chance) return null;

  const diceRoll = rollDice(1, config.diceSides);
  const numItems = diceRoll.total + config.bonus;
  const details: DetailedItem[] = [];

  for (let i = 0; i < numItems; i++) {
    const tableRoll = rollDie(20);
    const tableName = (extraordinaryItemsReference as NumberMap<string>)[
      tableRoll
    ];

    if (tableName === "Tabela 3.1 Expert Armas") {
      details.push(generateExpertWeapon());
      continue;
    }
    if (tableName === "Tabela 3.2 Joias") {
      details.push(generateJewelry());
      continue;
    }
    if (tableName === "Tabela 3.3 Worn & Ceremonial Itens") {
      details.push(
        generateMaterialBasedItem(
          wornCeremonialTable as NumberMap<{
            name: string;
            material?: string;
            value?: number;
          }>,
          wornCeremonialMaterialValues as Record<string, number[]>,
          "ceremonial",
        ),
      );
      continue;
    }
    if (tableName === "Tabela 3.4 Handcrafted Itens") {
      details.push(
        generateMaterialBasedItem(
          handcraftedItemsTable as NumberMap<{
            name: string;
            material?: string;
            value?: number;
          }>,
          handcraftedMaterialValues as Record<string, number[]>,
          "handcrafted",
        ),
      );
      continue;
    }
    if (tableName === "Tabela 3.5 Antiguidades") {
      details.push(
        generateMaterialBasedItem(
          antiquesTable as NumberMap<{
            name: string;
            material?: string;
            value?: number;
          }>,
          antiqueMaterialValues as Record<string, number[]>,
          "antique",
        ),
      );
      continue;
    }

    details.push({
      name: tableName,
      detail: `d20: ${tableRoll}`,
      kind: "misc",
    });
  }

  return {
    numItems,
    items: details,
    roll: diceRoll.output,
    bonus: config.bonus,
  };
}

function generateMagicFromTable(tableName: string): DetailedItem {
  if (tableName === "Tabela 4.1 Pocoes") {
    const roll = rollDie(100);
    const item = (
      potionsTable as NumberMap<{
        name: string;
        value: number | string;
        xp: number | string;
      }>
    )[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · ${item.value} PO · ${item.xp} XP`,
      kind: "potion",
    };
  }

  if (tableName === "Tabela 4.2 Pergaminhos") {
    const roll = rollDie(100);
    const item = (
      scrollsTable as NumberMap<{
        name: string;
        value: number | string;
        xp: number | string;
      }>
    )[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · ${item.value} PO · ${item.xp} XP`,
      kind: "scroll",
    };
  }

  if (tableName === "Tabela 4.3 Armas") {
    const categoryRoll = rollDie(100);
    const category = (weaponCategoriesTable as NumberMap<string>)[categoryRoll];
    const categoryCode = category.match(/4\.3[A-E]/)?.[0];

    const subtableHintsByCode: Record<string, string[]> = {
      "4.3A": ["4.3a", "43a", "sword", "espad"],
      "4.3C": ["4.3c", "43c", "special", "especial", "sword", "espad"],
      "4.3D": ["4.3d", "43d", "misc", "divers", "weapon", "arma"],
      "4.3E": ["4.3e", "43e", "special", "especial", "weapon", "arma"],
    };

    const hints = categoryCode ? subtableHintsByCode[categoryCode] : undefined;
    const subtableEntry = hints
      ? Object.entries(treasureData).find(([key, value]) => {
          if (!hints.some((hint) => key.toLowerCase().includes(hint))) {
            return false;
          }
          if (!value || typeof value !== "object" || Array.isArray(value)) {
            return false;
          }

          const table = value as Record<string, unknown>;
          const numericKeys = Object.keys(table).filter((tableKey) =>
            /^\d+$/.test(tableKey),
          );
          if (numericKeys.length === 0) return false;

          const sample = table[numericKeys[0]];
          return (
            typeof sample === "object" &&
            sample !== null &&
            "name" in (sample as Record<string, unknown>)
          );
        })
      : undefined;

    if (subtableEntry) {
      const [subtableName, subtable] = subtableEntry;
      const typedSubtable = subtable as NumberMap<NamedRollItem>;
      const maxRoll = Math.max(
        ...Object.keys(typedSubtable).map((key) => Number(key)),
      );
      const itemRoll = rollDie(maxRoll);
      const item = typedSubtable[itemRoll];

      return {
        name: item.name,
        detail: `Categoria d100: ${categoryRoll} (${category}) · Item d${maxRoll}: ${itemRoll} [${subtableName}]`,
        kind: "weapon",
      };
    }

    return {
      name: `Arma Mágica: ${category}`,
      detail: `Categoria d100: ${categoryRoll} · Resultado por categoria (sem subtabela dedicada no dataset)`,
      kind: "weapon",
    };
  }

  if (tableName === "Tabela 4.4 Armadura & Escudos") {
    const categoryRoll = rollDie(100);
    const category = (armorCategoriesTable as NumberMap<string>)[categoryRoll];
    const categoryCode = category.match(/4\.4[A-C]/)?.[0];

    const subtableHintsByCode: Record<string, string[]> = {
      "4.4A": ["4.4a", "44a", "shield", "escud"],
      "4.4C": ["4.4c", "44c", "armor", "armadur"],
    };

    const hints = categoryCode ? subtableHintsByCode[categoryCode] : undefined;
    const subtableEntry = hints
      ? Object.entries(treasureData).find(([key, value]) => {
          if (!hints.some((hint) => key.toLowerCase().includes(hint))) {
            return false;
          }
          if (!value || typeof value !== "object" || Array.isArray(value)) {
            return false;
          }

          const table = value as Record<string, unknown>;
          const numericKeys = Object.keys(table).filter((tableKey) =>
            /^\d+$/.test(tableKey),
          );
          if (numericKeys.length === 0) return false;

          const sample = table[numericKeys[0]];
          return (
            typeof sample === "object" &&
            sample !== null &&
            "name" in (sample as Record<string, unknown>)
          );
        })
      : undefined;

    if (subtableEntry) {
      const [subtableName, subtable] = subtableEntry;
      const typedSubtable = subtable as NumberMap<NamedRollItem>;
      const maxRoll = Math.max(
        ...Object.keys(typedSubtable).map((key) => Number(key)),
      );
      const itemRoll = rollDie(maxRoll);
      const item = typedSubtable[itemRoll];

      return {
        name: item.name,
        detail: `Categoria d100: ${categoryRoll} (${category}) · Item d${maxRoll}: ${itemRoll} [${subtableName}]`,
        kind: "armor",
      };
    }

    return {
      name: category,
      detail: `Categoria d100: ${categoryRoll} · Resultado por categoria (sem subtabela dedicada no dataset)`,
      kind: "armor",
    };
  }

  if (tableName === "Tabela 4.5 Diversos Magia Completa") {
    const roll = Math.floor(Math.random() * 125) + 1;
    const item = (
      miscellaneousMagicTable as NumberMap<{
        name: string;
        value: number | string;
        xp: number | string;
      }>
    )[roll];
    return {
      name: item.name,
      detail: `d125: ${roll} · ${item.value} PO · ${item.xp} XP`,
      kind: "misc",
    };
  }

  if (tableName === "Tabela 4.6 Aneis") {
    const roll = rollDie(100);
    const item = (
      ringsTable as NumberMap<{
        name: string;
        value: number | string;
        xp: number | string;
      }>
    )[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · ${item.value} PO · ${item.xp} XP`,
      kind: "ring",
    };
  }

  if (tableName === "Tabela 4.7 Bastoes, Cajados, Varinhas") {
    const roll = rollDie(100);
    const item = (
      rodsStavesWandsTable as NumberMap<{
        name: string;
        value: number | string;
        xp: number | string;
      }>
    )[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · ${item.value} PO · ${item.xp} XP`,
      kind: "wand",
    };
  }

  if (tableName === "Tabela 4.8 Amaldicoado Itens") {
    const roll = rollDie(100);
    const item = (cursedItemsTable as NumberMap<{ name: string }>)[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · Item amaldiçoado`,
      kind: "cursed",
    };
  }

  if (tableName === "Tabela 4.9 Artefatos") {
    const roll = rollDie(100);
    const item = (artifactsTable as NumberMap<{ name: string }>)[roll];
    return {
      name: item.name,
      detail: `d100: ${roll} · Artefato lendário`,
      kind: "artifact",
    };
  }

  return { name: tableName, detail: "Tabela não mapeada", kind: "misc" };
}

function generateMagicItems(treasureType: number): MagicResult | null {
  const config = (magicItemsTable as NumberMap<MagicConfig>)[treasureType];
  if (!config) return null;

  const chanceRoll = rollDie(100);
  if (chanceRoll > config.chance) return null;

  const diceRoll = rollDice(1, config.diceSides);
  const numItems = diceRoll.total + config.bonus;
  const details: DetailedItem[] = [];

  for (let i = 0; i < numItems; i++) {
    const tableRoll = rollDie(100);
    const tableName = (magicItemsReference as NumberMap<string>)[tableRoll];
    details.push(generateMagicFromTable(tableName));
  }

  return {
    numItems,
    items: details,
    roll: diceRoll.output,
    bonus: config.bonus,
    chance: config.chance,
    chanceRoll,
    maxXP: config.maxXP,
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

function buildCopySummary(result: TreasureResult): string {
  const lines: string[] = [`Tesouro — Tipo ${result.treasureType}`];

  lines.push("");
  if (result.gold) {
    lines.push(
      `Ouro: ${result.gold.value.toLocaleString("pt-BR")} PO (${result.gold.roll} x ${result.gold.multiplier})`,
    );
  } else {
    lines.push("Ouro: nenhum");
  }

  if (result.gems) {
    lines.push(
      `Gemas (${result.gems.numGems} · ${result.gems.totalValue.toLocaleString("pt-BR")} PO):`,
    );
    for (const gem of result.gems.gems) {
      const valueText =
        gem.baseValue !== gem.finalValue
          ? `${gem.baseValue} -> ${gem.finalValue}`
          : `${gem.finalValue}`;
      lines.push(
        `- ${formatName(gem.name)} (d100: ${gem.roll}) — ${valueText} PO`,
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
  const [result, setResult] = useState<TreasureResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = (treasureType: number) => {
    setCopied(false);
    setResult({
      treasureType,
      gold: generateGold(treasureType),
      gems: generateGems(treasureType),
      extraordinaryItems: generateExtraordinaryItems(treasureType),
      magicItems: generateMagicItems(treasureType),
    });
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

  const totalGoldEstimate =
    (result?.gold?.value ?? 0) + (result?.gems?.totalValue ?? 0);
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
                Gere moedas, gemas, itens extraordinários e mágicos por Tipo de
                Tesouro (1 a 18).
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
                  Tipo de Tesouro
                </CardTitle>
                <CardDescription>
                  Escolha um nível de 1 a 18 para rolar nas tabelas oficiais de
                  tesouro.
                </CardDescription>
              </div>
              {result && (
                <Badge variant="secondary" className="text-xs">
                  Selecionado: Tipo {result.treasureType}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-9">
              {listButtons.map((value) => {
                const isSelected = result?.treasureType === value;
                return (
                  <Button
                    key={value}
                    type="button"
                    aria-label={`Gerar Tesouro Tipo ${value}`}
                    onClick={() => handleGenerate(value)}
                    variant={isSelected ? "default" : "outline"}
                    className={cn(
                      "h-10 cursor-pointer font-semibold transition-all",
                      isSelected
                        ? "ring-2 ring-primary/30 shadow-xs"
                        : "hover:border-primary/50 hover:bg-accent/70",
                    )}
                  >
                    <span className="text-[11px] font-normal opacity-70 mr-1">
                      T
                    </span>
                    {value}
                  </Button>
                );
              })}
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
                  Selecione um Tipo de Tesouro acima (de 1 a 18) para rolar
                  ouro, gemas, itens extraordinários e itens mágicos.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-semibold">
                  Tesouro Tipo {result.treasureType}
                </h2>
                {totalGoldEstimate > 0 && (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  >
                    <Coins className="mr-1 size-3.5" />
                    {totalGoldEstimate.toLocaleString("pt-BR")} PO (ouro +
                    gemas)
                  </Badge>
                )}
                {!hasAnything && (
                  <Badge variant="secondary" className="text-xs">
                    Baú vazio nesta rolagem
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => setResult(null)}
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Coins className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">Ouro</CardTitle>
                        <CardDescription className="text-xs">
                          Moedas encontradas
                        </CardDescription>
                      </div>
                    </div>
                    {result.gold ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      >
                        {result.gold.roll} × {result.gold.multiplier}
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
                    <div className="flex items-baseline justify-between rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-3">
                      <span className="text-2xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
                        {result.gold.value.toLocaleString("pt-BR")} PO
                      </span>
                      <span className="text-xs text-muted-foreground">
                        moedas de ouro
                      </span>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
                      Nenhum ouro encontrado nesta rolagem.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Gemas */}
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                        <Gem className="size-4.5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">Gemas</CardTitle>
                        <CardDescription className="text-xs">
                          {result.gems
                            ? `${result.gems.numGems} ${result.gems.numGems === 1 ? "gema" : "gemas"} · ${result.gems.totalValue.toLocaleString("pt-BR")} PO`
                            : "Pedras preciosas"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.gems ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                      >
                        {result.gems.roll} + {result.gems.bonus}
                      </Badge>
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
                          key={`${gem.name}-${gem.roll}-${index}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Gem className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            <span className="font-medium truncate">
                              {formatName(gem.name)}
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                              d100: {gem.roll}
                            </span>
                          </div>
                          <Badge
                            variant="secondary"
                            className="font-mono text-xs"
                          >
                            {gem.baseValue !== gem.finalValue
                              ? `${gem.baseValue} → ${gem.finalValue} PO`
                              : `${gem.finalValue} PO`}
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
                  <div className="flex items-center justify-between gap-2">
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
                            : "Obras de arte, joias e armas especiais"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.extraordinaryItems ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-xs border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      >
                        {result.extraordinaryItems.roll} +{" "}
                        {result.extraordinaryItems.bonus}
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
                              {formatName(item.name)}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.detail}
                            </p>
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
                            : "Poções, pergaminhos, armas e relíquias"}
                        </CardDescription>
                      </div>
                    </div>
                    {result.magicItems ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="font-mono text-xs border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                        >
                          {result.magicItems.roll} + {result.magicItems.bonus}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs"
                        >
                          Chance {result.magicItems.chanceRoll}/
                          {result.magicItems.chance}%
                        </Badge>
                        {result.magicItems.maxXP && (
                          <Badge
                            variant="outline"
                            className="font-mono text-xs"
                          >
                            Máx. {result.magicItems.maxXP} XP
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
                              {formatName(item.name)}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.detail}
                            </p>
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
