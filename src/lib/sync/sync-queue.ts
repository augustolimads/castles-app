/**
 * Sistema de fila de sincronização para operações pendentes
 *
 * Usado para enfileirar operações quando offline, em debounce ou quando há erro de rede.
 * A fila é persistida no localStorage e processada quando a conexão é restaurada.
 */

import { useSyncStatusStore } from "./sync-status-store";
import type { SyncOperation, SyncQueueItem } from "./types";

const SYNC_QUEUE_KEY = "sync-queue";
export const MAX_RETRIES = 3;

/**
 * Obtém a fila de sincronização do localStorage
 */
export function getQueue(): SyncQueueItem[] {
  if (typeof window === "undefined") return [];

  try {
    const queueData = localStorage.getItem(SYNC_QUEUE_KEY);
    if (!queueData) return [];

    const queue = JSON.parse(queueData) as SyncQueueItem[];
    return Array.isArray(queue) ? queue : [];
  } catch (error) {
    console.error("[SyncQueue] Erro ao ler fila:", error);
    return [];
  }
}

/**
 * Salva a fila de sincronização no localStorage
 */
function saveQueue(queue: SyncQueueItem[]): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
    useSyncStatusStore.getState().setPendingChanges(queue.length);
  } catch (error) {
    console.error("[SyncQueue] Erro ao salvar fila:", error);
  }
}

/**
 * Adiciona uma operação à fila de sincronização (consolidando por dataKey)
 */
export function addToQueue(operation: SyncOperation): void {
  const queue = getQueue();
  const existingIndex = queue.findIndex(
    (item) => item.dataKey === operation.dataKey,
  );

  const queueItem: SyncQueueItem = {
    ...operation,
    retries: 0,
    lastError: undefined,
  };

  if (existingIndex !== -1) {
    queue[existingIndex] = queueItem;
  } else {
    queue.push(queueItem);
  }

  saveQueue(queue);
}

/**
 * Remove uma operação da fila pelo ID (após sync bem-sucedida)
 */
export function removeFromQueue(operationId: string): void {
  const queue = getQueue();
  const filtered = queue.filter((item) => item.id !== operationId);

  if (filtered.length !== queue.length) {
    saveQueue(filtered);
  }
}

/**
 * Remove uma operação da fila pela chave dataKey
 */
export function removeFromQueueByKey(dataKey: string): void {
  const queue = getQueue();
  const filtered = queue.filter((item) => item.dataKey !== dataKey);

  if (filtered.length !== queue.length) {
    saveQueue(filtered);
  }
}

/**
 * Verifica se existe operação pendente para uma chave específica
 */
export function hasPendingKey(dataKey: string): boolean {
  return getQueue().some((item) => item.dataKey === dataKey);
}

/**
 * Atualiza uma operação na fila (após erro/retry)
 */
export function updateQueueItem(
  operationId: string,
  updates: Partial<SyncQueueItem>,
): void {
  const queue = getQueue();
  const index = queue.findIndex((item) => item.id === operationId);

  if (index !== -1) {
    queue[index] = { ...queue[index], ...updates };
    saveQueue(queue);
  }
}

/**
 * Incrementa o contador de retries de uma operação.
 * Retorna `true` se a operação foi descartada por exceder MAX_RETRIES.
 */
export function incrementRetries(operationId: string, error?: string): boolean {
  const queue = getQueue();
  const index = queue.findIndex((item) => item.id === operationId);

  if (index === -1) return false;

  const item = queue[index];
  item.retries += 1;
  item.lastError = error;

  let dropped = false;
  if (item.retries >= MAX_RETRIES) {
    console.error(
      `[SyncQueue] Operação ${operationId} (${item.dataKey}) excedeu ${MAX_RETRIES} tentativas, removendo da fila`,
    );
    queue.splice(index, 1);
    dropped = true;
  }

  saveQueue(queue);
  return dropped;
}

/**
 * Limpa a fila de sincronização
 */
export function clearQueue(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SYNC_QUEUE_KEY);
  useSyncStatusStore.getState().setPendingChanges(0);
}

/**
 * Obtém estatísticas da fila
 */
export function getQueueStats(): {
  total: number;
  upserts: number;
  deletes: number;
  retried: number;
} {
  const queue = getQueue();

  return {
    total: queue.length,
    upserts: queue.filter((item) => item.action === "upsert").length,
    deletes: queue.filter((item) => item.action === "delete").length,
    retried: queue.filter((item) => item.retries > 0).length,
  };
}
