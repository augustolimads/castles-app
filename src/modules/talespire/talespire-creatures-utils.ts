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
 * os morphs/escala/stats originais da mini copiada com o Nome, PV atual/máximo e isUnique da ficha.
 * Conforme a documentação oficial, o campo `id` não é usado em createBlueprint.
 */
export function buildCreatureInfoForSheet(
  baseInfo: TaleSpireCreatureInfo,
  sheet: SheetSyncSnapshot,
  isUnique: boolean,
): TaleSpireCreatureInfo {
  const { id: _unusedId, ...rest } = baseInfo;
  const trimmedName = sheet.name.trim();
  const effectiveName = trimmedName || baseInfo.name || "Personagem";

  const maxHp = Math.max(0, Number(sheet.hp.max) || 0);
  const currentHp = Number(sheet.hp.current) || 0;

  return {
    ...rest,
    isUnique,
    name: effectiveName,
    nameSet: Boolean(effectiveName),
    hp: {
      name: baseInfo.hp?.name || "HP",
      value: currentHp,
      max: maxHp > 0 ? maxHp : Math.max(1, currentHp),
    },
  };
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
