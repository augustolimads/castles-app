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
const NON_CONSUMABLE_ITEM_TYPES = new Set([
  "arma",
  "distancia",
  "distância",
  "armadura",
  "escudo",
  "elmo",
  "alojamento",
  "estabulo",
  "estábulo",
  "transporte",
  "roupas",
  "montaria",
]);

function generateInventoryItemId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Extrai a quantidade de usos isolada entre parênteses no nome do item
 * (ex: "Flechas (12)", "Pregos, ferro (50)", "Vela (5)", "Caixa de fogo (10)"),
 * ignorando armas, armaduras, escudos, elmos e outros tipos não-consumíveis.
 */
export function detectConsumableUsesFromItem(
  item: Pick<IItem, "name" | "itemType" | "customDamage" | "customArmorClass">,
): number | null {
  const normalizedType = item.itemType?.trim().toLowerCase() ?? "";
  if (NON_CONSUMABLE_ITEM_TYPES.has(normalizedType)) {
    return null;
  }

  const isExplicitConsumableType = CONSUMABLE_ITEM_TYPES.has(normalizedType);
  if (!isExplicitConsumableType) {
    const hasArmorClass =
      item.customArmorClass !== undefined &&
      item.customArmorClass !== null &&
      Number(item.customArmorClass) > 0;
    if (hasArmorClass || Boolean(item.customDamage?.trim())) {
      return null;
    }
  }

  const match = (item.name || "").match(/\(\s*(\d+)\s*\)/);
  if (!match) return null;

  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export function applyAutoConsumableUses(item: IItem): {
  item: IItem;
  changed: boolean;
} {
  if (hasTrackedUses(item)) {
    return { item, changed: false };
  }

  const detectedUses = detectConsumableUsesFromItem(item);
  if (detectedUses === null) {
    return { item, changed: false };
  }

  const shouldSetConsumableSlot =
    !item.equipSlot || item.equipSlot === "equipment";

  return {
    item: {
      ...item,
      usesMax: detectedUses,
      usesCurrent: detectedUses,
      ...(shouldSetConsumableSlot ? { equipSlot: "consumable" as const } : {}),
    },
    changed: true,
  };
}

export function canStackBagItems(a: IItem, b: IItem): boolean {
  return (
    !a.equipped &&
    !b.equipped &&
    (a.name || "").trim().toLowerCase() ===
      (b.name || "").trim().toLowerCase() &&
    Number(a.ev || 0) === Number(b.ev || 0) &&
    (a.description || "").trim() === (b.description || "").trim() &&
    (a.attackBonus ?? null) === (b.attackBonus ?? null) &&
    (a.customDamage || "").trim() === (b.customDamage || "").trim() &&
    (a.customArmorClass ?? null) === (b.customArmorClass ?? null) &&
    (a.classification ?? null) === (b.classification ?? null) &&
    (a.capacity ?? null) === (b.capacity ?? null) &&
    (a.usesCurrent ?? null) === (b.usesCurrent ?? null) &&
    (a.usesMax ?? null) === (b.usesMax ?? null) &&
    (a.icon || "").trim() === (b.icon || "").trim()
  );
}

/**
 * Equipa 1 unidade de um item da mochila:
 * - Se qtd === 1, move o próprio item para Equipados (desaparece de Itens).
 * - Se qtd > 1, reduz qtd na mochila em 1 e cria um item equipado (qtd = 1).
 * - Se o item já estiver equipado e `targetSlot` for informado, apenas move de subseção.
 */
export function equipInventoryItem(
  items: IItem[],
  itemId: string,
  options?: {
    targetSlot?: CombatEquipSlot;
    overrides?: Partial<IItem>;
  },
): { items: IItem[]; equippedItem: IItem | null; split: boolean } {
  const index = items.findIndex((entry) => entry.id === itemId);
  if (index < 0) {
    return { items, equippedItem: null, split: false };
  }

  const base = items[index];
  const merged: IItem = options?.overrides
    ? { ...base, ...options.overrides, id: base.id }
    : base;
  const resolvedSlot = options?.targetSlot ?? inferEquipSlot(merged);

  if (base.equipped) {
    const updatedEquipped: IItem = {
      ...merged,
      equipped: true,
      equipSlot: resolvedSlot,
      qtd: Math.max(1, Number(merged.qtd || 1)),
    };
    const nextItems = items.map((entry, idx) =>
      idx === index ? updatedEquipped : entry,
    );
    return { items: nextItems, equippedItem: updatedEquipped, split: false };
  }

  const currentQtd = Math.max(1, Math.floor(Number(merged.qtd || 1)));
  if (currentQtd > 1) {
    const remainingBagItem: IItem = {
      ...merged,
      qtd: currentQtd - 1,
      equipped: false,
    };
    const newEquippedItem: IItem = {
      ...merged,
      id: generateInventoryItemId(),
      qtd: 1,
      equipped: true,
      equipSlot: resolvedSlot,
    };
    const nextItems = items.map((entry, idx) =>
      idx === index ? remainingBagItem : entry,
    );
    nextItems.push(newEquippedItem);
    return { items: nextItems, equippedItem: newEquippedItem, split: true };
  }

  const equippedSingle: IItem = {
    ...merged,
    qtd: 1,
    equipped: true,
    equipSlot: resolvedSlot,
  };
  const nextItems = items.map((entry, idx) =>
    idx === index ? equippedSingle : entry,
  );
  return { items: nextItems, equippedItem: equippedSingle, split: false };
}

/**
 * Desequipa um item e devolve para Itens (mochila).
 * Se já existir um item compatível na mochila, empilha somando a quantidade.
 */
export function unequipInventoryItem(
  items: IItem[],
  itemId: string,
  overrides?: Partial<IItem>,
): { items: IItem[]; targetItem: IItem | null; stacked: boolean } {
  const index = items.findIndex((entry) => entry.id === itemId);
  if (index < 0) {
    return { items, targetItem: null, stacked: false };
  }

  const base = items[index];
  const candidate: IItem = {
    ...base,
    ...(overrides ?? {}),
    id: base.id,
    equipped: false,
    qtd: Math.max(1, Math.floor(Number((overrides?.qtd ?? base.qtd) || 1))),
  };

  const stackIndex = items.findIndex(
    (entry, idx) => idx !== index && canStackBagItems(entry, candidate),
  );

  if (stackIndex >= 0) {
    const target = items[stackIndex];
    const stackedItem: IItem = {
      ...target,
      qtd: Math.max(1, Math.floor(Number(target.qtd || 1))) + candidate.qtd,
    };
    const nextItems = items
      .map((entry, idx) => (idx === stackIndex ? stackedItem : entry))
      .filter((_, idx) => idx !== index);
    return { items: nextItems, targetItem: stackedItem, stacked: true };
  }

  const nextItems = items.map((entry, idx) =>
    idx === index ? candidate : entry,
  );
  return { items: nextItems, targetItem: candidate, stacked: false };
}

/**
 * Adiciona um item na mochila empilhando caso já exista outro compatível não equipado.
 */
export function addOrStackBagItem(items: IItem[], newItem: IItem): IItem[] {
  const candidate: IItem = {
    ...newItem,
    equipped: false,
    qtd: Math.max(1, Math.floor(Number(newItem.qtd || 1))),
  };
  const stackIndex = items.findIndex((entry) =>
    canStackBagItems(entry, candidate),
  );
  if (stackIndex >= 0) {
    return items.map((entry, idx) =>
      idx === stackIndex
        ? {
            ...entry,
            qtd:
              Math.max(1, Math.floor(Number(entry.qtd || 1))) + candidate.qtd,
          }
        : entry,
    );
  }
  return [...items, candidate];
}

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

  let consumablesBackfilled = false;
  const backfilledItems = safeItems.map((entry) => {
    const res = applyAutoConsumableUses(entry);
    if (res.changed) consumablesBackfilled = true;
    return res.item;
  });

  if (safeWeapons.length === 0 && safeEquipments.length === 0) {
    return {
      inventory: {
        weapons: [],
        equipments: [],
        items: backfilledItems,
      },
      migrated: consumablesBackfilled,
    };
  }

  const existingIds = new Set(backfilledItems.map((item) => item.id));
  const migratedItems: IItem[] = [...backfilledItems];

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

export function calculateCoinsEv(
  treasure?: {
    platinum?: number;
    gold?: number;
    silver?: number;
    copper?: number;
  } | null,
): number {
  if (!treasure) return 0;
  return (
    Math.floor(Math.max(0, Number(treasure.platinum || 0)) / 160) +
    Math.floor(Math.max(0, Number(treasure.gold || 0)) / 160) +
    Math.floor(Math.max(0, Number(treasure.silver || 0)) / 160) +
    Math.floor(Math.max(0, Number(treasure.copper || 0)) / 160)
  );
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
  const coinWeight = calculateCoinsEv(treasure);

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

  const detectedUses =
    item.usesMax !== undefined && item.usesMax !== null
      ? null
      : detectConsumableUsesFromItem({
          name: item.name,
          itemType: item.type || "equipamento",
          customDamage: parsedDmg || undefined,
          customArmorClass: parsedAc > 0 ? parsedAc : undefined,
        });

  const resolvedUsesMax =
    item.usesMax !== undefined && item.usesMax !== null
      ? Math.max(0, Math.floor(Number(item.usesMax)))
      : detectedUses !== null
        ? detectedUses
        : undefined;

  const resolvedUsesCurrent =
    resolvedUsesMax !== undefined
      ? item.usesCurrent !== undefined && item.usesCurrent !== null
        ? Math.max(0, Math.floor(Number(item.usesCurrent)))
        : resolvedUsesMax
      : undefined;

  const built: IItem = {
    id: generateInventoryItemId(),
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
    ...(resolvedUsesMax !== undefined
      ? {
          usesMax: resolvedUsesMax,
          usesCurrent: resolvedUsesCurrent,
        }
      : {}),
    equipped: false,
  };

  built.equipSlot = inferEquipSlot({
    ...built,
    equipSlot:
      item.equipSlot ?? (detectedUses !== null ? "consumable" : undefined),
  });

  return built;
}
