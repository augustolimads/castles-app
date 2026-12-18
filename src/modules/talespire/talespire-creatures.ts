"use client";

import {
  buildCreatureInfoForSheet,
  isTaleSpireCreatureApiError,
  type SheetSyncSnapshot,
} from "./talespire-creatures-utils";
import { getTaleSpireApi, submitTaleSpireDeeplink } from "./talespire-service";
import { isTaleSpireDeeplink } from "./talespire-utils";
import type { TaleSpireMiniData } from "./types";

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
      via: "ts-api" | "ts-urls" | "deeplink";
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Captura a miniatura atualmente selecionada no TaleSpire usando:
 * TS.creatures.getSelectedCreatures() -> TS.creatures.getMoreInfo() -> TS.creatures.createBlueprint()
 */
export async function captureSelectedTaleSpireMini(): Promise<CaptureMiniResult> {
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

    const blueprintUrl = await api.creatures.createBlueprint(info);
    if (isTaleSpireCreatureApiError(blueprintUrl)) {
      return {
        ok: false,
        error: `Não foi possível gerar a blueprint da miniatura (${blueprintUrl.cause}).`,
      };
    }

    if (
      typeof blueprintUrl !== "string" ||
      !isTaleSpireDeeplink(blueprintUrl)
    ) {
      return {
        ok: false,
        error: "O TaleSpire não retornou uma URL de blueprint válida.",
      };
    }

    const { id: _unusedId, ...cleanInfo } = info;

    return {
      ok: true,
      selectedCount: selected.length,
      mini: {
        blueprintUrl,
        creatureInfo: cleanInfo,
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

  if (
    typeof api?.creatures?.createBlueprint === "function" &&
    mini.creatureInfo
  ) {
    try {
      const updatedInfo = buildCreatureInfoForSheet(
        mini.creatureInfo,
        sheet,
        mini.isUnique,
      );
      const regenerated = await api.creatures.createBlueprint(updatedInfo);
      if (
        !isTaleSpireCreatureApiError(regenerated) &&
        typeof regenerated === "string" &&
        isTaleSpireDeeplink(regenerated)
      ) {
        targetUrl = regenerated;
        syncedWithSheet = true;
      }
    } catch (error) {
      console.warn(
        "[TaleSpire] Falha ao regenerar blueprint atualizada, usando blueprint salva:",
        error,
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
    via: dispatch.via,
  };
}
