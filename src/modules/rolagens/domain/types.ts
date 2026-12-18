export const DICE_SIDES_OPTIONS = [2, 3, 4, 6, 8, 10, 12, 20, 100] as const;

export type StandardDieSides = (typeof DICE_SIDES_OPTIONS)[number];

export interface ParsedDiceTerm {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: number;
}

export interface ParsedConstantTerm {
  kind: "constant";
  sign: 1 | -1;
  value: number;
}

export type ParsedRollTerm = ParsedDiceTerm | ParsedConstantTerm;

export interface ParsedRollFormula {
  raw: string;
  normalized: string;
  repeat: number;
  terms: ParsedRollTerm[];
}

export interface RolledDiceTerm {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: number;
  rolls: number[];
  subtotal: number;
}

export interface RolledConstantTerm {
  kind: "constant";
  sign: 1 | -1;
  value: number;
  subtotal: number;
}

export type RolledTerm = RolledDiceTerm | RolledConstantTerm;

export interface RollGroupResult {
  index: number;
  terms: RolledTerm[];
  total: number;
}

export interface RollLogEntry {
  id: string;
  formula: string;
  repeat: number;
  groups: RollGroupResult[];
  grandTotal: number;
  createdAt: string;
  label?: string;
  source?: "local" | "talespire";
}
