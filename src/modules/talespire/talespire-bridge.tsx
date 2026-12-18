"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { useConfig } from "@/hooks/use-config";
import { useRollLogStore } from "@/modules/rolagens/data/roll-log-store";
import { getTaleSpireApi, submitTaleSpireDeeplink } from "./talespire-service";
import { useTaleSpireRuntimeStore } from "./talespire-store";
import {
  convertTaleSpireResultsToRollLogEntry,
  isTaleSpireDeeplink,
} from "./talespire-utils";
import type {
  TaleSpireRollEvent,
  TaleSpireRollRemovedPayload,
  TaleSpireRollResultsPayload,
  TaleSpireStateChangeEvent,
} from "./types";

function syncApiCapabilities(lastStateEvent?: string | null) {
  const api = getTaleSpireApi();
  const hasApi = api !== null;
  useTaleSpireRuntimeStore.getState().setEnvironmentStatus({
    isInsideTaleSpire: hasApi || lastStateEvent === "hasInitialized",
    hasInitialized: lastStateEvent === "hasInitialized" ? true : undefined,
    hasDiceApi: Boolean(api?.dice?.putDiceInTray),
    hasUrlsApi: Boolean(api?.urls?.submit),
    hasCreaturesApi:
      typeof api?.creatures?.getSelectedCreatures === "function" &&
      typeof api?.creatures?.getMoreInfo === "function" &&
      typeof api?.creatures?.createBlueprint === "function",
    hasContentPacksApi:
      typeof api?.contentPacks?.getContentPacks === "function" &&
      typeof api?.contentPacks?.getMoreInfo === "function" &&
      typeof api?.contentPacks?.findBoardObjectInPacks === "function" &&
      typeof api?.contentPacks?.createThumbnailElementForBoardObject ===
        "function",
    lastStateEvent,
  });
}

function processStateChangeEvent(event: TaleSpireStateChangeEvent) {
  const kind = event?.kind ?? null;
  syncApiCapabilities(kind);
}

function processRollEvent(event: TaleSpireRollEvent) {
  if (!event || !event.payload) return;

  const runtime = useTaleSpireRuntimeStore.getState();

  if (event.kind === "rollRemoved") {
    const payload = event.payload as TaleSpireRollRemovedPayload;
    if (payload.rollId) {
      const pending = runtime.consumePendingRoll(payload.rollId);
      pending?.onRemoved?.();
    }
    return;
  }

  if (event.kind === "rollResults") {
    const payload = event.payload as TaleSpireRollResultsPayload;
    if (!payload.resultsGroups || payload.resultsGroups.length === 0) return;

    const pending = payload.rollId
      ? runtime.consumePendingRoll(payload.rollId)
      : undefined;

    const { enableTaleSpireSymbiote } = useConfig.getState();

    // Registra no histórico se foi uma rolagem disparada pelo app ou se o Modo Symbiote estiver ativo
    if (pending || enableTaleSpireSymbiote) {
      const entry = convertTaleSpireResultsToRollLogEntry({
        rollId: payload.rollId,
        formula: pending?.formula,
        label: pending?.label,
        resultsGroups: payload.resultsGroups,
      });

      useRollLogStore.getState().addEntry(entry);

      if (pending?.onResolved) {
        const primaryTotal = entry.groups[0]?.total ?? entry.grandTotal;
        pending.onResolved(primaryTotal, payload.resultsGroups);
      }
    }
  }
}

/**
 * Componente montado globalmente no RootLayout.
 * - Expõe as funções globais de assinatura declaradas no manifest.json do Symbiote
 *   (handleTaleSpireStateChange e handleTaleSpireRollResult).
 * - Detecta automaticamente quando o app está rodando dentro do TaleSpire WebView.
 * - Intercepta cliques em links talespire:// para rotear diretamente via TS.urls.submit.
 */
export function TaleSpireBridge() {
  useEffect(() => {
    window.handleTaleSpireStateChange = processStateChangeEvent;
    window.handleTaleSpireRollResult = processRollEvent;

    // Drena eventos que possam ter chegado antes da hidratação do React
    const buffer = window.__castlesTaleSpireEventBuffer;
    if (buffer) {
      buffer.states.splice(0).forEach(processStateChangeEvent);
      buffer.rolls.splice(0).forEach(processRollEvent);
    }

    syncApiCapabilities();

    // Polling breve nos primeiros segundos caso a injeção do objeto TS aconteça logo após DOMContentLoaded
    const checkTimers = [250, 1000, 2500].map((delay) =>
      window.setTimeout(() => syncApiCapabilities(), delay),
    );

    const handleDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!isTaleSpireDeeplink(href)) return;

      const api = getTaleSpireApi();
      // Dentro do Symbiote, sempre envia diretamente pela API TS.urls.submit (sem passar pelo TaleSpireUrlRelay externo)
      if (api?.urls?.submit && href) {
        event.preventDefault();
        void submitTaleSpireDeeplink(href).then((res) => {
          if (!res.dispatched && res.error) {
            toast.error(res.error);
          }
        });
      }
    };

    document.addEventListener("click", handleDocumentClick);

    return () => {
      for (const id of checkTimers) {
        window.clearTimeout(id);
      }
      document.removeEventListener("click", handleDocumentClick);
    };
  }, []);

  return null;
}
