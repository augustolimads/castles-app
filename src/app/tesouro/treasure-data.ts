// Tabelas oficiais de Tesouros baseadas em Castles & Crusades — Monstros & Tesouros (pp. 291–300)

export interface RangeEntry {
  min: number;
  max: number;
}

export function lookupRange<T extends RangeEntry>(
  table: readonly T[],
  roll: number,
): T {
  const clamped = Math.max(1, roll);
  return (
    table.find((entry) => clamped >= entry.min && clamped <= entry.max) ??
    table[table.length - 1]
  );
}

// =============================================================================
// TABELA 1.0: TESOUROS (p. 292)
// =============================================================================

export interface TreasureTypeConfig {
  type: number;
  gold: {
    chance: number;
    dice: number;
    sides: number;
    lairMultiplier: number;
  };
  gems: {
    chance: number;
    diceSides: number;
    bonus: number;
    rollPenalty: number; // Penalidade deduzida da rolagem d100 na Tabela 2.0
  };
  extraordinary: {
    chance: number;
    diceSides: number;
    bonus: number;
  };
  magic: {
    chance: number;
    diceSides: number; // 1 significa quantidade fixa = 1
    bonus: number;
    maxXP: number | null;
  };
}

export const TREASURE_TYPES: Record<number, TreasureTypeConfig> = {
  1: {
    type: 1,
    gold: { chance: 50, dice: 2, sides: 4, lairMultiplier: 10 },
    gems: { chance: 10, diceSides: 4, bonus: 0, rollPenalty: 10 },
    extraordinary: { chance: 10, diceSides: 2, bonus: 0 },
    magic: { chance: 5, diceSides: 1, bonus: 0, maxXP: 100 },
  },
  2: {
    type: 2,
    gold: { chance: 55, dice: 4, sides: 4, lairMultiplier: 10 },
    gems: { chance: 20, diceSides: 4, bonus: 1, rollPenalty: 8 },
    extraordinary: { chance: 20, diceSides: 2, bonus: 1 },
    magic: { chance: 10, diceSides: 1, bonus: 0, maxXP: 200 },
  },
  3: {
    type: 3,
    gold: { chance: 60, dice: 6, sides: 4, lairMultiplier: 10 },
    gems: { chance: 30, diceSides: 4, bonus: 2, rollPenalty: 6 },
    extraordinary: { chance: 30, diceSides: 2, bonus: 2 },
    magic: { chance: 15, diceSides: 1, bonus: 0, maxXP: 300 },
  },
  4: {
    type: 4,
    gold: { chance: 65, dice: 8, sides: 4, lairMultiplier: 10 },
    gems: { chance: 40, diceSides: 4, bonus: 3, rollPenalty: 4 },
    extraordinary: { chance: 40, diceSides: 2, bonus: 3 },
    magic: { chance: 20, diceSides: 1, bonus: 0, maxXP: 500 },
  },
  5: {
    type: 5,
    gold: { chance: 70, dice: 2, sides: 6, lairMultiplier: 50 },
    gems: { chance: 50, diceSides: 6, bonus: 2, rollPenalty: 2 },
    extraordinary: { chance: 50, diceSides: 4, bonus: 2 },
    magic: { chance: 30, diceSides: 2, bonus: 0, maxXP: 800 },
  },
  6: {
    type: 6,
    gold: { chance: 75, dice: 4, sides: 6, lairMultiplier: 50 },
    gems: { chance: 60, diceSides: 6, bonus: 3, rollPenalty: 0 },
    extraordinary: { chance: 60, diceSides: 4, bonus: 3 },
    magic: { chance: 40, diceSides: 2, bonus: 0, maxXP: 1300 },
  },
  7: {
    type: 7,
    gold: { chance: 80, dice: 6, sides: 6, lairMultiplier: 50 },
    gems: { chance: 70, diceSides: 6, bonus: 4, rollPenalty: 0 },
    extraordinary: { chance: 70, diceSides: 4, bonus: 4 },
    magic: { chance: 50, diceSides: 2, bonus: 0, maxXP: 2100 },
  },
  8: {
    type: 8,
    gold: { chance: 85, dice: 8, sides: 6, lairMultiplier: 50 },
    gems: { chance: 80, diceSides: 6, bonus: 5, rollPenalty: 0 },
    extraordinary: { chance: 80, diceSides: 4, bonus: 5 },
    magic: { chance: 60, diceSides: 2, bonus: 0, maxXP: 3400 },
  },
  9: {
    type: 9,
    gold: { chance: 90, dice: 2, sides: 8, lairMultiplier: 100 },
    gems: { chance: 90, diceSides: 8, bonus: 4, rollPenalty: 0 },
    extraordinary: { chance: 90, diceSides: 6, bonus: 4 },
    magic: { chance: 70, diceSides: 3, bonus: 0, maxXP: 5500 },
  },
  10: {
    type: 10,
    gold: { chance: 91, dice: 4, sides: 8, lairMultiplier: 100 },
    gems: { chance: 91, diceSides: 8, bonus: 5, rollPenalty: 0 },
    extraordinary: { chance: 91, diceSides: 6, bonus: 5 },
    magic: { chance: 80, diceSides: 3, bonus: 0, maxXP: null },
  },
  11: {
    type: 11,
    gold: { chance: 92, dice: 6, sides: 8, lairMultiplier: 100 },
    gems: { chance: 92, diceSides: 8, bonus: 6, rollPenalty: 0 },
    extraordinary: { chance: 92, diceSides: 6, bonus: 6 },
    magic: { chance: 90, diceSides: 3, bonus: 0, maxXP: null },
  },
  12: {
    type: 12,
    gold: { chance: 93, dice: 8, sides: 8, lairMultiplier: 100 },
    gems: { chance: 93, diceSides: 8, bonus: 7, rollPenalty: 0 },
    extraordinary: { chance: 93, diceSides: 6, bonus: 7 },
    magic: { chance: 92, diceSides: 3, bonus: 0, maxXP: null },
  },
  13: {
    type: 13,
    gold: { chance: 94, dice: 2, sides: 10, lairMultiplier: 200 },
    gems: { chance: 94, diceSides: 10, bonus: 6, rollPenalty: 0 },
    extraordinary: { chance: 94, diceSides: 8, bonus: 6 },
    magic: { chance: 94, diceSides: 4, bonus: 0, maxXP: null },
  },
  14: {
    type: 14,
    gold: { chance: 95, dice: 4, sides: 10, lairMultiplier: 200 },
    gems: { chance: 95, diceSides: 10, bonus: 7, rollPenalty: 0 },
    extraordinary: { chance: 95, diceSides: 8, bonus: 7 },
    magic: { chance: 96, diceSides: 4, bonus: 0, maxXP: null },
  },
  15: {
    type: 15,
    gold: { chance: 96, dice: 6, sides: 10, lairMultiplier: 200 },
    gems: { chance: 96, diceSides: 10, bonus: 8, rollPenalty: 0 },
    extraordinary: { chance: 96, diceSides: 8, bonus: 8 },
    magic: { chance: 98, diceSides: 4, bonus: 0, maxXP: null },
  },
  16: {
    type: 16,
    gold: { chance: 97, dice: 8, sides: 10, lairMultiplier: 200 },
    gems: { chance: 97, diceSides: 10, bonus: 9, rollPenalty: 0 },
    extraordinary: { chance: 97, diceSides: 8, bonus: 9 },
    magic: { chance: 99, diceSides: 4, bonus: 0, maxXP: null },
  },
  17: {
    type: 17,
    gold: { chance: 98, dice: 2, sides: 12, lairMultiplier: 400 },
    gems: { chance: 98, diceSides: 12, bonus: 8, rollPenalty: 0 },
    extraordinary: { chance: 98, diceSides: 10, bonus: 8 },
    magic: { chance: 100, diceSides: 6, bonus: 0, maxXP: null },
  },
  18: {
    type: 18,
    gold: { chance: 99, dice: 4, sides: 12, lairMultiplier: 400 },
    gems: { chance: 99, diceSides: 12, bonus: 9, rollPenalty: 0 },
    extraordinary: { chance: 99, diceSides: 10, bonus: 9 },
    magic: { chance: 100, diceSides: 6, bonus: 0, maxXP: null },
  },
};

// =============================================================================
// TABELA 2.0: GEMAS (p. 293)
// =============================================================================

export interface GemRangeEntry extends RangeEntry {
  gems: string[];
  value: number;
}

export const GEMS_TABLE: GemRangeEntry[] = [
  { min: 1, max: 10, gems: ["Âmbar", "Ágata", "Jade"], value: 5 },
  {
    min: 11,
    max: 20,
    gems: ["Opala comum", "Ágata-olho", "Malaquita"],
    value: 10,
  },
  {
    min: 21,
    max: 40,
    gems: ["Adularia", "Pérola", "Lápis-lazúli", "Olho de tigre"],
    value: 25,
  },
  {
    min: 41,
    max: 60,
    gems: ["Jaspe sanguíneo", "Ágata branca", "Safira azul violeta"],
    value: 50,
  },
  { min: 61, max: 75, gems: ["Adularia branca", "Opala nobre"], value: 100 },
  {
    min: 76,
    max: 85,
    gems: ["Nefrita verde", "Peridoto", "Ametista"],
    value: 250,
  },
  {
    min: 86,
    max: 90,
    gems: ["Granada violeta ou verde", "Opala de fogo", "Topázio"],
    value: 500,
  },
  {
    min: 91,
    max: 94,
    gems: ["Esmeralda", "Opala negra", "Turmalina"],
    value: 1000,
  },
  {
    min: 95,
    max: 98,
    gems: ["Rubi estrela", "Jade", "Safira (exceto azul)"],
    value: 2500,
  },
  {
    min: 99,
    max: 100,
    gems: ["Diamante", "Rubi vermelho sangue", "Safira azul"],
    value: 5000,
  },
];

// =============================================================================
// TABELA 3.0–3.6: ITENS EXTRAORDINÁRIOS (pp. 293–294)
// =============================================================================

export type ExtraordinarySubtableId = "3.1" | "3.2" | "3.3" | "3.4" | "3.5";

export interface ExtraordinaryRefEntry extends RangeEntry {
  subtable: ExtraordinarySubtableId;
  label: string;
}

export const EXTRAORDINARY_REFERENCE_TABLE: ExtraordinaryRefEntry[] = [
  { min: 1, max: 4, subtable: "3.1", label: "3.1 Armas Obra Prima" },
  { min: 5, max: 8, subtable: "3.2", label: "3.2 Joias" },
  {
    min: 9,
    max: 12,
    subtable: "3.3",
    label: "3.3 Itens Vestidos e Cerimoniais",
  },
  { min: 13, max: 16, subtable: "3.4", label: "3.4 Itens Artesanais" },
  { min: 17, max: 20, subtable: "3.5", label: "3.5 Antiguidades" },
];

export type ExtraordinaryValueSpec =
  | { kind: "fixed"; value: number; currency?: "po" | "pp" }
  | { kind: "variable"; note?: string }
  | { kind: "material" } // Consulte a tabela 3.6
  | {
      kind: "dice";
      dice: number;
      sides: number;
      multiplier?: number;
      note?: string;
    };

export interface ExtraordinaryItemEntry extends RangeEntry {
  name: string;
  valueSpec: ExtraordinaryValueSpec;
  note?: string;
}

// TABELA 3.1: ARMAS OBRA PRIMA (p. 293)
export const MASTERWORK_WEAPONS_TABLE: ExtraordinaryItemEntry[] = [
  {
    min: 1,
    max: 5,
    name: "10 Flechas (obra prima)",
    valueSpec: { kind: "fixed", value: 1, currency: "po" },
    note: "Tipo à escolha do GC",
  },
  {
    min: 6,
    max: 10,
    name: "Machado de Batalha (obra prima)",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  {
    min: 11,
    max: 15,
    name: "10 Virotes (obra prima)",
    valueSpec: { kind: "fixed", value: 12, currency: "pp" },
    note: "Tipo à escolha do GC",
  },
  {
    min: 16,
    max: 20,
    name: "Arco (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 21,
    max: 25,
    name: "Besta (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 26,
    max: 30,
    name: "Adaga (obra prima)",
    valueSpec: { kind: "fixed", value: 20, currency: "po" },
  },
  {
    min: 31,
    max: 35,
    name: "Dardo (obra prima)",
    valueSpec: { kind: "fixed", value: 5, currency: "po" },
  },
  {
    min: 36,
    max: 40,
    name: "Mangual (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 41,
    max: 45,
    name: "Alabarda (obra prima)",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  {
    min: 46,
    max: 50,
    name: "Martelo (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 51,
    max: 55,
    name: "Machado de mão (obra prima)",
    valueSpec: { kind: "fixed", value: 40, currency: "po" },
  },
  {
    min: 56,
    max: 60,
    name: "Azagaia (obra prima)",
    valueSpec: { kind: "fixed", value: 10, currency: "po" },
  },
  {
    min: 61,
    max: 65,
    name: "Lança leve/pesada (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 66,
    max: 70,
    name: "Maça (obra prima)",
    valueSpec: { kind: "variable", note: "Valor à escolha do GC" },
  },
  {
    min: 71,
    max: 75,
    name: "Maça Estrela (obra prima)",
    valueSpec: { kind: "fixed", value: 80, currency: "po" },
  },
  {
    min: 76,
    max: 80,
    name: "Cimitarra (obra prima)",
    valueSpec: { kind: "fixed", value: 150, currency: "po" },
  },
  {
    min: 81,
    max: 85,
    name: "Lança (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 86,
    max: 90,
    name: "Espada (obra prima)",
    valueSpec: { kind: "variable", note: "Tipo e valor à escolha do GC" },
  },
  {
    min: 91,
    max: 95,
    name: "Tridente (obra prima)",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  {
    min: 96,
    max: 100,
    name: "Machado de duas mãos (obra prima)",
    valueSpec: { kind: "fixed", value: 300, currency: "po" },
  },
];

// TABELA 3.2: JOIAS (p. 293)
export const JEWELRY_TABLE: ExtraordinaryItemEntry[] = [
  { min: 1, max: 5, name: "Tornozeleira", valueSpec: { kind: "material" } },
  { min: 6, max: 10, name: "Braçadeira", valueSpec: { kind: "material" } },
  { min: 11, max: 15, name: "Cinto", valueSpec: { kind: "material" } },
  { min: 16, max: 20, name: "Bracelete", valueSpec: { kind: "material" } },
  { min: 21, max: 25, name: "Broche", valueSpec: { kind: "material" } },
  { min: 26, max: 30, name: "Fivela", valueSpec: { kind: "material" } },
  {
    min: 31,
    max: 35,
    name: "Botões",
    valueSpec: { kind: "material" },
    note: "2–4 botões encontrados (ou 1 PO cada para botões simples)",
  },
  { min: 36, max: 40, name: "Colar Rígido", valueSpec: { kind: "material" } },
  { min: 41, max: 45, name: "Gargantilha", valueSpec: { kind: "material" } },
  { min: 46, max: 50, name: "Brincos", valueSpec: { kind: "material" } },
  { min: 51, max: 55, name: "Relicário", valueSpec: { kind: "material" } },
  { min: 56, max: 60, name: "Medalhão", valueSpec: { kind: "material" } },
  { min: 61, max: 65, name: "Colar", valueSpec: { kind: "material" } },
  { min: 66, max: 70, name: "Pingente", valueSpec: { kind: "material" } },
  { min: 71, max: 75, name: "Anel", valueSpec: { kind: "material" } },
  {
    min: 76,
    max: 80,
    name: "Brinco de pedra",
    valueSpec: { kind: "material" },
  },
  { min: 81, max: 85, name: "Tiara", valueSpec: { kind: "material" } },
  {
    min: 86,
    max: 90,
    name: "Anel de dedo do pé",
    valueSpec: { kind: "material" },
  },
  { min: 91, max: 95, name: "Torque", valueSpec: { kind: "material" } },
  {
    min: 96,
    max: 100,
    name: "Cinto de corrente",
    valueSpec: { kind: "material" },
  },
];

// TABELA 3.3: ITENS VESTIDOS E CERIMONIAIS (p. 293)
export const WORN_CEREMONIAL_TABLE: ExtraordinaryItemEntry[] = [
  { min: 1, max: 5, name: "Grinalda", valueSpec: { kind: "material" } },
  { min: 6, max: 10, name: "Coroa", valueSpec: { kind: "material" } },
  { min: 11, max: 15, name: "Orbe", valueSpec: { kind: "material" } },
  { min: 16, max: 20, name: "Cetro", valueSpec: { kind: "material" } },
  { min: 21, max: 25, name: "Anel de sinete", valueSpec: { kind: "material" } },
  {
    min: 26,
    max: 30,
    name: "Símbolo Sagrado",
    valueSpec: { kind: "material" },
  },
  { min: 31, max: 35, name: "Água Benta", valueSpec: { kind: "material" } },
  { min: 36, max: 40, name: "Ídolo", valueSpec: { kind: "material" } },
  {
    min: 41,
    max: 45,
    name: "Relíquia",
    valueSpec: { kind: "material" },
    note: "Ossos de santos, estátuas iconográficas ou objeto sagrado",
  },
  { min: 46, max: 50, name: "Pedras rúnicas", valueSpec: { kind: "material" } },
  {
    min: 51,
    max: 55,
    name: "Casaco de pele",
    valueSpec: { kind: "dice", dice: 2, sides: 10 },
  },
  {
    min: 56,
    max: 60,
    name: "Cilício",
    valueSpec: { kind: "dice", dice: 1, sides: 10 },
  },
  {
    min: 61,
    max: 65,
    name: "Colete de couro",
    valueSpec: { kind: "dice", dice: 2, sides: 10 },
  },
  {
    min: 66,
    max: 70,
    name: "Capa encerada",
    valueSpec: { kind: "dice", dice: 2, sides: 10 },
  },
  {
    min: 71,
    max: 75,
    name: "Vestido de Seda",
    valueSpec: { kind: "dice", dice: 5, sides: 10 },
  },
  {
    min: 76,
    max: 80,
    name: "Vestido",
    valueSpec: { kind: "dice", dice: 1, sides: 10 },
  },
  {
    min: 81,
    max: 85,
    name: "Gorro",
    valueSpec: { kind: "dice", dice: 1, sides: 4 },
  },
  {
    min: 86,
    max: 90,
    name: "Manto curto",
    valueSpec: { kind: "dice", dice: 1, sides: 4 },
  },
  {
    min: 91,
    max: 95,
    name: "Sobreveste",
    valueSpec: { kind: "dice", dice: 3, sides: 10 },
  },
  {
    min: 96,
    max: 100,
    name: "Tabardo",
    valueSpec: { kind: "dice", dice: 2, sides: 10 },
  },
];

// TABELA 3.4: ITENS ARTESANAIS (p. 294)
export const HANDCRAFTED_ITEMS_TABLE: ExtraordinaryItemEntry[] = [
  {
    min: 1,
    max: 5,
    name: "Gaiola de Pássaro de Madeira",
    valueSpec: { kind: "fixed", value: 20, currency: "po" },
  },
  {
    min: 6,
    max: 10,
    name: "Cachimbo de Marfim",
    valueSpec: { kind: "fixed", value: 50, currency: "po" },
  },
  {
    min: 11,
    max: 15,
    name: "Papel, Tinta e Pena",
    valueSpec: { kind: "fixed", value: 15, currency: "po" },
    note: "Vem em um tubo ou caixa",
  },
  {
    min: 16,
    max: 20,
    name: "Caixa de rapé de prata",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  {
    min: 21,
    max: 25,
    name: "Brinquedo Mecânico",
    valueSpec: { kind: "dice", dice: 2, sides: 10 },
  },
  {
    min: 26,
    max: 30,
    name: "Louça Fina",
    valueSpec: {
      kind: "dice",
      dice: 2,
      sides: 6,
      multiplier: 10,
      note: "Conjunto com 1d12 peças (valor por conjunto)",
    },
  },
  {
    min: 31,
    max: 35,
    name: "Vaso de Cristal",
    valueSpec: { kind: "dice", dice: 10, sides: 10 },
  },
  {
    min: 36,
    max: 40,
    name: "Cálice de Peltre",
    valueSpec: { kind: "fixed", value: 2, currency: "po" },
  },
  {
    min: 41,
    max: 45,
    name: "Travessa banhada a prata",
    valueSpec: { kind: "fixed", value: 4, currency: "po" },
  },
  {
    min: 46,
    max: 50,
    name: "Cabaça de Madeira",
    valueSpec: { kind: "fixed", value: 1, currency: "po" },
  },
  { min: 51, max: 55, name: "Harpa Dourada", valueSpec: { kind: "material" } },
  { min: 56, max: 60, name: "Trompa de caça", valueSpec: { kind: "material" } },
  {
    min: 61,
    max: 65,
    name: "Alaúde de Vaughn",
    valueSpec: { kind: "fixed", value: 120, currency: "po" },
  },
  {
    min: 66,
    max: 70,
    name: "Bandolim élfico",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  {
    min: 71,
    max: 75,
    name: "Flautas de Garra de Dragão",
    valueSpec: { kind: "fixed", value: 500, currency: "po" },
  },
  {
    min: 76,
    max: 80,
    name: "Pele de Animal (curtida)",
    valueSpec: {
      kind: "variable",
      note: "10 a 1.000 PO, conforme local e raridade",
    },
  },
  {
    min: 81,
    max: 85,
    name: "Ovo decorativo",
    valueSpec: { kind: "fixed", value: 100, currency: "po" },
  },
  { min: 86, max: 90, name: "Estátua", valueSpec: { kind: "material" } },
  {
    min: 91,
    max: 95,
    name: "Madeira esculpida",
    valueSpec: { kind: "material" },
  },
  {
    min: 96,
    max: 100,
    name: "Estatueta em miniatura",
    valueSpec: { kind: "material" },
  },
];

// TABELA 3.5: ANTIGUIDADES (p. 294)
export const ANTIQUES_TABLE: ExtraordinaryItemEntry[] = [
  {
    min: 1,
    max: 5,
    name: "Livro(s)",
    valueSpec: { kind: "dice", dice: 10, sides: 10 },
    note: "Histórias, referências geográficas, mapas ou cartas náuticas",
  },
  {
    min: 6,
    max: 10,
    name: "Carta(s)",
    valueSpec: { kind: "dice", dice: 5, sides: 10 },
    note: "Referências geográficas ou cartas náuticas",
  },
  {
    min: 11,
    max: 15,
    name: "Mapa",
    valueSpec: { kind: "dice", dice: 5, sides: 10 },
    note: "Pode incluir mapa do tesouro ou carta náutica",
  },
  {
    min: 16,
    max: 20,
    name: "Pergaminho antigo",
    valueSpec: { kind: "dice", dice: 10, sides: 10 },
  },
  {
    min: 21,
    max: 25,
    name: "Tabuleta de Pedra",
    valueSpec: { kind: "dice", dice: 10, sides: 10, multiplier: 10 },
  },
  {
    min: 26,
    max: 30,
    name: "Estandarte",
    valueSpec: { kind: "fixed", value: 250, currency: "po" },
  },
  {
    min: 31,
    max: 35,
    name: "Pintura",
    valueSpec: { kind: "dice", dice: 10, sides: 10, multiplier: 10 },
  },
  {
    min: 36,
    max: 40,
    name: "Tapete",
    valueSpec: { kind: "dice", dice: 10, sides: 10 },
  },
  {
    min: 41,
    max: 45,
    name: "Tapeçaria",
    valueSpec: { kind: "dice", dice: 10, sides: 10, multiplier: 100 },
  },
  {
    min: 46,
    max: 50,
    name: "Troféu",
    valueSpec: { kind: "dice", dice: 10, sides: 10 },
  },
  { min: 51, max: 55, name: "Braseiro", valueSpec: { kind: "material" } },
  { min: 56, max: 60, name: "Candelabro", valueSpec: { kind: "material" } },
  { min: 61, max: 65, name: "Cofre", valueSpec: { kind: "material" } },
  { min: 66, max: 70, name: "Espelho", valueSpec: { kind: "material" } },
  { min: 71, max: 75, name: "Urna", valueSpec: { kind: "material" } },
  {
    min: 76,
    max: 80,
    name: "Máscara mortuária",
    valueSpec: { kind: "material" },
  },
  { min: 81, max: 85, name: "Ampulheta", valueSpec: { kind: "material" } },
  {
    min: 86,
    max: 90,
    name: "Caixa de música",
    valueSpec: { kind: "material" },
  },
  {
    min: 91,
    max: 95,
    name: "Vinho",
    valueSpec: { kind: "dice", dice: 2, sides: 10, multiplier: 10 },
  },
  {
    min: 96,
    max: 100,
    name: "Falanges de troll",
    valueSpec: { kind: "material" },
  },
];

// TABELA 3.6: MATERIAL UTILIZADO (p. 294)
export interface MaterialEntry extends RangeEntry {
  material: string;
  value: number;
}

export const MATERIAL_USED_TABLE: MaterialEntry[] = [
  { min: 1, max: 2, material: "Argila", value: 10 },
  { min: 3, max: 8, material: "Madeira", value: 50 },
  { min: 9, max: 11, material: "Madeira com detalhes em prata", value: 100 },
  { min: 12, max: 13, material: "Madeira com detalhes em ouro", value: 250 },
  { min: 14, max: 14, material: "Madeira com pedras preciosas", value: 500 },
  { min: 15, max: 19, material: "Pedra", value: 100 },
  { min: 20, max: 23, material: "Pedra com pedras preciosas", value: 500 },
  { min: 24, max: 24, material: "Osso com joias", value: 1000 },
  { min: 25, max: 34, material: "Prata", value: 250 },
  { min: 35, max: 39, material: "Prata com ouro", value: 500 },
  { min: 40, max: 44, material: "Prata com platina", value: 750 },
  { min: 45, max: 50, material: "Prata com pedras preciosas", value: 1250 },
  { min: 51, max: 53, material: "Marfim", value: 500 },
  { min: 54, max: 56, material: "Marfim com prata", value: 750 },
  { min: 57, max: 58, material: "Marfim com ouro", value: 1000 },
  { min: 59, max: 60, material: "Marfim com pedras preciosas", value: 3000 },
  { min: 61, max: 63, material: "Jade", value: 750 },
  { min: 64, max: 67, material: "Jade com marfim", value: 1000 },
  { min: 68, max: 70, material: "Jade com prata ou ouro", value: 1250 },
  { min: 71, max: 72, material: "Jade com platina", value: 2000 },
  { min: 73, max: 74, material: "Jade com pedras preciosas", value: 5000 },
  { min: 75, max: 86, material: "Ouro", value: 1000 },
  { min: 87, max: 89, material: "Ouro com platina", value: 3500 },
  { min: 90, max: 93, material: "Ouro com pedras preciosas", value: 7500 },
  { min: 94, max: 96, material: "Platina", value: 10000 },
  { min: 97, max: 98, material: "Platina com pedras preciosas", value: 15000 },
  { min: 99, max: 99, material: "Platina com mitral", value: 20000 },
  { min: 100, max: 100, material: "Mitral", value: 50000 },
];

// =============================================================================
// TABELA 4.0–4.9: ITENS MÁGICOS (pp. 294–300)
// =============================================================================

export type MagicSubtableId =
  | "4.1"
  | "4.2"
  | "4.3"
  | "4.4"
  | "4.5"
  | "4.6"
  | "4.7"
  | "4.8"
  | "4.9";

export interface MagicRefEntry extends RangeEntry {
  subtable: MagicSubtableId;
  label: string;
}

// TABELA 4.0: GERAÇÃO DE ITENS MÁGICOS (p. 294)
export const MAGIC_REFERENCE_TABLE: MagicRefEntry[] = [
  { min: 1, max: 15, subtable: "4.1", label: "4.1 Poções" },
  { min: 16, max: 30, subtable: "4.2", label: "4.2 Pergaminhos" },
  { min: 31, max: 45, subtable: "4.3", label: "4.3 Armas" },
  { min: 46, max: 60, subtable: "4.4", label: "4.4 Armadura e Escudos" },
  { min: 61, max: 80, subtable: "4.5", label: "4.5 Itens Mágicos Diversos" },
  { min: 81, max: 90, subtable: "4.6", label: "4.6 Anéis" },
  {
    min: 91,
    max: 97,
    subtable: "4.7",
    label: "4.7 Cetros, Cajados e Varinhas",
  },
  { min: 98, max: 99, subtable: "4.8", label: "4.8 Itens Amaldiçoados" },
  { min: 100, max: 100, subtable: "4.9", label: "4.9 Artefatos" },
];

export interface MagicTableEntry extends RangeEntry {
  name: string;
  value: number | string;
  xp: number | string;
  minXP?: number; // Menor XP possível para checagem contra limite da Tabela 1.0
  note?: string;
}

// TABELA 4.1: POÇÕES (p. 295)
export const POTIONS_TABLE: MagicTableEntry[] = [
  { min: 1, max: 3, name: "Poção de Auxílio", value: 400, xp: 200 },
  { min: 4, max: 6, name: "Óleo de Abençoar", value: 300, xp: 100 },
  { min: 7, max: 9, name: "Poção de Borrão", value: 400, xp: 200 },
  {
    min: 10,
    max: 12,
    name: "Poção de Clariaudiência/Clarividência",
    value: 500,
    xp: 300,
  },
  { min: 13, max: 15, name: "Poção de Retardar Toxina", value: 400, xp: 200 },
  {
    min: 16,
    max: 18,
    name: "Poção de Resistir ao Frio/Calor",
    value: 300,
    xp: 100,
  },
  { min: 19, max: 21, name: "Poção de Voar", value: 500, xp: 300 },
  { min: 22, max: 24, name: "Poção de Forma Gasosa", value: 500, xp: 300 },
  { min: 25, max: 27, name: "Poção de Força do Gigante", value: 700, xp: 500 },
  { min: 28, max: 30, name: "Poção de Acelerar", value: 500, xp: 300 },
  { min: 31, max: 33, name: "Poção de Curar", value: 800, xp: 600 },
  {
    min: 34,
    max: 36,
    name: "Poção de Curar Ferimentos Críticos",
    value: 500,
    xp: 300,
  },
  {
    min: 37,
    max: 39,
    name: "Poção de Curar Ferimentos Leves",
    value: 300,
    xp: 100,
  },
  {
    min: 40,
    max: 42,
    name: "Poção de Curar Ferimentos Graves",
    value: 700,
    xp: 500,
  },
  {
    min: 43,
    max: 45,
    name: "Invisibilidade (poção ou óleo)",
    value: 400,
    xp: 200,
  },
  { min: 46, max: 48, name: "Levitar (poção ou óleo)", value: 400, xp: 200 },
  {
    min: 49,
    max: 51,
    name: "Poção de Neutralizar Toxinas",
    value: 600,
    xp: 400,
  },
  { min: 52, max: 54, name: "Poção de Não Detecção", value: 500, xp: 300 },
  {
    min: 55,
    max: 57,
    name: "Poção de Passo da Trilha Selvagem",
    value: 300,
    xp: 100,
  },
  {
    min: 58,
    max: 60,
    name: "Poção de Proteção contra Disposição",
    value: 300,
    xp: 100,
  },
  {
    min: 61,
    max: 63,
    name: "Poção de Proteção contra Projéteis Normais",
    value: 500,
    xp: 300,
  },
  { min: 64, max: 66, name: "Poção de Remover Maldição", value: 500, xp: 300 },
  {
    min: 67,
    max: 70,
    name: "Poção de Remover Enfermidades",
    value: 500,
    xp: 300,
  },
  { min: 71, max: 72, name: "Poção de Restauração", value: 700, xp: 400 },
  {
    min: 73,
    max: 75,
    name: "Poção de Restaurar Movimento",
    value: 400,
    xp: 200,
  },
  {
    min: 76,
    max: 78,
    name: "Poção de Restaurar Visão e Audição",
    value: 500,
    xp: 300,
  },
  { min: 79, max: 81, name: "Poção de Santuário", value: 300, xp: 100 },
  {
    min: 82,
    max: 84,
    name: "Poção de Escudo Divino (+2)",
    value: 300,
    xp: 100,
  },
  { min: 85, max: 87, name: "Poção de Passo da Aranha", value: 300, xp: 100 },
  { min: 88, max: 90, name: "Poção de Línguas", value: 500, xp: 300 },
  {
    min: 91,
    max: 93,
    name: "Poção de Respiração na Água",
    value: 500,
    xp: 300,
  },
  { min: 94, max: 96, name: "Poção de Caminhar na Água", value: 900, xp: 700 },
  { min: 97, max: 99, name: "Poção da Juventude", value: 12000, xp: 1500 },
  {
    min: 100,
    max: 100,
    name: "Poção de Prender Entidade",
    value: 1100,
    xp: 900,
  },
];

// TABELA 4.2: PERGAMINHOS (p. 295)
export const SCROLLS_TABLE: MagicTableEntry[] = [
  {
    min: 1,
    max: 8,
    name: "Pergaminho: 1 Nível de Feitiço",
    value: 300,
    xp: 100,
  },
  {
    min: 9,
    max: 16,
    name: "Pergaminho: 2 Níveis de Feitiço",
    value: 400,
    xp: 200,
  },
  {
    min: 17,
    max: 24,
    name: "Pergaminho: 3 Níveis de Feitiço",
    value: 500,
    xp: 300,
  },
  {
    min: 25,
    max: 32,
    name: "Pergaminho: 4 Níveis de Feitiço",
    value: 600,
    xp: 400,
  },
  {
    min: 33,
    max: 40,
    name: "Pergaminho: 5 Níveis de Feitiço",
    value: 700,
    xp: 500,
  },
  {
    min: 41,
    max: 45,
    name: "Pergaminho: 6 Níveis de Feitiço",
    value: 800,
    xp: 600,
  },
  {
    min: 46,
    max: 50,
    name: "Pergaminho: 7 Níveis de Feitiço",
    value: 900,
    xp: 700,
  },
  {
    min: 51,
    max: 55,
    name: "Pergaminho: 8 Níveis de Feitiço",
    value: 1000,
    xp: 800,
  },
  {
    min: 56,
    max: 60,
    name: "Pergaminho: 9 Níveis de Feitiço",
    value: 1100,
    xp: 900,
  },
  {
    min: 61,
    max: 65,
    name: "Pergaminho: 10 Níveis de Feitiço",
    value: 1200,
    xp: 1000,
  },
  {
    min: 66,
    max: 68,
    name: "Pergaminho: 11 Níveis de Feitiço",
    value: 1300,
    xp: 1100,
  },
  {
    min: 69,
    max: 71,
    name: "Pergaminho: 12 Níveis de Feitiço",
    value: 1400,
    xp: 1200,
  },
  {
    min: 72,
    max: 74,
    name: "Pergaminho: 13 Níveis de Feitiço",
    value: 1500,
    xp: 1300,
  },
  {
    min: 75,
    max: 80,
    name: "Pergaminho: 14 Níveis de Feitiço",
    value: 1700,
    xp: 1500,
  },
  {
    min: 81,
    max: 82,
    name: "Pergaminho: Teletransporte Preciso",
    value: 900,
    xp: 700,
  },
  { min: 83, max: 84, name: "Pergaminho: Símbolo", value: 1000, xp: 800 },
  {
    min: 85,
    max: 86,
    name: "Pergaminho: Prender Entidade",
    value: 1100,
    xp: 900,
  },
  {
    min: 87,
    max: 88,
    name: "Pergaminho: Controle do Tempo",
    value: 1100,
    xp: 900,
  },
  {
    min: 89,
    max: 90,
    name: "Pergaminho: Ressurreição Sem Erro",
    value: 1100,
    xp: 900,
  },
  {
    min: 91,
    max: 92,
    name: "Pergaminho: Curar em Área",
    value: 1000,
    xp: 800,
  },
  { min: 93, max: 94, name: "Pergaminho: Portal", value: 1100, xp: 900 },
  {
    min: 95,
    max: 96,
    name: "Pergaminho: Criar Mortos-Vivos Extraordinários",
    value: 1000,
    xp: 800,
  },
  { min: 97, max: 98, name: "Pergaminho: Metamorfose", value: 1100, xp: 900 },
  { min: 99, max: 100, name: "Pergaminho: Clone", value: 1100, xp: 900 },
];

// TABELA 4.3: ARMAS (p. 295)
export interface WeaponCategoryEntry extends RangeEntry {
  subtable: "4.3A" | "4.3C" | "4.3D" | "4.3E";
  label: string;
}

export const WEAPON_CATEGORIES_TABLE: WeaponCategoryEntry[] = [
  { min: 1, max: 40, subtable: "4.3A", label: "4.3A Espadas" },
  { min: 41, max: 50, subtable: "4.3C", label: "4.3C Espadas Especiais" },
  { min: 51, max: 90, subtable: "4.3D", label: "4.3D Armas Diversas" },
  { min: 91, max: 100, subtable: "4.3E", label: "4.3E Armas Especiais" },
];

// TABELA 4.3A: ESPADAS (p. 295)
export interface SimpleNameEntry extends RangeEntry {
  name: string;
}

export const SWORDS_TABLE: SimpleNameEntry[] = [
  { min: 1, max: 10, name: "Espada Bastarda" },
  { min: 11, max: 30, name: "Espada Larga / Falcione" },
  { min: 31, max: 50, name: "Espada Curta / Cimitarra / Rapieira" },
  { min: 51, max: 90, name: "Espada Longa" },
  { min: 91, max: 100, name: "Espada de Duas Mãos" },
];

// TABELA 4.3B: BÔNUS DA ARMA (p. 296)
export interface BonusEntry extends RangeEntry {
  bonus: string;
  value: number;
  xp: number;
}

export const WEAPON_BONUS_TABLE: BonusEntry[] = [
  { min: 1, max: 45, bonus: "+1", value: 1000, xp: 250 },
  { min: 46, max: 75, bonus: "+2", value: 4000, xp: 750 },
  { min: 76, max: 90, bonus: "+3", value: 9000, xp: 1200 },
  { min: 91, max: 98, bonus: "+4", value: 16000, xp: 1750 },
  { min: 99, max: 100, bonus: "+5", value: 25000, xp: 2500 },
];

// TABELA 4.3C: ESPADAS ESPECIAIS (p. 296)
export const SPECIAL_SWORDS_TABLE: MagicTableEntry[] = [
  { min: 1, max: 8, name: "Espada da Perdição", value: 13500, xp: 4500 },
  { min: 9, max: 16, name: "Espada Dançarina", value: 12500, xp: 4100 },
  { min: 17, max: 24, name: "Espada Defensora", value: 24500, xp: 8100 },
  { min: 25, max: 32, name: "Matadora de Dragões", value: 29000, xp: 7250 },
  { min: 33, max: 36, name: "Espada Gume-de-Pena", value: 31750, xp: 15000 },
  { min: 37, max: 44, name: "Espada Flamejante", value: 7750, xp: 2000 },
  { min: 45, max: 52, name: "Chama Gélida", value: 13725, xp: 3000 },
  { min: 53, max: 56, name: "Vingadora Sagrada", value: 55000, xp: 27000 },
  { min: 57, max: 60, name: "Espada Ceifadora", value: 17000, xp: 5600 },
  { min: 61, max: 68, name: "Lâmina da Sorte", value: 21500, xp: 7100 },
  { min: 69, max: 72, name: "Ladra de Nove Vidas", value: 8500, xp: 2800 },
  { min: 73, max: 80, name: "Espada Perfurante", value: 12000, xp: 3000 },
  { min: 81, max: 88, name: "Espada da Ferroada", value: 16000, xp: 5300 },
  { min: 89, max: 96, name: "Lâmina Silvestre", value: 10000, xp: 3000 },
  { min: 97, max: 100, name: "Espada Vorpal", value: 38750, xp: 19000 },
];

// TABELA 4.3D: ARMAS DIVERSAS (p. 296)
export const MISC_WEAPONS_TABLE: SimpleNameEntry[] = [
  { min: 1, max: 2, name: "10 Flechas" },
  { min: 3, max: 8, name: "Machado de Batalha" },
  { min: 9, max: 12, name: "Machado de Mão / Arremesso" },
  { min: 13, max: 16, name: "Machado de Duas Mãos" },
  { min: 17, max: 20, name: "Bardiche" },
  { min: 21, max: 24, name: "10 Virotes" },
  { min: 25, max: 28, name: "Arco" },
  { min: 29, max: 32, name: "Clava" },
  { min: 33, max: 36, name: "Besta" },
  { min: 37, max: 40, name: "Picareta de Guerra" },
  { min: 41, max: 44, name: "Adaga" },
  { min: 45, max: 48, name: "Lança de Mão" },
  { min: 49, max: 52, name: "Mangual" },
  { min: 53, max: 56, name: "Alabarda" },
  { min: 57, max: 60, name: "Martelo" },
  { min: 61, max: 64, name: "Azagaia" },
  { min: 65, max: 68, name: "Lança leve/pesada" },
  { min: 69, max: 72, name: "Maça" },
  { min: 73, max: 76, name: "Maça Estrela" },
  { min: 77, max: 80, name: "Arma de Haste" },
  { min: 81, max: 84, name: "Funda" },
  { min: 85, max: 88, name: "Lança" },
  { min: 89, max: 92, name: "Cajado" },
  { min: 93, max: 96, name: "Tridente" },
  { min: 97, max: 100, name: "Chicote" },
];

// TABELA 4.3E: ARMAS DIVERSAS ESPECIAIS (p. 296)
export const SPECIAL_MISC_WEAPONS_TABLE: MagicTableEntry[] = [
  { min: 1, max: 8, name: "Arma da Perdição", value: 13500, xp: 4500 },
  { min: 9, max: 16, name: "Adaga Envenenada", value: 4750, xp: 1070 },
  {
    min: 17,
    max: 24,
    name: "Martelo de Arremesso Anão",
    value: 18000,
    xp: 6000,
  },
  { min: 25, max: 28, name: "Machado Gume-de-Pena", value: 31750, xp: 15000 },
  { min: 29, max: 36, name: "Azagaia Relâmpago", value: 4500, xp: 450 },
  { min: 37, max: 44, name: "Maça de Banimento", value: 17500, xp: 5800 },
  { min: 45, max: 52, name: "Maça de Flagelo", value: 8500, xp: 2100 },
  { min: 53, max: 56, name: "Maça/Martelo Sagrado", value: 25500, xp: 8500 },
  { min: 57, max: 60, name: "Ladra de Nove Vidas", value: 8500, xp: 2800 },
  {
    min: 61,
    max: 64,
    name: "Arco Guardião do Juramento",
    value: 25000,
    xp: 5000,
  },
  { min: 65, max: 68, name: "Flecha/Virote Fatal", value: 9500, xp: 2300 },
  { min: 69, max: 76, name: "Flecha/Virote do Sono", value: 1250, xp: 350 },
  { min: 77, max: 84, name: "Arma da Ferroada", value: 16000, xp: 5300 },
  { min: 85, max: 92, name: "Arma Silvestre", value: 10000, xp: 3000 },
  {
    min: 93,
    max: 100,
    name: "Tridente de Comando das Feras do Mar",
    value: 5000,
    xp: 1200,
  },
];

// TABELA 4.4: ARMADURA E ESCUDOS (p. 296)
export interface ArmorCategoryEntry extends RangeEntry {
  subtable: "4.4A" | "4.4C";
  label: string;
}

export const ARMOR_CATEGORIES_TABLE: ArmorCategoryEntry[] = [
  { min: 1, max: 75, subtable: "4.4A", label: "4.4A Escudos" },
  { min: 76, max: 100, subtable: "4.4C", label: "4.4C Armaduras" },
];

// TABELA 4.4A: ESCUDOS (p. 296)
export interface ShieldEntry extends RangeEntry {
  name: string;
  isSpecialEnchantment?: boolean;
}

export const SHIELDS_TABLE: ShieldEntry[] = [
  { min: 1, max: 40, name: "Broquel" },
  { min: 41, max: 70, name: "Escudo Médio" },
  { min: 71, max: 90, name: "Escudo Grande" },
  { min: 91, max: 99, name: "Pavis" },
  {
    min: 100,
    max: 100,
    name: "Encantamento Especial",
    isSpecialEnchantment: true,
  },
];

// TABELA 4.4B: ENCANTAMENTO ALEATÓRIO DE ESCUDO (p. 296)
export interface ShieldEnchantmentEntry extends RangeEntry {
  name: string;
  disallowPavis?: boolean;
}

export const SHIELD_ENCHANTMENTS_TABLE: ShieldEnchantmentEntry[] = [
  { min: 1, max: 40, name: "Escudo Animado" },
  { min: 41, max: 70, name: "Escudo de Ataque", disallowPavis: true },
  { min: 71, max: 85, name: "Escudo Ofuscante" },
  { min: 86, max: 100, name: "Escudo do Leão Que Ruge" },
];

// TABELA 4.4C: ARMADURA (p. 297)
export interface ArmorEntry extends RangeEntry {
  name: string;
  isSpecialArmor?: boolean;
}

export const ARMOR_TABLE: ArmorEntry[] = [
  { min: 1, max: 13, name: "Armadura Acolchoada" },
  { min: 14, max: 29, name: "Armadura de Couro" },
  { min: 30, max: 36, name: "Armadura de Couro Tachado" },
  { min: 37, max: 46, name: "Cota de Anéis" },
  { min: 47, max: 51, name: "Camisa de Cota de Malha" },
  { min: 52, max: 61, name: "Armadura de Peles" },
  { min: 62, max: 71, name: "Cota de Escamas" },
  { min: 72, max: 76, name: "Cota de Malha" },
  { min: 77, max: 85, name: "Peitoral" },
  { min: 86, max: 90, name: "Cota de Talas" },
  { min: 91, max: 95, name: "Cota de Bandas" },
  { min: 96, max: 98, name: "Armadura de Placas" },
  { min: 99, max: 99, name: "Armadura Completa" },
  { min: 100, max: 100, name: "Armadura Especial", isSpecialArmor: true },
];

// TABELA 4.4D: TIPO DE ARMADURA ALEATÓRIA (p. 297)
export interface SpecialArmorEntry extends RangeEntry {
  name: string;
  value: number | string;
  xp: number | string;
  rollBaseArmor?: boolean;
  minXP?: number;
}

export const SPECIAL_ARMOR_TABLE: SpecialArmorEntry[] = [
  {
    min: 1,
    max: 18,
    name: "Resistência ao Frio/Fogo",
    value: 7750,
    xp: 1700,
    rollBaseArmor: true,
  },
  { min: 19, max: 36, name: "Couraça Anã", value: 16000, xp: 3000 },
  { min: 37, max: 54, name: "Cota de Malha Élfica", value: 16000, xp: 3000 },
  {
    min: 55,
    max: 64,
    name: "Armadura do Cavaleiro Etéreo",
    value: 9000,
    xp: 3500,
  },
  {
    min: 65,
    max: 82,
    name: "Armadura Completa do Mergulhador",
    value: 4500,
    xp: 1500,
  },
  {
    min: 83,
    max: 100,
    name: "Resistência a Magia",
    value: "Bônus RM × 1.000 PO",
    xp: "Bônus RM × 100 XP",
    rollBaseArmor: true,
    minXP: 100,
  },
];

// TABELA 4.4E: BÔNUS DE ARMADURA (p. 297)
export const ARMOR_BONUS_TABLE: BonusEntry[] = [
  { min: 1, max: 45, bonus: "+1", value: 1000, xp: 250 },
  { min: 46, max: 75, bonus: "+2", value: 4000, xp: 750 },
  { min: 76, max: 90, bonus: "+3", value: 9000, xp: 1200 },
  { min: 91, max: 98, bonus: "+4", value: 16000, xp: 1750 },
  { min: 99, max: 100, bonus: "+5", value: 25000, xp: 2500 },
];

// TABELA 4.5: ITENS MÁGICOS DIVERSOS (pp. 297–299)
export interface MiscMagicRefEntry extends RangeEntry {
  subtable: "4.5A" | "4.5B" | "4.5C" | "4.5D" | "4.5E";
  label: string;
}

export const MISC_MAGIC_REFERENCE_TABLE: MiscMagicRefEntry[] = [
  { min: 1, max: 20, subtable: "4.5A", label: "4.5A Itens Mágicos Diversos I" },
  {
    min: 21,
    max: 40,
    subtable: "4.5B",
    label: "4.5B Itens Mágicos Diversos II",
  },
  {
    min: 41,
    max: 60,
    subtable: "4.5C",
    label: "4.5C Itens Mágicos Diversos III",
  },
  {
    min: 61,
    max: 80,
    subtable: "4.5D",
    label: "4.5D Itens Mágicos Diversos IV",
  },
  {
    min: 81,
    max: 100,
    subtable: "4.5E",
    label: "4.5E Itens Mágicos Diversos V",
  },
];

export const MISC_MAGIC_SUBTABLES: Record<
  "4.5A" | "4.5B" | "4.5C" | "4.5D" | "4.5E",
  MagicTableEntry[]
> = {
  "4.5A": [
    {
      min: 1,
      max: 4,
      name: "Amuleto de Armadura Bestial",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 5,
      max: 8,
      name: "Amuleto de Golpes Poderosos",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 9,
      max: 12,
      name: "Amuleto de Viagem Planar",
      value: 20250,
      xp: 6750,
    },
    {
      min: 13,
      max: 16,
      name: "Amuleto de Saúde Superior",
      value: "4.000–36.000 PO (+2 a +6)",
      xp: "500/bônus",
      minXP: 1000,
    },
    {
      min: 17,
      max: 20,
      name: "Saco de Bestas",
      value: "1.000 / 4.000 / 16.000 PO",
      xp: "300 / 1.250 / 3.000",
      minXP: 300,
    },
    {
      min: 21,
      max: 24,
      name: "Cinturão do Gigante",
      value: "10.000–60.000 PO",
      xp: 1000,
    },
    { min: 25, max: 28, name: "Barco Dobrável", value: 17500, xp: 1750 },
    {
      min: 29,
      max: 32,
      name: "Livro dos Feitiços Econômicos",
      value: 112000,
      xp: 11200,
    },
    { min: 33, max: 36, name: "Botas Élficas", value: 13500, xp: 3500 },
    { min: 37, max: 40, name: "Botas do Passo Veloz", value: 12750, xp: 1275 },
    { min: 41, max: 44, name: "Botas de Levitação", value: 11000, xp: 2500 },
    {
      min: 45,
      max: 48,
      name: "Botas de Correr e Saltar",
      value: 9000,
      xp: 900,
    },
    {
      min: 49,
      max: 52,
      name: "Botas de Teletransporte",
      value: 20250,
      xp: 6750,
    },
    { min: 53, max: 56, name: "Botas do Inverno", value: 9500, xp: 950 },
    {
      min: 57,
      max: 60,
      name: "Tigela do Comando de Elementais de Água",
      value: 25500,
      xp: 8500,
    },
    {
      min: 61,
      max: 64,
      name: "Braçadeiras da Armadura",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 65,
      max: 68,
      name: "Braçadeiras da Deflexão",
      value: 13500,
      xp: 4500,
    },
    {
      min: 69,
      max: 72,
      name: "Braseiro do Comando de Elementais de Fogo",
      value: 25000,
      xp: 8500,
    },
    { min: 73, max: 76, name: "Broche de Blindagem", value: 11500, xp: 1150 },
    { min: 77, max: 80, name: "Vassoura Voadora", value: 12750, xp: 4250 },
    { min: 81, max: 84, name: "Vela do Sacerdote", value: 22000, xp: 7300 },
    { min: 85, max: 88, name: "Capa do Escapista", value: 16000, xp: 1600 },
    { min: 89, max: 92, name: "Tapete Voador", value: 17250, xp: 5750 },
    {
      min: 93,
      max: 96,
      name: "Incensário do Comando de Elementais do Ar",
      value: 25000,
      xp: 8500,
    },
    {
      min: 97,
      max: 100,
      name: "Ataduras da Desintegração",
      value: 1650,
      xp: 165,
    },
  ],
  "4.5B": [
    { min: 1, max: 4, name: "Sino da Dissonância", value: 13500, xp: 1350 },
    { min: 5, max: 8, name: "Sino de Abertura", value: 10500, xp: 1050 },
    { min: 9, max: 12, name: "Tiara de Carisma", value: 11250, xp: 1125 },
    { min: 13, max: 16, name: "Manto do Morcego", value: 13500, xp: 3000 },
    {
      min: 17,
      max: 20,
      name: "Manto do Carisma",
      value: "4.000–25.000 PO (+2 a +5)",
      xp: "500/bônus",
      minXP: 1000,
    },
    { min: 21, max: 24, name: "Manto de Distorção", value: 17000, xp: 1700 },
    { min: 25, max: 28, name: "Manto Élfico", value: 15500, xp: 3000 },
    {
      min: 29,
      max: 32,
      name: "Manto de Viagem Etérea",
      value: 11250,
      xp: 2500,
    },
    { min: 33, max: 36, name: "Manto da Raia", value: 9000, xp: 2500 },
    {
      min: 37,
      max: 40,
      name: "Manto de Resistência",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    { min: 41, max: 44, name: "Manto da Aranha", value: 17500, xp: 1750 },
    { min: 45, max: 48, name: "Bola de Cristal", value: "ver texto", xp: 5000 },
    { min: 49, max: 52, name: "Cubo do Alarme", value: 1400, xp: 140 },
    { min: 53, max: 56, name: "Cubo de Cornalina", value: 24750, xp: 4500 },
    {
      min: 57,
      max: 60,
      name: "Cubo de Resistência ao Frio",
      value: 12750,
      xp: 1270,
    },
    { min: 61, max: 64, name: "Cubo de Força", value: 47250, xp: 4000 },
    {
      min: 65,
      max: 68,
      name: "Garrafa de Água Infinita",
      value: 13500,
      xp: 1350,
    },
    { min: 69, max: 72, name: "Bolsa Dimensional", value: 25500, xp: 8500 },
    { min: 73, max: 76, name: "Mochila Dimensional", value: 12250, xp: 1225 },
    { min: 77, max: 80, name: "Tambores da Ruína", value: 4750, xp: 475 },
    { min: 81, max: 84, name: "Pó da Revelação", value: 8500, xp: 850 },
    { min: 85, max: 88, name: "Pó das Aparências", value: 5500, xp: 550 },
    { min: 89, max: 92, name: "Pó do Desaparecimento", value: 5500, xp: 550 },
    { min: 93, max: 96, name: "Olhos de Águia", value: 4250, xp: 425 },
    { min: 97, max: 100, name: "Aljava Eficiente", value: 8500, xp: 850 },
  ],
  "4.5C": [
    {
      min: 1,
      max: 4,
      name: "Lâmpada da Fumaça Eterna",
      value: 4250,
      xp: 425,
    },
    { min: 5, max: 8, name: "Penas do Poder", value: 4500, xp: 450 },
    {
      min: 9,
      max: 12,
      name: "Estatuetas do Despertar Animal",
      value: "ver texto",
      xp: "ver texto",
    },
    {
      min: 13,
      max: 16,
      name: "Manoplas de Força do Ogro",
      value: 9500,
      xp: 950,
    },
    {
      min: 17,
      max: 20,
      name: "Gema de Invocar Elemental",
      value: 20250,
      xp: 2000,
    },
    { min: 21, max: 24, name: "Gema da Luz", value: 17750, xp: 2000 },
    { min: 25, max: 28, name: "Gema da Verdade", value: 15250, xp: 1500 },
    {
      min: 29,
      max: 32,
      name: "Luvas de Destreza",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    { min: 33, max: 36, name: "Luvas Rústicas", value: 9000, xp: 900 },
    {
      min: 37,
      max: 40,
      name: "Santa-Pedra",
      value: "2.000 PO (cada)",
      xp: "1.000 (cada)",
      minXP: 1000,
    },
    { min: 41, max: 44, name: "Harpa do Encantamento", value: 7750, xp: 2000 },
    {
      min: 45,
      max: 48,
      name: "Chapéu da Falsa Aparência",
      value: 5500,
      xp: 550,
    },
    { min: 49, max: 52, name: "Elmo da Compreensão", value: 4250, xp: 425 },
    { min: 53, max: 56, name: "Elmo do Mergulhador", value: 4500, xp: 1125 },
    { min: 57, max: 60, name: "Elmo Cintilante", value: 34750, xp: 3000 },
    {
      min: 61,
      max: 64,
      name: "Elmo do Leitor de Mentes",
      value: 17250,
      xp: 3450,
    },
    {
      min: 65,
      max: 68,
      name: "Elmo do Teletransporte",
      value: 20250,
      xp: 2250,
    },
    { min: 69, max: 72, name: "Trompa dos Sereianos", value: 12500, xp: 2500 },
    { min: 73, max: 76, name: "Trompa da Névoa", value: 4250, xp: 425 },
    { min: 77, max: 80, name: "Trompa de Valhalla", value: 32000, xp: 1250 },
    {
      min: 81,
      max: 84,
      name: "Ferraduras da Velocidade",
      value: 7750,
      xp: 775,
    },
    {
      min: 85,
      max: 88,
      name: "Ferraduras do Correvento",
      value: 9750,
      xp: 975,
    },
    {
      min: 89,
      max: 92,
      name: "Fortaleza Instantânea",
      value: 22500,
      xp: 2250,
    },
    {
      min: 93,
      max: 96,
      name: "Pedras de Ioun",
      value: "ver texto",
      xp: "ver texto",
    },
    { min: 97, max: 100, name: "Esfera de Grilhões", value: 17500, xp: 1750 },
  ],
  "4.5D": [
    {
      min: 1,
      max: 4,
      name: "Frasco de Ferro",
      value: "ver texto",
      xp: "ver texto",
    },
    { min: 5, max: 8, name: "Joia da Cura", value: 17000, xp: 1000 },
    { min: 9, max: 12, name: "Joia da Saúde", value: 9500, xp: 950 },
    {
      min: 13,
      max: 16,
      name: "Joia de Imunidade a Veneno",
      value: 9500,
      xp: 950,
    },
    {
      min: 17,
      max: 20,
      name: "Joia da Sabedoria",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    { min: 21, max: 24, name: "Lira da Criação", value: 13500, xp: 2000 },
    {
      min: 25,
      max: 28,
      name: "Lâmpada Mágica",
      value: "ver texto",
      xp: "ver texto",
    },
    {
      min: 29,
      max: 32,
      name: "Manto de Resistência a Magia Superior",
      value: 200000,
      xp: 20000,
    },
    {
      min: 33,
      max: 36,
      name: "Manual de Bem-Estar Físico",
      value: "10.000–60.000 PO",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 37,
      max: 40,
      name: "Manual de Ação Hábil",
      value: "10.000–60.000 PO",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 41,
      max: 44,
      name: "Manual de Força Bruta",
      value: "10.000–60.000 PO",
      xp: "500/bônus",
      minXP: 500,
    },
    { min: 45, max: 48, name: "Picareta dos Antigos", value: 11500, xp: 1150 },
    { min: 49, max: 52, name: "Malho dos Antigos", value: 13500, xp: 1350 },
    {
      min: 53,
      max: 56,
      name: "Medalhão do Sexto Sentido",
      value: 5500,
      xp: 1500,
    },
    {
      min: 57,
      max: 60,
      name: "Espelho do Reflexo Sombrio",
      value: 25600,
      xp: 2560,
    },
    { min: 61, max: 64, name: "Espelho da Revelação", value: 37250, xp: 3720 },
    {
      min: 65,
      max: 68,
      name: "Espelho Aprisionador de Almas",
      value: 39000,
      xp: 2300,
    },
    {
      min: 69,
      max: 72,
      name: "Colar de Contas Flamejantes",
      value: "ver texto",
      xp: "ver texto",
    },
    { min: 73, max: 76, name: "Colar de Ar Fresco", value: 4500, xp: 450 },
    {
      min: 77,
      max: 80,
      name: "Orbe do Controle Atmosférico",
      value: 49500,
      xp: 2500,
    },
    {
      min: 81,
      max: 84,
      name: "Pérola da Memorização",
      value: "1.000–81.000 PO (1º a 9º nível)",
      xp: "1.000/nível de feitiço",
      minXP: 1000,
    },
    {
      min: 85,
      max: 88,
      name: "Pérola dos Reis do Mar",
      value: 13500,
      xp: 1350,
    },
    { min: 89, max: 92, name: "Relicário do Devoto", value: 5500, xp: 1250 },
    {
      min: 93,
      max: 96,
      name: "Relicário de Afastamento",
      value: 16000,
      xp: 1600,
    },
    { min: 97, max: 100, name: "Flautas de Flautista", value: 7500, xp: 750 },
  ],
  "4.5E": [
    { min: 1, max: 4, name: "Buraco Portátil", value: 29250, xp: 2950 },
    { min: 5, max: 8, name: "Portal Portátil", value: 40450, xp: 2000 },
    { min: 9, max: 12, name: "Unguento Restaurador", value: 5500, xp: 550 },
    { min: 13, max: 16, name: "Robe de Camuflagem", value: 23000, xp: 2300 },
    { min: 17, max: 20, name: "Robe do Arquimago", value: 75000, xp: 7500 },
    { min: 21, max: 24, name: "Robe Caleidoscópica", value: 13500, xp: 1350 },
    { min: 25, max: 28, name: "Robe de Retalhos", value: 14000, xp: 1400 },
    { min: 29, max: 32, name: "Robe Multiocular", value: 17500, xp: 1750 },
    { min: 33, max: 36, name: "Corda do Trapaceiro", value: 5750, xp: 575 },
    { min: 37, max: 40, name: "Corda Enredadora", value: 7750, xp: 775 },
    { min: 41, max: 44, name: "Bainha Afiadora", value: 17500, xp: 1700 },
    { min: 45, max: 48, name: "Escaravelho Protetor", value: 34000, xp: 1200 },
    {
      min: 49,
      max: 52,
      name: "Sandálias do Passo da Aranha",
      value: 9000,
      xp: 900,
    },
    {
      min: 53,
      max: 56,
      name: "Pedra do Comando de Elementais de Terra",
      value: "10.000–60.000 PO",
      xp: 8500,
    },
    { min: 57, max: 60, name: "Pedra da Sorte", value: 4250, xp: 425 },
    { min: 61, max: 64, name: "Cavalo de Pedra", value: 8500, xp: 850 },
    {
      min: 65,
      max: 68,
      name: "Rosário da Oração",
      value: "ver texto",
      xp: "ver texto",
    },
    {
      min: 69,
      max: 72,
      name: "Tomo do Carisma Magnético",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 73,
      max: 76,
      name: "Tomo da Sabedoria Sagaz",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 77,
      max: 80,
      name: "Tomo do Intelecto Superior",
      value: "1.000–25.000 PO (+1 a +5)",
      xp: "500/bônus",
      minXP: 500,
    },
    {
      min: 81,
      max: 84,
      name: "Portais Gêmeos",
      value: 30500,
      xp: 3050,
      note: "Valor válido se ambos os anéis forem encontrados juntos",
    },
    {
      min: 85,
      max: 88,
      name: "Trombeta de Rajada Sonora",
      value: 17500,
      xp: 1750,
    },
    {
      min: 89,
      max: 92,
      name: "Trombeta do Bem e do Mal",
      value: 4250,
      xp: 1050,
    },
    {
      min: 93,
      max: 96,
      name: "Leque do Mestre do Vento",
      value: 5500,
      xp: 550,
    },
    { min: 97, max: 100, name: "Asas de Voo", value: 15750, xp: 1575 },
  ],
};

// TABELA 4.6: ANÉIS (p. 299)
export const RINGS_TABLE: MagicTableEntry[] = [
  { min: 1, max: 4, name: "Anel do Piscar", value: 9800, xp: 1960 },
  { min: 5, max: 8, name: "Anel da Lealdade Animal", value: 1650, xp: 330 },
  {
    min: 9,
    max: 12,
    name: "Anel de Armadura",
    value: "2.300–37.300 PO (+1 a +6)",
    xp: "20% do valor (460–7.460)",
    minXP: 460,
  },
  { min: 13, max: 16, name: "Anel do Alpinista", value: 2800, xp: 560 },
  { min: 17, max: 20, name: "Anel do Disfarce", value: 5800, xp: 1160 },
  {
    min: 21,
    max: 21,
    name: "Anel do Mestre dos Djinn",
    value: 114750,
    xp: 5000,
  },
  { min: 22, max: 25, name: "Anel da Esquiva", value: 20000, xp: 5000 },
  {
    min: 26,
    max: 29,
    name: "Anel da Feitiçaria Arcana",
    value: "20.000 / 40.000 / 70.000 / 100.000 PO",
    xp: "1.000/nível de feitiço",
    minXP: 1000,
  },
  {
    min: 30,
    max: 30,
    name: "Anel de Domínio Elemental",
    value: 45000,
    xp: 9000,
    note: "4 tipos elementais à escolha do GC",
  },
  { min: 31, max: 34, name: "Anel da Leveza", value: 1550, xp: 310 },
  { min: 35, max: 38, name: "Anel de Movimento Livre", value: 8300, xp: 1660 },
  {
    min: 39,
    max: 41,
    name: "Anel da Proteção do Aliado",
    value: 6050,
    xp: 1210,
  },
  { min: 42, max: 42, name: "Anel do Desejo", value: 114750, xp: 5000 },
  { min: 43, max: 44, name: "Anel da Invisibilidade", value: 5800, xp: 1160 },
  { min: 45, max: 48, name: "Anel do Salto Poderoso", value: 1550, xp: 310 },
  { min: 49, max: 51, name: "Anel de Nutrição", value: 2800, xp: 560 },
  { min: 52, max: 54, name: "Anel da Mente Fechada", value: 5800, xp: 1160 },
  { min: 55, max: 58, name: "Anel do Carneiro", value: 5800, xp: 1160 },
  { min: 59, max: 59, name: "Anel de Regeneração", value: 24050, xp: 4810 },
  { min: 60, max: 63, name: "Anel de Resistência", value: 25000, xp: 5000 },
  {
    min: 64,
    max: 67,
    name: "Anel do Escudo Espectral",
    value: 5050,
    xp: 1010,
  },
  { min: 68, max: 71, name: "Anel de Desvia-Feitiços", value: 41800, xp: 8360 },
  {
    min: 72,
    max: 75,
    name: "Anel Guarda-Feitiços",
    value: "5.050 / 12.550 / 38.000 PO",
    xp: "20% do valor (1.010–7.600)",
    minXP: 1010,
  },
  { min: 76, max: 80, name: "Anel Nega-Feitiços", value: 5050, xp: 1010 },
  { min: 81, max: 84, name: "Anel do Brilho Estelar", value: 9300, xp: 1860 },
  { min: 85, max: 88, name: "Anel da Natação", value: 1300, xp: 260 },
  {
    min: 89,
    max: 92,
    name: "Anel de Poder Telecinético",
    value: 12550,
    xp: 2510,
  },
  {
    min: 93,
    max: 96,
    name: "Anel de Caminhar nas Águas",
    value: 5800,
    xp: 1160,
  },
  { min: 97, max: 100, name: "Anel de Visão de Raio-X", value: 9300, xp: 930 },
];

// TABELA 4.7: CETROS, CAJADOS E VARINHAS (p. 299)
export const RODS_STAVES_WANDS_TABLE: MagicTableEntry[] = [
  { min: 1, max: 3, name: "Cetro da Atrofia", value: 25000, xp: 4000 },
  { min: 4, max: 6, name: "Cetro do Caos", value: 13500, xp: 2250 },
  { min: 7, max: 10, name: "Cetro de Desativação", value: 9500, xp: 1500 },
  { min: 11, max: 14, name: "Cetro de Disjunção", value: 13500, xp: 2250 },
  { min: 15, max: 17, name: "Cetro da Realeza", value: 20000, xp: 3200 },
  { min: 18, max: 21, name: "Cetro da Serpente", value: 8750, xp: 1400 },
  { min: 22, max: 24, name: "Cetro Rouba-Feitiços", value: 50000, xp: 8300 },
  { min: 25, max: 27, name: "Cetro de Utilidades", value: 20500, xp: 3400 },
  { min: 28, max: 30, name: "Cetro da Tempestade", value: 29000, xp: 4800 },
  { min: 31, max: 33, name: "Cajado de Abjuração", value: 54000, xp: 9000 },
  { min: 34, max: 36, name: "Cajado da Conjuração", value: 47000, xp: 7800 },
  { min: 37, max: 40, name: "Cajado da Criomancia", value: 32500, xp: 5400 },
  { min: 41, max: 43, name: "Cajado dos Druidas", value: 42000, xp: 7000 },
  { min: 44, max: 46, name: "Cajado da Evocação", value: 47000, xp: 7880 },
  { min: 47, max: 50, name: "Cajado da Cura", value: 31000, xp: 5100 },
  { min: 51, max: 53, name: "Cajado do Poder", value: 72000, xp: 12000 },
  { min: 54, max: 57, name: "Cajado da Piromancia", value: 23000, xp: 3800 },
  { min: 58, max: 60, name: "Cajado da Ressurreição", value: 41000, xp: 6800 },
  {
    min: 61,
    max: 70,
    name: "Varinha – 1º Nível (Escolha do GC)",
    value: 750,
    xp: 500,
  },
  {
    min: 71,
    max: 75,
    name: "Varinha – 2º Nível (Escolha do GC)",
    value: 2250,
    xp: 1000,
  },
  {
    min: 76,
    max: 80,
    name: "Varinha – 3º Nível (Escolha do GC)",
    value: 4500,
    xp: 1500,
  },
  {
    min: 81,
    max: 83,
    name: "Varinha – 4º Nível (Escolha do GC)",
    value: 7500,
    xp: 2000,
  },
  {
    min: 84,
    max: 85,
    name: "Varinha – 5º Nível (Escolha do GC)",
    value: 12000,
    xp: 3000,
  },
  {
    min: 86,
    max: 87,
    name: "Varinha – 6º Nível (Escolha do GC)",
    value: 16500,
    xp: 4000,
  },
  {
    min: 88,
    max: 89,
    name: "Varinha – 7º Nível (Escolha do GC)",
    value: 21750,
    xp: 5000,
  },
  {
    min: 90,
    max: 90,
    name: "Varinha – 8º Nível (Escolha do GC)",
    value: 27750,
    xp: 6000,
  },
  {
    min: 91,
    max: 91,
    name: "Varinha – 9º Nível (Escolha do GC)",
    value: 34500,
    xp: 7000,
  },
  { min: 92, max: 92, name: "Varinha de Cores", value: 12250, xp: 2000 },
  { min: 93, max: 93, name: "Varinha das Trevas", value: 12250, xp: 2000 },
  {
    min: 94,
    max: 94,
    name: "Varinha de Dissipar Magia",
    value: 16750,
    xp: 2800,
  },
  {
    min: 95,
    max: 95,
    name: "Varinha de Invisibilidade",
    value: 31000,
    xp: 5000,
  },
  { min: 96, max: 96, name: "Varinha de Levitar", value: 26000, xp: 4300 },
  {
    min: 97,
    max: 97,
    name: "Varinha de Mísseis Arcanos",
    value: 12250,
    xp: 2000,
  },
  { min: 98, max: 98, name: "Varinha de Polimorfia", value: 23000, xp: 3800 },
  { min: 99, max: 99, name: "Varinha de Restauração", value: 18000, xp: 3000 },
  { min: 100, max: 100, name: "Varinha de Sugestão", value: 14500, xp: 2400 },
];

// TABELA 4.8: ITENS AMALDIÇOADOS (p. 300)
export const CURSED_ITEMS_TABLE: SimpleNameEntry[] = [
  { min: 1, max: 4, name: "Amuleto de Observação Inevitável" },
  { min: 5, max: 8, name: "Anel do Trôpego" },
  { min: 9, max: 12, name: "Armadura do Ódio" },
  { min: 13, max: 16, name: "Bolsa Dimensional Voraz" },
  { min: 17, max: 20, name: "Botas de Dança Incontrolável" },
  { min: 21, max: 24, name: "Braçadeiras da Vulnerabilidade" },
  { min: 25, max: 28, name: "Colar de Asfixia" },
  { min: 29, max: 32, name: "Elmo da Disposição Invertida" },
  { min: 33, max: 36, name: "Escaravelho Perfurador" },
  { min: 37, max: 40, name: "Espada Amaldiçoada" },
  { min: 41, max: 44, name: "Espada da Fúria Incontrolável" },
  { min: 45, max: 48, name: "Garrafa da Ruína" },
  { min: 49, max: 52, name: "Incenso da Obsessão Mágica" },
  { min: 53, max: 56, name: "Ira de Zane" },
  { min: 57, max: 60, name: "Joia da Podridão" },
  { min: 61, max: 64, name: "Lança Traiçoeira" },
  { min: 65, max: 68, name: "Maça Faminta" },
  { min: 69, max: 72, name: "Manoplas da Inabilidade" },
  { min: 73, max: 76, name: "Medalhão da Mente Exposta" },
  { min: 77, max: 80, name: "Pedra de Fardo" },
  { min: 81, max: 84, name: "Poção Venenosa" },
  { min: 85, max: 88, name: "Rede Rebote" },
  { min: 89, max: 92, name: "Robe Debilitante" },
  { min: 93, max: 96, name: "Robe Infestada" },
  { min: 97, max: 100, name: "Tomo do Vazio" },
];

// TABELA 4.9: ARTEFATOS (p. 300)
export const ARTIFACTS_TABLE: SimpleNameEntry[] = [
  { min: 1, max: 2, name: "A Maça do Santo" },
  { min: 3, max: 6, name: "A Mão do Invasor" },
  { min: 7, max: 10, name: "A Poderosa Matadora de Demônios" },
  { min: 11, max: 14, name: "Arco Infalível" },
  { min: 15, max: 18, name: "Baralho das Maravilhas" },
  { min: 19, max: 22, name: "Cajado do Magus" },
  { min: 23, max: 26, name: "Cajado Obediente" },
  { min: 27, max: 30, name: "Capuz da Raposa Negra" },
  { min: 31, max: 34, name: "Cetro dos Deuses" },
  { min: 35, max: 36, name: "Diamante da Agonia" },
  { min: 37, max: 40, name: "Escudo do Esplendor Solar" },
  { min: 41, max: 44, name: "Esfera de Obliteração" },
  { min: 45, max: 48, name: "Espada Ilimitada" },
  { min: 49, max: 50, name: "Excalibur" },
  { min: 51, max: 54, name: "Grimório Infinito" },
  { min: 55, max: 58, name: "Lanterna Reveladora" },
  { min: 59, max: 60, name: "Maça da Paz" },
  { min: 61, max: 64, name: "Manto (curto) do Abençoado" },
  { min: 65, max: 68, name: "Martelo Trovejante" },
  { min: 69, max: 72, name: "O Anel da Riqueza Infinita" },
  { min: 73, max: 76, name: "O Cajado das Sombras" },
  { min: 77, max: 80, name: "Orbes dos Mestres de Dragão" },
  { min: 81, max: 84, name: "Pedra Filosofal" },
  { min: 85, max: 88, name: "Talismã do Bem Inabalável" },
  { min: 89, max: 92, name: "Talismã do Mal Inflexível" },
  { min: 93, max: 96, name: "Talismã do Obliterador" },
  { min: 97, max: 100, name: "Tomo dos Impuros" },
];
