"use client";

import { isTaleSpireCreatureApiError } from "./talespire-creatures-utils";
import { getTaleSpireApi } from "./talespire-service";
import type { TaleSpireContentPackInfo } from "./types";

let cachedPackInfos: TaleSpireContentPackInfo[] | null = null;
let inFlightPackInfosPromise: Promise<
  TaleSpireContentPackInfo[] | null
> | null = null;

/**
 * Carrega e faz cache em memória dos Content Packs do TaleSpire na sessão atual,
 * evitando múltiplas consultas repetidas ao renderizar vários cards/retratos.
 */
async function loadCachedContentPackInfos(): Promise<
  TaleSpireContentPackInfo[] | null
> {
  if (cachedPackInfos) {
    return cachedPackInfos;
  }

  const api = getTaleSpireApi();
  if (
    typeof api?.contentPacks?.getContentPacks !== "function" ||
    typeof api?.contentPacks?.getMoreInfo !== "function"
  ) {
    return null;
  }

  if (inFlightPackInfosPromise) {
    return inFlightPackInfosPromise;
  }

  inFlightPackInfosPromise = (async () => {
    try {
      const fragments = await api.contentPacks?.getContentPacks();
      if (
        !fragments ||
        isTaleSpireCreatureApiError(fragments) ||
        !Array.isArray(fragments) ||
        fragments.length === 0
      ) {
        return null;
      }

      const infos = await api.contentPacks?.getMoreInfo(fragments);
      if (
        !infos ||
        isTaleSpireCreatureApiError(infos) ||
        !Array.isArray(infos)
      ) {
        return null;
      }

      cachedPackInfos = infos;
      return infos;
    } catch (error) {
      console.warn("[TaleSpire] Erro ao carregar contentPacks:", error);
      return null;
    } finally {
      inFlightPackInfosPromise = null;
    }
  })();

  return inFlightPackInfosPromise;
}

/**
 * Cria o elemento DOM oficial da thumbnail de uma miniatura do TaleSpire
 * a partir do seu boardAssetId usando TS.contentPacks.
 * Retorna null fora do Symbiote ou se o asset não for encontrado.
 */
export async function createTaleSpireMiniThumbnailElement(
  boardAssetId: string,
  size = 128,
): Promise<HTMLElement | null> {
  const trimmedId = boardAssetId.trim();
  if (!trimmedId) return null;

  const api = getTaleSpireApi();
  if (
    typeof api?.contentPacks?.findBoardObjectInPacks !== "function" ||
    typeof api?.contentPacks?.createThumbnailElementForBoardObject !==
      "function"
  ) {
    return null;
  }

  const packInfos = await loadCachedContentPackInfos();
  if (!packInfos || packInfos.length === 0) {
    return null;
  }

  try {
    const found = await Promise.resolve(
      api.contentPacks.findBoardObjectInPacks(trimmedId, packInfos),
    );
    if (!found || isTaleSpireCreatureApiError(found)) {
      return null;
    }

    const tryCreate = async (
      candidate: unknown,
    ): Promise<HTMLElement | null> => {
      try {
        const el = await Promise.resolve(
          api.contentPacks?.createThumbnailElementForBoardObject(
            candidate,
            size,
          ),
        );
        return el && el instanceof HTMLElement ? el : null;
      } catch {
        return null;
      }
    };

    const directElement = await tryCreate(found);
    if (directElement) {
      return directElement;
    }

    if (
      typeof found === "object" &&
      found !== null &&
      "boardObject" in found &&
      (found as { boardObject?: unknown }).boardObject
    ) {
      return await tryCreate((found as { boardObject: unknown }).boardObject);
    }

    return null;
  } catch (error) {
    console.warn(
      "[TaleSpire] Não foi possível gerar thumbnail da miniatura:",
      error,
    );
    return null;
  }
}

export function clearTaleSpireContentPackCache() {
  cachedPackInfos = null;
}
