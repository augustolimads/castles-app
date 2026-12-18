import { isTaleSpireDeeplink } from "./talespire-utils";
import type {
  TaleSpireApiError,
  TaleSpireCreatureInfo,
  TaleSpireMiniData,
} from "./types";

export interface SheetSyncSnapshot {
  name: string;
  hp: {
    current: number;
    max: number;
    temp?: number;
  };
}

/**
 * Monta um creatureInfo atualizado para TS.creatures.createBlueprint combinando
 * os campos originais da mini copiada (morphs, escala, stats, etc.) com o Nome,
 * PV atual/máximo e isUnique da ficha.
 */
export function buildCreatureInfoForSheet(
  baseInfo: TaleSpireCreatureInfo,
  sheet: SheetSyncSnapshot,
  isUnique: boolean,
  idOverride?: string | null,
): TaleSpireCreatureInfo {
  const trimmedName = sheet.name.trim();
  const effectiveName = trimmedName || baseInfo.name || "Personagem";

  const parsedMaxHp = Number(sheet.hp.max);
  const parsedCurrentHp = Number(sheet.hp.current);
  const maxHp = Number.isFinite(parsedMaxHp) ? Math.max(0, parsedMaxHp) : 0;
  const currentHp = Number.isFinite(parsedCurrentHp) ? parsedCurrentHp : 0;
  const effectiveMaxHp = maxHp > 0 ? maxHp : Math.max(1, currentHp);

  const baseHp = (baseInfo.hp ?? {}) as unknown as Record<string, unknown>;
  const updatedHp: TaleSpireCreatureInfo["hp"] = {
    ...baseHp,
    name: typeof baseHp.name === "string" ? baseHp.name : "HP",
    value: currentHp,
    max: effectiveMaxHp,
  };
  if ("current" in baseHp) {
    (updatedHp as unknown as Record<string, unknown>).current = currentHp;
  }

  const next: TaleSpireCreatureInfo = {
    ...baseInfo,
    isUnique,
    name: effectiveName,
    nameSet: Boolean(effectiveName),
    hp: updatedHp,
  };

  if (idOverride === null) {
    delete next.id;
  } else if (typeof idOverride === "string") {
    next.id = idOverride;
  }

  return next;
}

/**
 * Cria um objeto TaleSpireMiniData validado a partir de uma URL talespire:// colada manualmente.
 */
export function buildManualTaleSpireMini(
  rawUrl: string,
  options?: { isUnique?: boolean; originalName?: string },
): { ok: true; mini: TaleSpireMiniData } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!isTaleSpireDeeplink(trimmed)) {
    return {
      ok: false,
      error: "Informe uma URL de blueprint válida iniciada por talespire://.",
    };
  }

  return {
    ok: true,
    mini: {
      blueprintUrl: trimmed,
      originalName: options?.originalName?.trim() || undefined,
      isUnique: options?.isUnique ?? true,
      linkedAt: new Date().toISOString(),
    },
  };
}

/**
 * Extrai o boardAssetId ativo de uma miniatura TaleSpire salva na ficha
 * (morphs[activeMorphIndex].boardAssetId, com fallback para morphs[0]).
 */
export function getActiveMiniBoardAssetId(
  mini?: TaleSpireMiniData | null,
): string | undefined {
  const info = mini?.creatureInfo;
  if (!info || !Array.isArray(info.morphs) || info.morphs.length === 0) {
    return undefined;
  }
  const active = info.morphs[info.activeMorphIndex] ?? info.morphs[0];
  const assetId = active?.boardAssetId?.trim();
  return assetId || undefined;
}

/**
 * Verifica se a resposta de uma chamada TS API é um erro { cause: string }.
 */
export function isTaleSpireCreatureApiError(
  value: unknown,
): value is TaleSpireApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "cause" in value &&
    typeof (value as TaleSpireApiError).cause === "string"
  );
}
