"use client";

import { toast } from "sonner";
import { useConfig } from "@/hooks/use-config";
import { useRollLogStore } from "@/modules/rolagens/data/roll-log-store";
import { evaluateRollFormula } from "@/modules/rolagens/domain/dice-engine";
import type { RollLogEntry } from "@/modules/rolagens/domain/types";
import { useTaleSpireRuntimeStore } from "./talespire-store";
import {
  convertFormulaToTaleSpire,
  isTaleSpireDeeplink,
} from "./talespire-utils";
import type {
  TaleSpireApiError,
  TaleSpireDispatchResult,
  TaleSpireGlobalApi,
  TaleSpireRollResultsGroup,
} from "./types";

/**
 * Obtém a referência do objeto global TS injetado pelo TaleSpire Symbiote (se disponível).
 */
export function getTaleSpireApi(): TaleSpireGlobalApi | null {
  if (typeof window === "undefined") return null;
  return window.TS ?? window.com?.bouncyrock?.talespire ?? null;
}

export function isTaleSpireApiAvailable(): boolean {
  return getTaleSpireApi() !== null;
}

function isTaleSpireApiError(value: unknown): value is TaleSpireApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "cause" in value &&
    typeof (value as TaleSpireApiError).cause === "string"
  );
}

/**
 * Dispara um deeplink talespire:// usando TS.urls.submit quando rodando dentro do Symbiote
 * ou via manipulador de protocolo do sistema operacional (<a> oculto) fora dele.
 */
export async function submitTaleSpireDeeplink(
  url: string,
): Promise<TaleSpireDispatchResult> {
  if (typeof window === "undefined") {
    return { dispatched: false, error: "Ambiente de navegador indisponível." };
  }

  const trimmed = url.trim();
  if (!isTaleSpireDeeplink(trimmed)) {
    return {
      dispatched: false,
      error: "URL inválida: o deeplink deve começar com talespire://",
    };
  }

  const tsApi = getTaleSpireApi();
  if (tsApi?.urls?.submit) {
    try {
      const response = await tsApi.urls.submit(trimmed);
      if (isTaleSpireApiError(response)) {
        return {
          dispatched: false,
          deeplink: trimmed,
          error: `TaleSpire recusou o deeplink (${response.cause}).`,
        };
      }
      return {
        dispatched: true,
        via: "ts-urls",
        deeplink: trimmed,
      };
    } catch (error) {
      console.error("[TaleSpire] Erro ao chamar TS.urls.submit:", error);
      // Continua para fallback via protocolo do navegador
    }
  }

  try {
    const link = document.createElement("a");
    link.href = trimmed;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return {
      dispatched: true,
      via: "deeplink",
      deeplink: trimmed,
    };
  } catch (error) {
    console.error("[TaleSpire] Erro ao disparar deeplink:", error);
    return {
      dispatched: false,
      deeplink: trimmed,
      error: "Não foi possível disparar o deeplink talespire://.",
    };
  }
}

export interface SendTaleSpireRollOptions {
  formula: string;
  label?: string;
  quiet?: boolean;
  onResolved?: (
    total: number,
    resultsGroups: TaleSpireRollResultsGroup[],
  ) => void;
  onRemoved?: () => void;
}

/**
 * Envia uma fórmula de dados diretamente ao TaleSpire:
 * 1) Se estiver dentro do Symbiote com TS.dice.putDiceInTray, usa a API nativa (recebe rollId e onRollResults).
 * 2) Caso contrário, envia o deeplink talespire://dice/... (via TS.urls.submit ou protocolo OS).
 */
export async function sendRollToTaleSpire(
  options: SendTaleSpireRollOptions,
): Promise<TaleSpireDispatchResult> {
  const converted = convertFormulaToTaleSpire(options.formula, options.label);
  if (!converted.ok) {
    return {
      dispatched: false,
      error: converted.error,
    };
  }

  const runtime = useTaleSpireRuntimeStore.getState();
  const tsApi = getTaleSpireApi();

  if (tsApi?.dice?.putDiceInTray) {
    try {
      const result = await tsApi.dice.putDiceInTray(
        converted.descriptors,
        Boolean(options.quiet),
      );

      if (!isTaleSpireApiError(result) && typeof result === "string") {
        const rollId = result;
        runtime.registerPendingRoll({
          rollId,
          formula: converted.normalizedFormula,
          label: options.label,
          onResolved: options.onResolved,
          onRemoved: options.onRemoved,
        });
        runtime.setLastDispatch({
          formula: converted.normalizedFormula,
          label: options.label,
          deeplink: converted.deeplink,
          via: "ts-api",
          rollId,
          sentAt: new Date().toISOString(),
        });
        return {
          dispatched: true,
          via: "ts-api",
          rollId,
          deeplink: converted.deeplink,
        };
      }

      if (isTaleSpireApiError(result)) {
        console.warn(
          "[TaleSpire] putDiceInTray retornou erro, tentando fallback via deeplink:",
          result.cause,
        );
      }
    } catch (error) {
      console.warn(
        "[TaleSpire] Falha em TS.dice.putDiceInTray, tentando fallback via deeplink:",
        error,
      );
    }
  }

  const deeplinkResult = await submitTaleSpireDeeplink(converted.deeplink);
  if (deeplinkResult.dispatched && deeplinkResult.via) {
    runtime.setLastDispatch({
      formula: converted.normalizedFormula,
      label: options.label,
      deeplink: converted.deeplink,
      via: deeplinkResult.via,
      sentAt: new Date().toISOString(),
    });
  }

  return deeplinkResult;
}

export interface UnifiedRollOptions {
  formula: string;
  label?: string;
  quiet?: boolean;
  /** Se true (padrão), exibe toasts de feedback ao usuário */
  showToast?: boolean;
  /** Se true (padrão), grava a rolagem local no log da sessão quando não for enviada ao TaleSpire */
  recordToLog?: boolean;
  /** Se true (padrão), quando uma fórmula for incompatível com o TaleSpire (ex.: d3), executa fallback local */
  fallbackToLocalOnUnsupported?: boolean;
  onTaleSpireResolved?: (
    total: number,
    resultsGroups: TaleSpireRollResultsGroup[],
  ) => void;
  onTaleSpireRemoved?: () => void;
}

export type UnifiedRollOutcome =
  | {
      ok: true;
      mode: "talespire";
      via: "ts-api" | "ts-urls" | "deeplink";
      deeplink: string;
      rollId?: string;
    }
  | {
      ok: true;
      mode: "local";
      entry: RollLogEntry;
      fallbackReason?: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Ponto único de disparo de rolagens da aplicação:
 * - Quando o Modo Symbiote do TaleSpire está ativado nas configurações, dispara a rolagem no TaleSpire.
 * - Quando está desativado (ou em fallback de dado incompatível), rola localmente e registra no log.
 */
export async function dispatchAppRoll(
  options: UnifiedRollOptions,
): Promise<UnifiedRollOutcome> {
  const {
    formula,
    label,
    quiet = false,
    showToast = true,
    recordToLog = true,
    fallbackToLocalOnUnsupported = true,
    onTaleSpireResolved,
    onTaleSpireRemoved,
  } = options;

  const { enableTaleSpireSymbiote } = useConfig.getState();

  if (enableTaleSpireSymbiote) {
    const tsResult = await sendRollToTaleSpire({
      formula,
      label,
      quiet,
      onResolved: onTaleSpireResolved,
      onRemoved: onTaleSpireRemoved,
    });

    if (tsResult.dispatched && tsResult.via && tsResult.deeplink) {
      if (showToast) {
        const title = label ? `${label}: ${formula}` : formula;
        toast.success(`Rolagem enviada ao TaleSpire`, {
          description:
            tsResult.via === "ts-api"
              ? `${title} (bandeja de dados do TaleSpire)`
              : `${title} (${tsResult.deeplink})`,
        });
      }
      return {
        ok: true,
        mode: "talespire",
        via: tsResult.via,
        deeplink: tsResult.deeplink,
        rollId: tsResult.rollId,
      };
    }

    if (!fallbackToLocalOnUnsupported) {
      if (showToast && tsResult.error) {
        toast.error(tsResult.error);
      }
      return {
        ok: false,
        error:
          tsResult.error ?? "Não foi possível enviar a rolagem ao TaleSpire.",
      };
    }

    // Fallback local quando a fórmula usa dados que o TaleSpire não possui (ex.: d2, d3, >40 dados)
    const localFallback = evaluateRollFormula(formula);
    if (!localFallback.ok) {
      if (showToast) {
        toast.error(tsResult.error ?? localFallback.error);
      }
      return { ok: false, error: tsResult.error ?? localFallback.error };
    }

    const entry: RollLogEntry = {
      ...localFallback.entry,
      label: label?.trim() || undefined,
      source: "local",
    };

    if (recordToLog) {
      useRollLogStore.getState().addEntry(entry);
    }

    if (showToast) {
      const summary =
        entry.groups.length > 1
          ? entry.groups.map((g) => g.total).join(", ")
          : String(entry.grandTotal);
      toast.warning(
        `Rolado localmente (${label ? `${label}: ` : ""}${summary})`,
        {
          description: tsResult.error,
        },
      );
    }

    return {
      ok: true,
      mode: "local",
      entry,
      fallbackReason: tsResult.error,
    };
  }

  // Modo padrão (local)
  const localResult = evaluateRollFormula(formula);
  if (!localResult.ok) {
    if (showToast) {
      toast.error(localResult.error);
    }
    return { ok: false, error: localResult.error };
  }

  const entry: RollLogEntry = {
    ...localResult.entry,
    label: label?.trim() || undefined,
    source: "local",
  };

  if (recordToLog) {
    useRollLogStore.getState().addEntry(entry);
  }

  if (showToast && label) {
    const summary =
      entry.groups.length > 1
        ? entry.groups.map((g) => g.total).join(", ")
        : String(entry.grandTotal);
    toast.success(`${label}: ${summary}`, {
      description: entry.formula,
    });
  }

  return {
    ok: true,
    mode: "local",
    entry,
  };
}
