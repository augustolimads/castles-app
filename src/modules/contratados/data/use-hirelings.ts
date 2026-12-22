"use client";

import { useEffect, useState } from "react";
import { syncedLocalStorage } from "@/lib/sync";
import {
  loadContainersFromStorage,
  normalizeContainerTreasure,
  saveContainersToStorage,
} from "@/modules/containers/use-containers";
import { setAttributeMod } from "@/modules/fichas/attributeLogic";
import {
  calculateInventoryEncumbranceTotal,
  calculateTreasureTotalInGold,
  formatGoldSummary,
} from "@/modules/fichas/inventory-utils";
import {
  createNewCharacter,
  DEFAULT_CHARACTER_PORTRAIT,
  loadCharacterData,
  saveCharacterToStorage,
  useCharacterStore,
} from "@/modules/fichas/stores/character";
import type { CharacterSheet } from "@/modules/fichas/types";
import {
  assignSheetToDefaultGroup,
  assignSheetToGroup,
  ensureGroupContainer,
} from "@/modules/fichas/use-sheet-groups";
import { SHEETS_UPDATED_EVENT } from "@/modules/fichas/use-sheets";
import {
  deductGoldFromTreasury,
  type WorkshopDestination,
} from "@/modules/oficina/data/workshop-apply";
import {
  formatPo,
  type HirelingCategory,
  type NpcLifeProfile,
} from "../domain/hireling-rules";

export const CONTRATADOS_STORAGE_KEY = "contratados-data";
export const CONTRATADOS_UPDATED_EVENT = "contratados-updated";
const SHEETS_STORAGE_KEY = "castles-character-sheets";

export interface HirelingRecord {
  id: string;
  category: HirelingCategory;
  name: string;
  role: string;
  race: string;
  level: number;
  quantity: number;
  disposition: string;
  background: string;
  personality: [string, string, string];
  /** Custo inicial / pontual pago (PO) */
  initialCostPo: number;
  /** Custo recorrente mensal em PO (ou equivalente para folha mensal) */
  monthlyCostPo: number;
  /** Rótulo amigável do pagamento/prazo (ex.: "1 po/dia · 7 dias", "30 po/mês") */
  payScheduleLabel: string;
  /** ND atual da classificação de lealdade (Tab. 4.17 / 4.23) */
  loyaltyCl: number;
  loyaltyRating: string;
  loyaltyResponse: string;
  /** Estatísticas sugeridas caso promovido para ficha NPC */
  hitDie: number;
  defaultAc: number;
  primarySummary?: string;
  /** Grupo de fichas vinculado (opcional) */
  groupId?: string;
  /** ID da ficha NPC se já promovido em /fichas */
  linkedSheetId?: string;
  /** Observações / termos do contrato */
  termsSummary: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export function loadHirelingsFromStorage(): HirelingRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CONTRATADOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHirelingsToStorage(records: HirelingRecord[]) {
  if (typeof window === "undefined") return;
  syncedLocalStorage.setItem(CONTRATADOS_STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new Event(CONTRATADOS_UPDATED_EVENT));
  window.dispatchEvent(new Event("storage"));
}

export function createHirelingRecord(
  input: Omit<HirelingRecord, "id" | "createdAt" | "updatedAt">,
): HirelingRecord {
  const now = Date.now();
  const record: HirelingRecord = {
    ...input,
    id: `hireling-${now}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: now,
    updatedAt: now,
  };
  const current = loadHirelingsFromStorage();
  saveHirelingsToStorage([record, ...current]);
  return record;
}

export function updateHirelingRecord(
  id: string,
  updates: Partial<HirelingRecord>,
): HirelingRecord | null {
  const current = loadHirelingsFromStorage();
  let updatedRecord: HirelingRecord | null = null;
  const next = current.map((item) => {
    if (item.id !== id) return item;
    updatedRecord = { ...item, ...updates, updatedAt: Date.now() };
    return updatedRecord;
  });
  saveHirelingsToStorage(next);
  return updatedRecord;
}

export function deleteHirelingRecord(id: string) {
  const current = loadHirelingsFromStorage();
  saveHirelingsToStorage(current.filter((item) => item.id !== id));
}

export function useHirelings() {
  const [hirelings, setHirelings] = useState<HirelingRecord[]>([]);

  useEffect(() => {
    const refresh = () => setHirelings(loadHirelingsFromStorage());
    refresh();
    window.addEventListener(CONTRATADOS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CONTRATADOS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return {
    hirelings,
    addHireling: createHirelingRecord,
    updateHireling: updateHirelingRecord,
    deleteHireling: deleteHirelingRecord,
  };
}

/**
 * Perfil de Carisma e Nível de uma ficha para testes de Contratação, Lealdade e Moral.
 */
export function getSheetCharismaProfile(sheetId: string): {
  name: string;
  level: number;
  chaValue: number;
  chaMod: number;
  chaPrimary: boolean;
  baseChallenge: 12 | 18;
} | null {
  const data = loadCharacterData(sheetId);
  if (!data) return null;
  const chaValue = Number(data.character.attr?.cha?.value ?? 10);
  const chaPrimary = data.character.attr?.cha?.type === 1;
  return {
    name: data.character.name || "Personagem",
    level: Math.max(1, Number(data.character.info?.level || 1)),
    chaValue,
    chaMod: Number.parseInt(setAttributeMod(chaValue), 10),
    chaPrimary,
    baseChallenge: chaPrimary ? 12 : 18,
  };
}

/**
 * Desconta o custo de contratação/serviço em PO da ficha, bagagem de grupo ou container selecionado.
 */
export function payHirelingFromDestination(params: {
  destination: WorkshopDestination;
  costPo: number;
}): {
  ok: boolean;
  message: string;
  targetName?: string;
  remainingPo?: number;
} {
  const { destination, costPo } = params;
  const safeCost = Math.max(0, Number(costPo || 0));

  if (safeCost === 0) {
    return { ok: true, message: "Sem custo a descontar." };
  }

  if (destination.kind === "sheet") {
    const data = loadCharacterData(destination.id);
    if (!data) {
      return { ok: false, message: "Ficha pagadora não encontrada." };
    }
    const deduction = deductGoldFromTreasury(
      normalizeContainerTreasure(data.character.treasure),
      safeCost,
    );
    if (!deduction.ok) {
      return {
        ok: false,
        message: `${data.character.name || "Personagem"} não possui ouro suficiente. Necessário: ${formatGoldSummary(safeCost)} PO · Disponível: ${formatGoldSummary(deduction.availableTotalPo)} PO.`,
      };
    }

    const nextCharacter = {
      ...data.character,
      treasure: deduction.nextTreasure,
      encumbrance: {
        ...data.character.encumbrance,
        total: calculateInventoryEncumbranceTotal(
          data.inventory,
          deduction.nextTreasure,
        ),
      },
    };
    saveCharacterToStorage(nextCharacter, data.spells, data.inventory);

    if (useCharacterStore.getState().id === destination.id) {
      useCharacterStore.getState().updateCharacter({
        treasure: deduction.nextTreasure,
        encumbrance: nextCharacter.encumbrance,
      });
    }

    return {
      ok: true,
      targetName: data.character.name || "Personagem",
      remainingPo: deduction.remainingTotalPo,
      message: `${formatPo(safeCost)} descontados de ${data.character.name || "Personagem"} (restam ${formatGoldSummary(deduction.remainingTotalPo)} PO).`,
    };
  }

  const containerId =
    destination.kind === "container"
      ? destination.id
      : ensureGroupContainer(destination.groupId)?.id;

  if (!containerId) {
    return { ok: false, message: "Bagagem/Container pagador não encontrado." };
  }

  const containers = loadContainersFromStorage();
  const target = containers.find((c) => c.id === containerId);
  if (!target) {
    return { ok: false, message: "Bagagem/Container pagador não encontrado." };
  }

  const deduction = deductGoldFromTreasury(
    normalizeContainerTreasure(target.treasure),
    safeCost,
  );
  if (!deduction.ok) {
    return {
      ok: false,
      message: `"${target.name}" não possui ouro suficiente. Necessário: ${formatGoldSummary(safeCost)} PO · Disponível: ${formatGoldSummary(deduction.availableTotalPo)} PO.`,
    };
  }

  const nextContainers = containers.map((c) =>
    c.id === containerId ? { ...c, treasure: deduction.nextTreasure } : c,
  );
  saveContainersToStorage(nextContainers);

  return {
    ok: true,
    targetName: target.name,
    remainingPo: calculateTreasureTotalInGold(deduction.nextTreasure),
    message: `${formatPo(safeCost)} descontados de "${target.name}" (restam ${formatGoldSummary(deduction.remainingTotalPo)} PO).`,
  };
}

const CATEGORY_TITLES: Record<HirelingCategory, string> = {
  adepto: "Adepto / Especialista",
  sabio: "Sábio / Conjurador",
  capanga: "Capanga (Seguidor)",
  mercenario: "Mercenário",
};

export function buildNpcNotesMarkdown(hireling: {
  category: HirelingCategory;
  role: string;
  quantity: number;
  background: string;
  personality: [string, string, string];
  payScheduleLabel: string;
  loyaltyRating: string;
  loyaltyCl: number;
  loyaltyResponse: string;
  termsSummary: string;
  notes: string;
}): string {
  const lines: string[] = [
    `**Categoria**: ${CATEGORY_TITLES[hireling.category]}`,
    `**Função / Especialidade**: ${hireling.role}${hireling.quantity > 1 ? ` (×${hireling.quantity})` : ""}`,
    `**Antecedente**: ${hireling.background}`,
    `**Personalidade**: ${hireling.personality.join(", ")}`,
    `**Pagamento**: ${hireling.payScheduleLabel}`,
    `**Lealdade**: ${hireling.loyaltyRating} (ND ${hireling.loyaltyCl >= 0 ? `+${hireling.loyaltyCl}` : hireling.loyaltyCl}) — ${hireling.loyaltyResponse}`,
  ];
  if (hireling.termsSummary.trim()) {
    lines.push(`**Termos do Contrato**: ${hireling.termsSummary.trim()}`);
  }
  if (hireling.notes.trim()) {
    lines.push(`**Observações**: ${hireling.notes.trim()}`);
  }
  return lines.join("\n\n");
}

function estimateNpcHp(hitDie: number, level: number): number {
  const safeHd = Math.max(4, hitDie || 6);
  const safeLv = Math.max(1, Math.round(level || 1));
  if (safeLv === 1) return safeHd;
  const avgPerLevel = Math.floor(safeHd / 2) + 1;
  return safeHd + (safeLv - 1) * avgPerLevel;
}

/**
 * Promove um contratado para uma Ficha de NPC completa em `/fichas`,
 * vinculando ao grupo selecionado e gravando o `linkedSheetId` no registro.
 */
export function promoteHirelingToNpcSheet(
  hireling: HirelingRecord,
  overrideGroupId?: string,
): { ok: true; sheetId: string } | { ok: false; message: string } {
  if (typeof window === "undefined") {
    return { ok: false, message: "Disponível apenas no navegador." };
  }

  const sheetId = `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const hpMax = estimateNpcHp(hireling.hitDie, hireling.level);
  const acMain = Math.max(10, Math.round(hireling.defaultAc || 10));

  const sheetMeta: CharacterSheet = {
    id: sheetId,
    type: "npc",
    portrait: DEFAULT_CHARACTER_PORTRAIT,
    name: hireling.name.trim() || hireling.role,
    race: hireling.race || "Humano",
    class: hireling.role || "PNJ",
    level: Math.max(1, Math.round(hireling.level || 1)),
    createdAt: Date.now(),
    ac: acMain,
    hpCurrent: hpMax,
    hpMax,
    hpTemp: 0,
    speed: "30ft",
  };

  let existingSheets: CharacterSheet[] = [];
  try {
    const raw = localStorage.getItem(SHEETS_STORAGE_KEY);
    existingSheets = raw ? JSON.parse(raw) : [];
  } catch {
    existingSheets = [];
  }

  syncedLocalStorage.setItem(
    SHEETS_STORAGE_KEY,
    JSON.stringify([...existingSheets, sheetMeta]),
  );
  window.dispatchEvent(new Event(SHEETS_UPDATED_EVENT));
  window.dispatchEvent(new Event("storage"));

  const targetGroupId = overrideGroupId || hireling.groupId;
  if (targetGroupId) {
    assignSheetToGroup(sheetId, targetGroupId);
  } else {
    assignSheetToDefaultGroup(sheetId);
  }

  const baseChar = createNewCharacter({
    id: sheetId,
    name: sheetMeta.name,
    race: sheetMeta.race,
    charClass: sheetMeta.class,
    level: sheetMeta.level,
    portrait: sheetMeta.portrait,
  });

  const fullCharacter = {
    ...baseChar,
    sheetType: "npc" as const,
    ac: { head: 0, main: acMain },
    hp: { current: hpMax, max: hpMax, temp: 0 },
    stats: {
      ...baseChar.stats,
      bth: Math.max(0, Math.floor(sheetMeta.level / 2)),
    },
    info: {
      ...baseChar.info,
      disposition: hireling.disposition,
      title: CATEGORY_TITLES[hireling.category],
    },
    notes: buildNpcNotesMarkdown(hireling),
  };

  saveCharacterToStorage(
    fullCharacter,
    {
      level: {
        lv0: 0,
        lv1: 0,
        lv2: 0,
        lv3: 0,
        lv4: 0,
        lv5: 0,
        lv6: 0,
        lv7: 0,
        lv8: 0,
        lv9: 0,
      },
      known: [],
    },
    {
      weapons: [],
      equipments: [],
      items: [],
    },
  );

  updateHirelingRecord(hireling.id, {
    linkedSheetId: sheetId,
    ...(targetGroupId ? { groupId: targetGroupId } : {}),
  });

  return { ok: true, sheetId };
}

export function buildHirelingSummaryText(params: {
  profile: NpcLifeProfile;
  categoryLabel: string;
  role: string;
  level?: number;
  quantity?: number;
  costSummary: string;
  timeSummary?: string;
  difficultySummary?: string;
  extraLines?: string[];
}): string {
  const lines = [
    `# ${params.profile.name} — ${params.role}`,
    `**Categoria**: ${params.categoryLabel}`,
    `**Raça**: ${params.profile.race}${params.level ? ` · **Nível**: ${params.level}` : ""}${params.quantity && params.quantity > 1 ? ` · **Quantidade**: ${params.quantity}` : ""}`,
    `**Disposição**: ${params.profile.disposition}`,
    `**Antecedente**: ${params.profile.background}`,
    `**Personalidade**: ${params.profile.personality.join(", ")}`,
    `**Custo**: ${params.costSummary}`,
  ];
  if (params.timeSummary) {
    lines.push(`**Tempo**: ${params.timeSummary}`);
  }
  if (params.difficultySummary) {
    lines.push(`**Dificuldade / Teste**: ${params.difficultySummary}`);
  }
  if (params.extraLines?.length) {
    lines.push(...params.extraLines);
  }
  return lines.join("\n");
}
