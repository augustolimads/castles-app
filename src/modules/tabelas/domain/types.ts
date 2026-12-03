export type RollTableRowType = "text" | "table";

export interface RollTableRow {
  id: string;
  type: RollTableRowType;
  /** Texto do resultado (quando type === "text") ou rótulo auxiliar */
  text: string;
  /** ID de outra tabela vinculada (quando type === "table") */
  targetTableId?: string;
  /** Ícone opcional da linha */
  icon?: string;
  /** Peso relativo para balanceamento automático de intervalos */
  weight: number;
  rangeMin: number;
  rangeMax: number;
  /** Marcado como já sorteado / travado (usado sem reposição ou trava manual) */
  drawn?: boolean;
}

export interface RollTable {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  tags: string[];
  formula: string;
  drawWithReplacement: boolean;
  displayRollToLog: boolean;
  rows: RollTableRow[];
  createdAt: string;
  updatedAt: string;
}

export type RollTableSort = "name_asc" | "name_desc" | "updated_desc";

export interface RollTableInput {
  name: string;
  description: string;
  thumbnail: string;
  tags: string[];
  formula: string;
  drawWithReplacement: boolean;
  displayRollToLog: boolean;
  rows: RollTableRow[];
}

export function generateRollTableId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `tbl-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `tbl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function generateRollTableRowId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `row-${crypto.randomUUID().slice(0, 10)}`;
  }
  return `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function parseTableTagsInput(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}
