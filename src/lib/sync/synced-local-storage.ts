/**
 * Wrapper transparente do localStorage com sincronização automática (Cloud Firestore)
 *
 * Comportamento:
 * - Se online + autenticado + cloud sync ativa → enfileira e sincroniza com debounce
 * - Se offline → mantém na fila persistente para envio ao reconectar
 * - Se desativada ou não autenticado → salva apenas localmente (mantendo timestamps locais)
 */

import React from "react";
import { saveData, scheduleDeleteSync } from "./sync-manager";
import { isSyncableKey } from "./types";

/**
 * Wrapper do localStorage com sincronização automática
 */
export const syncedLocalStorage = {
  /**
   * Lê um item do localStorage (sem sync)
   */
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(key);
  },

  /**
   * Salva um item no localStorage E sincroniza
   */
  setItem(key: string, value: string): void {
    if (typeof window === "undefined") return;

    if (isSyncableKey(key)) {
      try {
        const parsed = JSON.parse(value);
        saveData(key, parsed, value);
      } catch {
        // Se não é JSON, salvar preservando a string original
        saveData(key, value, value);
      }
    } else {
      localStorage.setItem(key, value);
    }
  },

  /**
   * Remove um item do localStorage E sincroniza a exclusão
   */
  removeItem(key: string): void {
    if (typeof window === "undefined") return;

    if (isSyncableKey(key)) {
      scheduleDeleteSync(key);
    } else {
      localStorage.removeItem(key);
    }
  },

  /**
   * Limpa todo o localStorage (NÃO sincroniza - perigoso!)
   */
  clear(): void {
    if (typeof window === "undefined") return;
    console.warn(
      "[SyncedLocalStorage] clear() não sincroniza - use com cuidado!",
    );
    localStorage.clear();
  },

  /**
   * Obtém o número de itens no localStorage
   */
  get length(): number {
    if (typeof window === "undefined") return 0;
    return localStorage.length;
  },

  /**
   * Obtém a chave do item no índice especificado
   */
  key(index: number): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.key(index);
  },
};

/**
 * Hook React para usar o syncedLocalStorage com re-render automático
 */
export function useSyncedLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T) => void] {
  const [storedValue, setStoredValue] = React.useState<T>(() => {
    try {
      const item = syncedLocalStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = (value: T) => {
    try {
      setStoredValue(value);
      syncedLocalStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`[useSyncedLocalStorage] Erro ao salvar ${key}:`, error);
    }
  };

  return [storedValue, setValue];
}
