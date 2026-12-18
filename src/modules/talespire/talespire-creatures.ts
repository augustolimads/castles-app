"use client";

import {
  buildCreatureInfoForSheet,
  isTaleSpireCreatureApiError,
  type SheetSyncSnapshot,
} from "./talespire-creatures-utils";
import { getTaleSpireApi, submitTaleSpireDeeplink } from "./talespire-service";
import { isTaleSpireDeeplink } from "./talespire-utils";
import type {
  TaleSpireCreatureInfo,
  TaleSpireCreaturesApi,
  TaleSpireMiniData,
} from "./types";

const ZERO_GUID = "00000000-0000-0000-0000-000000000000";

export type CaptureMiniResult =
  | {
      ok: true;
      mini: TaleSpireMiniData;
      selectedCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export type InvokeMiniResult =
  | {
      ok: true;
      blueprintUrl: string;
      syncedWithSheet: boolean;
      syncError?: string;
      via: "ts-api" | "ts-urls" | "deeplink";
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Tenta gerar a blueprint atualizada com Nome/PV da ficha lidando com variações
 * na validação do campo `id` em diferentes builds do TaleSpire (mantendo `id`,
 * usando GUID zerado, string vazia ou omitindo `id`).
 */
async function createSyncedBlueprintWithRetry(
  creaturesApi: TaleSpireCreaturesApi,
  baseInfo: TaleSpireCreatureInfo,
  sheet: SheetSyncSnapshot,
  isUnique: boolean,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const idCandidates: Array<string | null> = [];
  if (typeof baseInfo.id === "string" && baseInfo.id.trim()) {
    idCandidates.push(baseInfo.id);
  }
  idCandidates.push(ZERO_GUID, "", null);

  let lastError = "Resposta inválida ao gerar blueprint.";

  for (const idOverride of idCandidates) {
    const payload = buildCreatureInfoForSheet(
      baseInfo,
      sheet,
      isUnique,
      idOverride,
    );
    try {
      const result = await creaturesApi.createBlueprint(payload);
      if (isTaleSpireCreatureApiError(result)) {
        lastError = result.cause;
        console.warn(
          "[TaleSpire] createBlueprint recusado (tentando variação):",
          { idOverride, cause: result.cause },
        );
        continue;
      }
      if (typeof result === "string" && isTaleSpireDeeplink(result)) {
        return { ok: true, url: result };
      }
      lastError = "TaleSpire retornou uma blueprint vazia ou inválida.";
    } catch (error) {
      lastError =
        error instanceof Error
          ? error.message
          : "Erro ao chamar createBlueprint.";
      console.warn(
        "[TaleSpire] Exceção em createBlueprint (tentando variação):",
        { idOverride, error },
      );
    }
  }

  return { ok: false, error: lastError };
}

/**
 * Captura a miniatura atualmente selecionada no TaleSpire usando:
 * TS.creatures.getSelectedCreatures() -> TS.creatures.getMoreInfo() -> TS.creatures.createBlueprint()
 *
 * Quando `sheet` é fornecido com Nome/PV preenchidos, já gera a blueprint inicial
 * sincronizada com os valores da ficha.
 */
export async function captureSelectedTaleSpireMini(
  sheet?: SheetSyncSnapshot,
): Promise<CaptureMiniResult> {
  const api = getTaleSpireApi();
  if (
    typeof api?.creatures?.getSelectedCreatures !== "function" ||
    typeof api?.creatures?.getMoreInfo !== "function" ||
    typeof api?.creatures?.createBlueprint !== "function"
  ) {
    return {
      ok: false,
      error:
        "A API TS.creatures só está disponível rodando o app dentro do painel de Symbiotes do TaleSpire.",
    };
  }

  try {
    const selected = await api.creatures.getSelectedCreatures();
    if (isTaleSpireCreatureApiError(selected)) {
      return {
        ok: false,
        error: `Não foi possível ler a seleção do TaleSpire (${selected.cause}).`,
      };
    }

    if (!Array.isArray(selected) || selected.length === 0) {
      return {
        ok: false,
        error:
          "Nenhuma miniatura selecionada no TaleSpire. Selecione uma figura no tabuleiro primeiro.",
      };
    }

    const firstFragment = selected[0];
    const infos = await api.creatures.getMoreInfo([firstFragment]);
    if (isTaleSpireCreatureApiError(infos)) {
      return {
        ok: false,
        error: `Sem permissão ou erro ao ler dados da miniatura (${infos.cause}).`,
      };
    }

    const info = Array.isArray(infos) ? infos[0] : undefined;
    if (!info || !Array.isArray(info.morphs) || info.morphs.length === 0) {
      return {
        ok: false,
        error:
          "Não foi possível obter os dados da miniatura selecionada (verifique se você tem permissão ou é GM).",
      };
    }

    // Se a ficha já tiver Nome/PV preenchidos, gera a blueprint inicial já com esses dados
    let blueprintUrl: string | null = null;
    if (
      sheet &&
      (sheet.name.trim() || sheet.hp.max > 1 || sheet.hp.current > 1)
    ) {
      const synced = await createSyncedBlueprintWithRetry(
        api.creatures,
        info,
        sheet,
        Boolean(info.isUnique),
      );
      if (synced.ok) {
        blueprintUrl = synced.url;
      }
    }

    if (!blueprintUrl) {
      const rawBlueprint = await api.creatures.createBlueprint(info);
      if (isTaleSpireCreatureApiError(rawBlueprint)) {
        return {
          ok: false,
          error: `Não foi possível gerar a blueprint da miniatura (${rawBlueprint.cause}).`,
        };
      }
      if (
        typeof rawBlueprint !== "string" ||
        !isTaleSpireDeeplink(rawBlueprint)
      ) {
        return {
          ok: false,
          error: "O TaleSpire não retornou uma URL de blueprint válida.",
        };
      }
      blueprintUrl = rawBlueprint;
    }

    return {
      ok: true,
      selectedCount: selected.length,
      mini: {
        blueprintUrl,
        // Preserva o creatureInfo completo (incluindo id e estrutura exata de hp/stats)
        creatureInfo: info,
        originalName: info.name?.trim() || undefined,
        isUnique: Boolean(info.isUnique),
        linkedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error("[TaleSpire] Erro ao capturar miniatura:", error);
    return {
      ok: false,
      error: "Erro inesperado ao capturar a miniatura do TaleSpire.",
    };
  }
}

/**
 * Invoca a miniatura salva na ficha dentro do TaleSpire:
 * - Quando rodando dentro do Symbiote com TS.creatures.createBlueprint e creatureInfo salvo,
 *   gera uma blueprint atualizada com Nome, PV atual/máximo e flag isUnique da ficha.
 * - Caso contrário (fora do Symbiote ou link colado manualmente), dispara a blueprintUrl salva.
 */
export async function invokeTaleSpireMini(
  mini: TaleSpireMiniData,
  sheet: SheetSyncSnapshot,
): Promise<InvokeMiniResult> {
  const api = getTaleSpireApi();
  let targetUrl = mini.blueprintUrl;
  let syncedWithSheet = false;
  let syncError: string | undefined;

  if (
    typeof api?.creatures?.createBlueprint === "function" &&
    mini.creatureInfo
  ) {
    const regenerated = await createSyncedBlueprintWithRetry(
      api.creatures,
      mini.creatureInfo,
      sheet,
      mini.isUnique,
    );
    if (regenerated.ok) {
      targetUrl = regenerated.url;
      syncedWithSheet = true;
    } else {
      syncError = regenerated.error;
      console.error(
        "[TaleSpire] Não foi possível sincronizar Nome/PV na blueprint:",
        regenerated.error,
      );
    }
  }

  if (!isTaleSpireDeeplink(targetUrl)) {
    return {
      ok: false,
      error: "Nenhuma blueprint talespire:// válida vinculada a esta ficha.",
    };
  }

  const dispatch = await submitTaleSpireDeeplink(targetUrl);
  if (!dispatch.dispatched || !dispatch.via) {
    return {
      ok: false,
      error:
        dispatch.error ?? "Não foi possível invocar a miniatura no TaleSpire.",
    };
  }

  return {
    ok: true,
    blueprintUrl: targetUrl,
    syncedWithSheet,
    syncError,
    via: dispatch.via,
  };
}
