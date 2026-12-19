import { extractACFromEffect, extractDamageFromEffect } from "./item-icon";
import { normalizeItemClassification } from "./item-quality";
import type {
  CombatEquipSlot,
  IEquipment,
  IItem,
  InventoryData,
  ItemClassification,
  IWeapon,
} from "./types";

const WEAPON_ITEM_TYPES = new Set(["arma", "distancia"]);
const CONSUMABLE_ITEM_TYPES = new Set([
  "municao",
  "munição",
  "provisoes",
  "provisões",
  "consumivel",
  "consumível",
]);

export function hasTrackedUses(item: Pick<IItem, "usesMax">): boolean {
  return (
    item.usesMax !== undefined &&
    item.usesMax !== null &&
    Number.isFinite(Number(item.usesMax)) &&
    Number(item.usesMax) > 0
  );
}

export function getItemUsesState(
  item: Pick<IItem, "usesCurrent" | "usesMax">,
): { current: number; max: number } | null {
  if (!hasTrackedUses(item)) return null;
  const max = Math.max(1, Math.floor(Number(item.usesMax)));
  const rawCurrent =
    item.usesCurrent !== undefined &&
    item.usesCurrent !== null &&
    Number.isFinite(Number(item.usesCurrent))
      ? Math.floor(Number(item.usesCurrent))
      : max;
  const current = Math.max(0, Math.min(max, rawCurrent));
  return { current, max };
}

export function decrementItemUses(item: IItem): IItem {
  const state = getItemUsesState(item);
  if (!state || state.current <= 0) return item;
  return {
    ...item,
    usesMax: state.max,
    usesCurrent: state.current - 1,
  };
}

export function inferEquipSlot(
  item: Pick<
    IItem,
    | "itemType"
    | "customDamage"
    | "attackBonus"
    | "customArmorClass"
    | "usesMax"
    | "equipSlot"
  >,
): CombatEquipSlot {
  if (
    item.equipSlot === "weapon" ||
    item.equipSlot === "equipment" ||
    item.equipSlot === "consumable"
  ) {
    return item.equipSlot;
  }

  const normalizedType = item.itemType?.trim().toLowerCase() ?? "";
  if (CONSUMABLE_ITEM_TYPES.has(normalizedType)) {
    return "consumable";
  }

  if (WEAPON_ITEM_TYPES.has(normalizedType)) {
    return "weapon";
  }

  if (
    Boolean(item.customDamage?.trim()) ||
    (item.attackBonus !== undefined && item.attackBonus !== null)
  ) {
    return "weapon";
  }

  if (
    hasTrackedUses(item) &&
    (item.customArmorClass === undefined || item.customArmorClass === null)
  ) {
    return "consumable";
  }

  return "equipment";
}

function parseOptionalBth(
  raw: string | number | undefined,
): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function legacyEquipmentToItem(equipment: IEquipment): IItem {
  const normalizedQuality = normalizeItemClassification(
    equipment.classification,
  );
  return {
    id: equipment.id,
    name: equipment.name,
    qtd: 1,
    ev: Number(equipment.ev ?? 0),
    icon: equipment.icon || "",
    description: equipment.description || "",
    itemType: "armadura",
    customArmorClass: Number(equipment.ac ?? 0),
    ...(normalizedQuality ? { classification: normalizedQuality } : {}),
    equipped: true,
    equipSlot: "equipment",
  };
}

export function legacyWeaponToItem(weapon: IWeapon): IItem {
  const normalizedQuality = normalizeItemClassification(weapon.classification);
  return {
    id: weapon.id,
    name: weapon.name,
    qtd: 1,
    ev: Number(weapon.ev ?? 0),
    icon: weapon.icon || "",
    description: weapon.description || "",
    itemType: "arma",
    attackBonus: parseOptionalBth(weapon.bth),
    customDamage: weapon.dmg?.trim() || undefined,
    ...(normalizedQuality ? { classification: normalizedQuality } : {}),
    equipped: true,
    equipSlot: "weapon",
  };
}

/**
 * Para fichas de Personagem e NPC, migra armas e equipamentos legados
 * (`inventory.weapons[]` e `inventory.equipments[]`) para a lista unificada
 * `inventory.items[]` já marcados como equipados.
 * Fichas de Monstro mantêm `weapons[]` e `equipments[]` inalterados.
 */
export function normalizeInventoryForSheet(
  inventory: InventoryData,
  isMonster: boolean,
): { inventory: InventoryData; migrated: boolean } {
  const safeWeapons = (inventory.weapons || []).map((w) => ({
    ...w,
    ev: w.ev ?? 0,
  }));
  const safeEquipments = inventory.equipments || [];
  const safeItems = inventory.items || [];

  if (isMonster) {
    return {
      inventory: {
        weapons: safeWeapons,
        equipments: safeEquipments,
        items: safeItems,
      },
      migrated: false,
    };
  }

  if (safeWeapons.length === 0 && safeEquipments.length === 0) {
    return {
      inventory: {
        weapons: [],
        equipments: [],
        items: safeItems,
      },
      migrated: false,
    };
  }

  const existingIds = new Set(safeItems.map((item) => item.id));
  const migratedItems: IItem[] = [...safeItems];

  for (const eq of safeEquipments) {
    const converted = legacyEquipmentToItem(eq);
    if (existingIds.has(converted.id)) {
      converted.id = `migrated-eq-${converted.id}-${Math.random().toString(36).slice(2, 7)}`;
    }
    existingIds.add(converted.id);
    migratedItems.push(converted);
  }

  for (const weapon of safeWeapons) {
    const converted = legacyWeaponToItem(weapon);
    if (existingIds.has(converted.id)) {
      converted.id = `migrated-wp-${converted.id}-${Math.random().toString(36).slice(2, 7)}`;
    }
    existingIds.add(converted.id);
    migratedItems.push(converted);
  }

  return {
    inventory: {
      weapons: [],
      equipments: [],
      items: migratedItems,
    },
    migrated: true,
  };
}

export interface EncumbranceBreakdown {
  baseFromAttributes: number;
  strValue: number;
  strPrimaryBonus: number;
  conPrimaryBonus: number;
  equippedItemsBonus: number;
  manualBonus: number;
  rating: number;
  enc3x: number;
  equippedCapacityItems: Array<{ id: string; name: string; capacity: number }>;
}

export function calculateEquippedItemsCapacityBonus(items: IItem[]): number {
  const total = (items || []).reduce((sum, item) => {
    if (!item.equipped) return sum;
    if (item.capacity === undefined || item.capacity === null) return sum;
    const cap = Number(item.capacity);
    if (!Number.isFinite(cap) || cap === 0) return sum;
    return sum + cap;
  }, 0);

  return Number(total.toFixed(2));
}

export function calculateEncumbranceBreakdown(
  character: {
    attr: {
      str: { value: number; type: number };
      con: { value: number; type: number };
    };
    stats: { capacity: number };
  },
  items: IItem[],
): EncumbranceBreakdown {
  const strValue = Number(character.attr.str.value || 0);
  const strPrimaryBonus = character.attr.str.type === 1 ? 3 : 0;
  const conPrimaryBonus = character.attr.con.type === 1 ? 3 : 0;
  const baseFromAttributes = strValue + strPrimaryBonus + conPrimaryBonus;

  const equippedCapacityItems = (items || [])
    .filter(
      (item) =>
        Boolean(item.equipped) &&
        item.capacity !== undefined &&
        item.capacity !== null &&
        Number.isFinite(Number(item.capacity)) &&
        Number(item.capacity) !== 0,
    )
    .map((item) => ({
      id: item.id,
      name: item.name || "Item sem nome",
      capacity: Number(item.capacity),
    }));

  const equippedItemsBonus = calculateEquippedItemsCapacityBonus(items);
  const manualBonus = Number(character.stats.capacity || 0);
  const safeManualBonus = Number.isFinite(manualBonus) ? manualBonus : 0;

  const rating = Math.max(
    0,
    Number(
      (baseFromAttributes + equippedItemsBonus + safeManualBonus).toFixed(2),
    ),
  );
  const enc3x = Number((rating * 3).toFixed(2));

  return {
    baseFromAttributes,
    strValue,
    strPrimaryBonus,
    conPrimaryBonus,
    equippedItemsBonus,
    manualBonus: safeManualBonus,
    rating,
    enc3x,
    equippedCapacityItems,
  };
}

export function calculateTreasureTotalInGold(treasure: {
  platinum?: number;
  gold?: number;
  silver?: number;
  copper?: number;
}): number {
  const pl = Number(treasure.platinum || 0);
  const po = Number(treasure.gold || 0);
  const pp = Number(treasure.silver || 0);
  const pc = Number(treasure.copper || 0);
  const total = pl * 10 + po + pp * 0.1 + pc * 0.01;
  return Number.isFinite(total) ? Number(total.toFixed(2)) : 0;
}

export function formatGoldSummary(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function calculateInventoryEncumbranceTotal(
  inventory: InventoryData,
  treasure: {
    platinum: number;
    gold: number;
    silver: number;
    copper: number;
  },
): number {
  const itemsTotal = (inventory.items || []).reduce(
    (sum, item) => sum + Number(item.ev || 0) * Number(item.qtd || 1),
    0,
  );
  const equipmentsTotal = (inventory.equipments || []).reduce(
    (sum, eq) => sum + Number(eq.ev || 0),
    0,
  );
  const weaponsTotal = (inventory.weapons || []).reduce(
    (sum, wp) => sum + Number(wp.ev || 0),
    0,
  );
  const coinWeight =
    Math.floor((treasure.platinum || 0) / 160) +
    Math.floor((treasure.gold || 0) / 160) +
    Math.floor((treasure.silver || 0) / 160) +
    Math.floor((treasure.copper || 0) / 160);

  return Number(
    (itemsTotal + equipmentsTotal + weaponsTotal + coinWeight).toFixed(2),
  );
}

export function buildItemFromCatalogData(item: {
  id?: string;
  name: string;
  type?: string;
  effect?: string;
  obs?: string;
  ev?: number | null;
  gold?: number;
  image?: string;
  icon?: string;
  quantity?: number;
  attackBonus?: number;
  customDamage?: string;
  customArmorClass?: number;
  classification?: ItemClassification;
  equipSlot?: CombatEquipSlot;
  capacity?: number;
  usesCurrent?: number;
  usesMax?: number;
}): IItem {
  const parsedAc =
    item.customArmorClass !== undefined
      ? item.customArmorClass
      : extractACFromEffect(item.effect);
  const parsedDmg =
    item.customDamage !== undefined
      ? item.customDamage
      : extractDamageFromEffect(item.effect);
  const normalizedQuality = normalizeItemClassification(item.classification);

  const built: IItem = {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: item.name,
    qtd: Math.max(1, Number(item.quantity ?? 1)),
    description: item.effect || item.obs || "",
    ev: Number(item.ev ?? 0),
    icon: item.image || item.icon || "",
    itemType: item.type || "equipamento",
    gold: item.gold !== undefined ? Number(item.gold) : undefined,
    attackBonus: item.attackBonus,
    ...(parsedDmg ? { customDamage: parsedDmg } : {}),
    ...(parsedAc ? { customArmorClass: parsedAc } : {}),
    ...(normalizedQuality ? { classification: normalizedQuality } : {}),
    ...(item.capacity !== undefined && item.capacity !== null
      ? { capacity: Number(item.capacity) }
      : {}),
    ...(item.usesMax !== undefined && item.usesMax !== null
      ? {
          usesMax: Math.max(0, Math.floor(Number(item.usesMax))),
          usesCurrent:
            item.usesCurrent !== undefined && item.usesCurrent !== null
              ? Math.max(0, Math.floor(Number(item.usesCurrent)))
              : Math.max(0, Math.floor(Number(item.usesMax))),
        }
      : {}),
    equipped: false,
  };

  built.equipSlot = inferEquipSlot({
    ...built,
    equipSlot: item.equipSlot,
  });

  return built;
}
