import type { ContainerItem } from "@/modules/containers/use-containers";
import {
  extractACFromEffect,
  extractDamageFromEffect,
} from "@/modules/fichas/item-icon";
import type { Item } from "@/modules/itens/use-items";

export interface GeneratedGemLike {
  name: string;
  value: number;
}

export interface GeneratedDetailedItemLike {
  name: string;
  detail: string;
  kind:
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
  valuePo?: number;
  note?: string;
}

export interface GeneratedTreasureInput {
  gold: { value: number } | null;
  gems: { gems: GeneratedGemLike[] } | null;
  extraordinaryItems: { items: GeneratedDetailedItemLike[] } | null;
  magicItems: { items: GeneratedDetailedItemLike[] } | null;
}

function normalizeLookup(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildLootItemId(prefix: string, index: number): string {
  return `loot-${prefix}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractMagicBonus(name: string): number | undefined {
  const match = name.match(/([+-]\d+)\b/);
  if (!match) return undefined;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function findCatalogMatch(
  rawName: string,
  catalogIndex: Map<string, Item[]>,
  preferTreasure: boolean,
): Item | undefined {
  const pickBest = (candidates?: Item[]): Item | undefined => {
    if (!candidates || candidates.length === 0) return undefined;
    if (candidates.length === 1) return candidates[0];
    if (preferTreasure) {
      const treasureMatch = candidates.find((c) => c.type === "tesouro");
      if (treasureMatch) return treasureMatch;
    }
    return candidates[0];
  };

  const candidatesToTry: string[] = [];
  const exact = normalizeLookup(rawName);
  if (exact) candidatesToTry.push(exact);

  // Remove sufixo de bônus (+1, +2, etc.) e parênteses finais
  const stripped = normalizeLookup(
    rawName
      .replace(/\([^)]*\)/g, " ")
      .replace(/[+-]\d+\b/g, " ")
      .trim(),
  );
  if (stripped && stripped !== exact) {
    candidatesToTry.push(stripped);
  }

  // Também tenta o conteúdo entre parênteses (ex.: "Escudo Encantado (Escudo Pequeno) +1")
  const parenMatch = rawName.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = normalizeLookup(parenMatch[1]);
    if (inside && !candidatesToTry.includes(inside)) {
      candidatesToTry.push(inside);
    }
  }

  for (const key of candidatesToTry) {
    const found = pickBest(catalogIndex.get(key));
    if (found) return found;
  }

  return undefined;
}

function inferContainerItemType(
  kind: GeneratedDetailedItemLike["kind"],
  matched?: Item,
): string {
  if (matched?.type) return matched.type;
  if (kind === "weapon") return "arma";
  if (kind === "armor") return "armadura";
  return "tesouro";
}

function defaultIconForKind(kind: GeneratedDetailedItemLike["kind"]): string {
  switch (kind) {
    case "weapon":
      return "sword";
    case "armor":
      return "shield";
    case "potion":
      return "potion";
    case "scroll":
      return "scroll";
    case "ring":
      return "ring";
    case "wand":
      return "wand";
    default:
      return "coins";
  }
}

export function buildLootPayloadFromTreasure(
  result: GeneratedTreasureInput,
  catalogItems: Item[],
): { gold: number; items: ContainerItem[] } {
  const catalogIndex = new Map<string, Item[]>();
  for (const item of catalogItems) {
    const key = normalizeLookup(item.name);
    if (!key) continue;
    const list = catalogIndex.get(key);
    if (list) list.push(item);
    else catalogIndex.set(key, [item]);
  }

  const gold = Math.max(0, Number(result.gold?.value ?? 0));
  const items: ContainerItem[] = [];
  let idx = 0;

  // 1. Gemas
  if (result.gems) {
    for (const gem of result.gems.gems) {
      idx += 1;
      items.push({
        id: buildLootItemId("gem", idx),
        name: gem.name,
        type: "tesouro",
        gold: gem.value,
        ev: 0,
        obs: "Gema preciosa",
        effect: "Gema preciosa",
        proficience: [],
        icon: "gem",
        tags: "tesouro, gema",
        image: "",
        quantity: 1,
      });
    }
  }

  // 2. Itens Extraordinários
  if (result.extraordinaryItems) {
    for (const entry of result.extraordinaryItems.items) {
      idx += 1;
      const matched = findCatalogMatch(
        entry.name,
        catalogIndex,
        entry.kind !== "weapon",
      );
      const isMasterworkWeapon = entry.kind === "weapon";
      const noteSuffix = entry.note ? ` — ${entry.note}` : "";
      const description = matched?.effect || matched?.obs || "";
      const combinedEffect = description
        ? `${description} (${entry.detail}${noteSuffix})`
        : `${entry.detail}${noteSuffix}`;
      const parsedDamage = extractDamageFromEffect(matched?.effect);

      items.push({
        id: buildLootItemId("extra", idx),
        name: entry.name,
        type: inferContainerItemType(entry.kind, matched),
        gold: entry.valuePo ?? matched?.gold ?? 0,
        ev: matched?.ev ?? 0,
        obs: entry.note ?? matched?.obs ?? "",
        effect: combinedEffect,
        proficience: matched?.proficience ?? [],
        icon: matched?.icon || defaultIconForKind(entry.kind),
        tags: matched?.tags || "tesouro, extraordinario",
        image: matched?.image || "",
        quantity: 1,
        ...(parsedDamage ? { customDamage: parsedDamage } : {}),
        ...(isMasterworkWeapon ? { classification: "expert" as const } : {}),
      });
    }
  }

  // 3. Itens Mágicos (cruzamento automático com o Compendium)
  if (result.magicItems) {
    for (const entry of result.magicItems.items) {
      idx += 1;
      const matched = findCatalogMatch(entry.name, catalogIndex, true);
      const bonus = extractMagicBonus(entry.name);
      const noteSuffix = entry.note ? ` — ${entry.note}` : "";
      const catalogDesc = matched?.effect || matched?.obs || "";
      const combinedEffect = catalogDesc
        ? `${catalogDesc}\n\n[${entry.detail}${noteSuffix}]`
        : `${entry.detail}${noteSuffix}`;
      const parsedDamage =
        entry.kind === "weapon" ? extractDamageFromEffect(matched?.effect) : "";
      const parsedAc =
        entry.kind === "armor" ? extractACFromEffect(matched?.effect) : 0;

      items.push({
        id: buildLootItemId("magic", idx),
        name: entry.name,
        type: inferContainerItemType(entry.kind, matched),
        gold: entry.valuePo ?? matched?.gold ?? 0,
        ev: matched?.ev ?? 0,
        obs: entry.note ?? matched?.obs ?? "",
        effect: combinedEffect,
        proficience: matched?.proficience ?? [],
        icon: matched?.icon || defaultIconForKind(entry.kind),
        tags: matched?.tags || "tesouro, magico",
        image: matched?.image || "",
        quantity: 1,
        classification: "magica",
        ...(entry.kind === "weapon" && bonus !== undefined
          ? { attackBonus: bonus }
          : {}),
        ...(parsedDamage ? { customDamage: parsedDamage } : {}),
        ...(entry.kind === "armor" && parsedAc > 0
          ? { customArmorClass: parsedAc + (bonus ?? 0) }
          : {}),
      });
    }
  }

  return { gold, items };
}
