/**
 * Motor de sincronização entre localStorage e Cloud Firestore
 *
 * Implementa sincronização bidirecional com fila persistente, debounce e
 * resolução de conflitos last-write-wins:
 * - Upload: envia dados locais → Firestore (com debounce e fila de retry)
 * - Download: baixa dados Firestore → localStorage (e notifica stores/UI)
 * - Deletes: fila é drenada antes do pull para nunca ressuscitar itens excluídos
 * - Conflitos: compara timestamps (objeto + mapa local sync-key-timestamps)
 */

import { signOut as firebaseSignOut } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { isAuthenticatedForSync } from "./auth-state";
import { isCloudSyncEnabled } from "./feature-flags";
import { normalizeTimestamp, resolveConflict } from "./sync-conflict-resolver";
import {
  addToQueue,
  getQueue,
  incrementRetries,
  removeFromQueue,
  removeFromQueueByKey,
} from "./sync-queue";
import { useSyncStatusStore } from "./sync-status-store";
import {
  getLocalKeyTimestamp,
  removeLocalKeyTimestamp,
  setLocalKeyTimestamp,
} from "./sync-timestamps";
import type { SyncOperation, SyncResult } from "./types";
import { getAllSyncableKeys, isSyncableKey } from "./types";

const MAX_RETRY_DELAY = 5000; // 5 segundos
const SYNC_OPERATION_TIMEOUT_MS = 15000; // 15 segundos
const SAVE_DEBOUNCE_MS = 1500;
const DELETE_DEBOUNCE_MS = 300;

export const SYNC_DOWNLOADED_EVENT = "castles-sync-downloaded";

const APP_REFRESH_EVENTS = [
  "storage",
  "sheets-updated",
  "sheet-groups-updated",
  "pinned-sheet-groups-updated",
  "containers-updated",
  "characters-updated",
  "tempo-calendar-updated",
  SYNC_DOWNLOADED_EVENT,
] as const;

class SyncTimeoutError extends Error {
  constructor(operation: string) {
    super(`Timeout na operação de sync: ${operation}`);
    this.name = "SyncTimeoutError";
  }
}

interface RemoteUserDataDoc {
  dataKey: string;
  dataValue: unknown;
  updatedAt?: string;
}

interface SyncToCloudOptions {
  requeueOnFailure?: boolean;
}

interface SyncToCloudResult {
  ok: boolean;
  authError: boolean;
  errorMessage?: string;
}

let scheduledFlushTimer: ReturnType<typeof setTimeout> | null = null;
let queueProcessingInFlight: Promise<void> | null = null;
let fullSyncInFlight: Promise<SyncResult> | null = null;
let needsQueueFollowUp = false;

function isOnline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine;
}

async function getCurrentUser(): Promise<{
  uid: string;
  email?: string | null;
} | null> {
  if (typeof window === "undefined") return null;

  const auth = getFirebaseAuth();
  if (!auth) return null;

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;

  return { uid: user.uid, email: user.email };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(retries: number): number {
  return Math.min(1000 * 2 ** retries, MAX_RETRY_DELAY);
}

async function withTimeout<T>(
  promise: PromiseLike<T>,
  operation: string,
  ms = SYNC_OPERATION_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new SyncTimeoutError(operation));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const code =
    "code" in error ? String((error as { code?: unknown }).code) : "";
  const message =
    "message" in error
      ? String((error as { message?: unknown }).message).toLowerCase()
      : "";

  return (
    code === "permission-denied" ||
    code === "unauthenticated" ||
    code.startsWith("auth/") ||
    message.includes("unauthenticated") ||
    message.includes("permission-denied") ||
    message.includes("token")
  );
}

async function signOutIfAuthError(error: unknown): Promise<void> {
  if (!isAuthError(error)) return;
  const auth = getFirebaseAuth();
  if (auth) {
    await firebaseSignOut(auth);
  }
}

function getFriendlySyncError(error: unknown): string {
  if (error instanceof SyncTimeoutError) {
    return "Sincronização demorou demais. Tentaremos novamente em breve.";
  }

  if (isAuthError(error)) {
    return "Sessão expirada. Faça login novamente para continuar sincronizando.";
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (
      message.includes("network") ||
      message.includes("fetch") ||
      message.includes("unavailable")
    ) {
      return "Erro de rede ao sincronizar. Mudanças ficaram na fila para nova tentativa.";
    }
  }

  return "Erro ao sincronizar com a nuvem. Tentaremos novamente em breve.";
}

/**
 * Remove valores `undefined` recursivamente, pois o Firestore SDK rejeita `undefined`.
 */
export function sanitizeForFirestore(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => {
      if (item === undefined) return null;
      // Firestore não suporta arrays aninhados (ex.: tuplas [x, y] legadas em boards-data)
      if (Array.isArray(item)) {
        if (
          item.length === 2 &&
          typeof item[0] === "number" &&
          typeof item[1] === "number"
        ) {
          return { x: item[0], y: item[1] };
        }
        return { items: sanitizeForFirestore(item) };
      }
      return sanitizeForFirestore(item);
    });
  }

  const sanitized: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      sanitized[k] = sanitizeForFirestore(v);
    }
  }
  return sanitized;
}

/**
 * Serializa um valor remoto/local para gravação no localStorage sem duplicar aspas
 * em strings puras.
 */
export function serializeForLocalStorage(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value);
}

function parseLocalStorageValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function areSerializedValuesEqual(
  localRaw: string,
  remoteValue: unknown,
): boolean {
  const remoteSerialized = serializeForLocalStorage(remoteValue);
  if (localRaw === remoteSerialized) return true;

  try {
    return JSON.stringify(JSON.parse(localRaw)) === JSON.stringify(remoteValue);
  } catch {
    return false;
  }
}

function getUserDataDocRef(uid: string, dataKey: string) {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase Firestore não configurado.");
  }
  return doc(db, "users", uid, "userData", encodeURIComponent(dataKey));
}

function notifyLocalStoresAfterSync(): void {
  if (typeof window === "undefined") return;

  for (const eventName of APP_REFRESH_EVENTS) {
    window.dispatchEvent(new Event(eventName));
  }
}

function clearScheduledFlush(): void {
  if (scheduledFlushTimer) {
    clearTimeout(scheduledFlushTimer);
    scheduledFlushTimer = null;
  }
}

/**
 * Agenda processamento com debounce da fila de sincronização.
 */
export function scheduleSyncQueueFlush(delayMs = SAVE_DEBOUNCE_MS): void {
  if (typeof window === "undefined") return;
  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) return;

  if (!isOnline()) {
    useSyncStatusStore.getState().setStatus("offline");
    return;
  }

  clearScheduledFlush();
  scheduledFlushTimer = setTimeout(() => {
    scheduledFlushTimer = null;
    void processSyncQueue();
  }, delayMs);
}

/**
 * Dispara imediatamente qualquer flush pendente em debounce (ex.: ao ocultar aba).
 */
export function flushScheduledSync(): void {
  if (!scheduledFlushTimer) return;
  clearScheduledFlush();
  if (isCloudSyncEnabled() && isAuthenticatedForSync() && isOnline()) {
    void processSyncQueue();
  }
}

async function syncToCloudInternal(
  dataKey: string,
  data: unknown,
  options: SyncToCloudOptions = {},
): Promise<SyncToCloudResult> {
  const { requeueOnFailure = true } = options;

  try {
    if (!isOnline()) {
      if (requeueOnFailure) {
        queueChange(dataKey, data);
      }
      return { ok: false, authError: false, errorMessage: "Offline" };
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      if (requeueOnFailure) {
        queueChange(dataKey, data);
      }
      return { ok: false, authError: true, errorMessage: "Não autenticado" };
    }

    useSyncStatusStore.getState().setCurrentOperation(`Enviando ${dataKey}`);
    const docRef = getUserDataDocRef(currentUser.uid, dataKey);

    if (data === null || data === undefined) {
      await withTimeout(deleteDoc(docRef), `delete:${dataKey}`);
      return { ok: true, authError: false };
    }

    const updatedAtIso = new Date().toISOString();
    const sanitized = sanitizeForFirestore(data);

    await withTimeout(
      setDoc(docRef, {
        dataKey,
        dataValue: sanitized,
        updatedAt: updatedAtIso,
      }),
      `upsert:${dataKey}`,
    );

    const updatedMs = normalizeTimestamp(updatedAtIso);
    if (updatedMs > 0) {
      setLocalKeyTimestamp(dataKey, updatedMs);
    }

    return { ok: true, authError: false };
  } catch (error) {
    console.error(`[SyncManager] Erro ao enviar ${dataKey}:`, error);
    const friendlyError = getFriendlySyncError(error);
    const authErr = isAuthError(error);
    useSyncStatusStore.getState().setError(friendlyError);
    await signOutIfAuthError(error);

    if (requeueOnFailure && !authErr) {
      queueChange(dataKey, data);
    }

    return { ok: false, authError: authErr, errorMessage: friendlyError };
  } finally {
    useSyncStatusStore.getState().setCurrentOperation(null);
  }
}

/**
 * UPLOAD: Envia um dado local para o Firestore
 */
export async function syncToCloud(
  dataKey: string,
  data: unknown,
  options?: SyncToCloudOptions,
): Promise<boolean> {
  const result = await syncToCloudInternal(dataKey, data, options);
  if (result.ok) {
    removeFromQueueByKey(dataKey);
  }
  return result.ok;
}

/**
 * DOWNLOAD: Baixa um dado do Firestore para localStorage
 */
export async function syncFromCloud(dataKey: string): Promise<unknown | null> {
  try {
    if (!isOnline()) {
      return null;
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return null;
    }

    useSyncStatusStore.getState().setCurrentOperation(`Baixando ${dataKey}`);
    const docRef = getUserDataDocRef(currentUser.uid, dataKey);
    const snap = await withTimeout(getDoc(docRef), `download:${dataKey}`);

    if (!snap.exists()) {
      return null;
    }

    const data = snap.data() as RemoteUserDataDoc;
    return data.dataValue;
  } catch (error) {
    console.error(`[SyncManager] Erro ao baixar ${dataKey}:`, error);
    useSyncStatusStore.getState().setError(getFriendlySyncError(error));
    await signOutIfAuthError(error);
    return null;
  } finally {
    useSyncStatusStore.getState().setCurrentOperation(null);
  }
}

/**
 * SYNC COMPLETA: Sincroniza todos os dados (push da fila + merge bidirecional)
 */
export async function fullSync(): Promise<SyncResult> {
  if (fullSyncInFlight) {
    return fullSyncInFlight;
  }

  const run = async (): Promise<SyncResult> => {
    const result: SyncResult = {
      success: false,
      uploaded: 0,
      downloaded: 0,
      conflicts: 0,
      errors: [],
    };

    try {
      if (!isOnline()) {
        useSyncStatusStore.getState().setStatus("offline");
        throw new Error("Offline - não é possível sincronizar");
      }

      const currentUser = await getCurrentUser();
      if (!currentUser) {
        throw new Error("Não autenticado - faça login primeiro");
      }

      const db = getFirebaseDb();
      if (!db) {
        throw new Error("Firebase Firestore não configurado");
      }

      // 0. Drenar qualquer debounce/fila pendente (edits e deletes locais)
      // ANTES de puxar dados remotos, evitando ressuscitar itens excluídos.
      clearScheduledFlush();
      if (getQueue().length > 0) {
        await processSyncQueue();
      }

      // Se ainda restaram chaves pendentes (falha de rede), não sobrescrevemos nem ressuscitamos essas chaves.
      const pendingKeys = new Set(getQueue().map((item) => item.dataKey));

      useSyncStatusStore.getState().setStatus("syncing");
      useSyncStatusStore.getState().setCurrentOperation("Sincronizando...");

      // 1. Buscar TODOS os dados do usuário no Firestore
      const snapshot = await withTimeout(
        getDocs(collection(db, "users", currentUser.uid, "userData")),
        "fullSync:fetchRemote",
      );

      const remoteDocs = snapshot.docs.map((item) => {
        const raw = item.data() as RemoteUserDataDoc;
        return {
          data_key: raw.dataKey || decodeURIComponent(item.id),
          data_value: raw.dataValue,
          updated_at: raw.updatedAt,
        };
      });

      // 2. Buscar TODAS as chaves locais sincronizáveis
      const localKeys = getAllSyncableKeys();
      const processedKeys = new Set<string>();

      // 3. DOWNLOAD / MERGE: Para cada dado remoto
      for (const remote of remoteDocs) {
        if (!isSyncableKey(remote.data_key)) {
          continue;
        }

        processedKeys.add(remote.data_key);

        if (pendingKeys.has(remote.data_key)) {
          continue;
        }

        const localRaw = localStorage.getItem(remote.data_key);
        const remoteTs = normalizeTimestamp(remote.updated_at);

        if (localRaw === null) {
          localStorage.setItem(
            remote.data_key,
            serializeForLocalStorage(remote.data_value),
          );
          if (remoteTs > 0) {
            setLocalKeyTimestamp(remote.data_key, remoteTs);
          }
          result.downloaded++;
          continue;
        }

        // Se o conteúdo já é idêntico, apenas sincroniza o timestamp local e pula
        if (areSerializedValuesEqual(localRaw, remote.data_value)) {
          if (remoteTs > 0) {
            const existingLocalTs = getLocalKeyTimestamp(remote.data_key) ?? 0;
            setLocalKeyTimestamp(
              remote.data_key,
              Math.max(existingLocalTs, remoteTs),
            );
          }
          continue;
        }

        try {
          const localData = parseLocalStorageValue(localRaw);
          const localKeyTs = getLocalKeyTimestamp(remote.data_key);
          const winner = resolveConflict(localData, remote, localKeyTs);

          if (winner === "remote") {
            localStorage.setItem(
              remote.data_key,
              serializeForLocalStorage(remote.data_value),
            );
            if (remoteTs > 0) {
              setLocalKeyTimestamp(remote.data_key, remoteTs);
            }
            result.conflicts++;
            result.downloaded++;
          } else {
            const uploaded = await syncToCloudInternal(
              remote.data_key,
              localData,
              { requeueOnFailure: true },
            );
            result.conflicts++;
            if (uploaded.ok) {
              result.uploaded++;
            } else {
              result.errors.push(
                `Falha ao enviar conflito de ${remote.data_key}`,
              );
            }
          }
        } catch (error) {
          console.error(
            `[FullSync] Erro ao resolver conflito para ${remote.data_key}:`,
            error,
          );
          result.errors.push(`Erro em ${remote.data_key}: ${String(error)}`);
        }
      }

      // 4. UPLOAD: Para cada chave local que NÃO está no servidor
      for (const localKey of localKeys) {
        if (processedKeys.has(localKey) || pendingKeys.has(localKey)) {
          continue;
        }

        const localRaw = localStorage.getItem(localKey);
        if (localRaw === null) continue;

        try {
          const dataValue = parseLocalStorageValue(localRaw);
          const uploaded = await syncToCloudInternal(localKey, dataValue, {
            requeueOnFailure: true,
          });

          if (uploaded.ok) {
            result.uploaded++;
          } else {
            result.errors.push(`Falha ao enviar: ${localKey}`);
          }
        } catch (error) {
          console.error(`[FullSync] Erro ao enviar ${localKey}:`, error);
          result.errors.push(`Erro em ${localKey}: ${String(error)}`);
        }
      }

      // 5. Notificar hooks e stores em memória quando houver novos dados baixados
      if (result.downloaded > 0) {
        notifyLocalStoresAfterSync();
      }

      // 6. Atualizar timestamp de última sincronização no perfil do usuário
      await withTimeout(
        setDoc(
          doc(db, "users", currentUser.uid),
          {
            email: currentUser.email ?? "",
            lastSyncAt: new Date().toISOString(),
          },
          { merge: true },
        ),
        "fullSync:updateProfile",
      );

      const remainingCount = getQueue().length;
      result.success = result.errors.length === 0 && remainingCount === 0;

      if (result.success) {
        useSyncStatusStore.getState().setLastSync(Date.now());
        useSyncStatusStore.getState().setStatus("synced");
      } else if (remainingCount > 0) {
        useSyncStatusStore.getState().setStatus("pending");
      } else {
        useSyncStatusStore
          .getState()
          .setError(result.errors[0] ?? "Erro ao sincronizar");
      }

      return result;
    } catch (error) {
      console.error("[FullSync] Erro:", error);
      result.errors.push(String(error));
      if (!isOnline()) {
        useSyncStatusStore.getState().setStatus("offline");
      } else {
        useSyncStatusStore.getState().setError(getFriendlySyncError(error));
      }
      await signOutIfAuthError(error);
      return result;
    } finally {
      useSyncStatusStore.getState().setCurrentOperation(null);
      fullSyncInFlight = null;
    }
  };

  fullSyncInFlight = run();
  return fullSyncInFlight;
}

export function queueChange(dataKey: string, data: unknown): void {
  if (!isSyncableKey(dataKey)) {
    return;
  }

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    return;
  }

  const operation: SyncOperation = {
    id: crypto.randomUUID(),
    dataKey,
    action: data === null || data === undefined ? "delete" : "upsert",
    data,
    timestamp: Date.now(),
  };

  addToQueue(operation);

  if (queueProcessingInFlight) {
    needsQueueFollowUp = true;
  }

  const currentStatus = useSyncStatusStore.getState().status;
  if (currentStatus !== "syncing") {
    useSyncStatusStore.getState().setStatus(isOnline() ? "pending" : "offline");
  }
}

export async function processSyncQueue(): Promise<void> {
  if (queueProcessingInFlight) {
    needsQueueFollowUp = true;
    return queueProcessingInFlight;
  }

  const run = async (): Promise<void> => {
    const queue = getQueue();

    if (queue.length === 0) {
      const store = useSyncStatusStore.getState();
      if (store.status === "syncing" || store.status === "pending") {
        store.setStatus(store.lastSync ? "synced" : "idle");
      }
      return;
    }

    if (!isOnline()) {
      useSyncStatusStore.getState().setStatus("offline");
      return;
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return;
    }

    useSyncStatusStore.getState().setStatus("syncing");
    let hadAuthFailure = false;

    for (const item of queue) {
      if (!isOnline()) {
        break;
      }

      try {
        useSyncStatusStore
          .getState()
          .setCurrentOperation(`Sincronizando ${item.dataKey}`);

        const payload = item.action === "delete" ? null : item.data;
        const uploadResult = await syncToCloudInternal(item.dataKey, payload, {
          requeueOnFailure: false,
        });

        if (uploadResult.ok) {
          // Remove somente se ainda for o mesmo operationId (preserva edições mais novas feitas durante o upload)
          removeFromQueue(item.id);
        } else if (uploadResult.authError) {
          hadAuthFailure = true;
          break;
        } else {
          const retryDelay = getRetryDelay(item.retries);
          incrementRetries(
            item.id,
            uploadResult.errorMessage ?? "Falha ao sincronizar",
          );
          await delay(retryDelay);
        }
      } catch (error) {
        console.error(
          `[SyncManager] Erro ao processar operação ${item.id}:`,
          error,
        );
        incrementRetries(item.id, String(error));
      }
    }

    const remainingQueue = getQueue();

    if (hadAuthFailure) {
      useSyncStatusStore
        .getState()
        .setError(
          "Sessão expirada. Faça login novamente para continuar sincronizando.",
        );
    } else if (!isOnline()) {
      useSyncStatusStore.getState().setStatus("offline");
    } else if (remainingQueue.length === 0) {
      useSyncStatusStore.getState().setStatus("synced");
      useSyncStatusStore.getState().setLastSync(Date.now());
    } else {
      useSyncStatusStore.getState().setStatus("pending");
    }

    useSyncStatusStore.getState().setCurrentOperation(null);
  };

  queueProcessingInFlight = run().finally(() => {
    queueProcessingInFlight = null;
    if (needsQueueFollowUp) {
      needsQueueFollowUp = false;
      if (
        isCloudSyncEnabled() &&
        isAuthenticatedForSync() &&
        isOnline() &&
        getQueue().length > 0
      ) {
        scheduleSyncQueueFlush(400);
      }
    }
  });

  return queueProcessingInFlight;
}

export async function deleteData(dataKey: string): Promise<boolean> {
  if (typeof window !== "undefined") {
    localStorage.removeItem(dataKey);
    removeLocalKeyTimestamp(dataKey);
  }

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    return true;
  }

  if (isOnline()) {
    return await syncToCloud(dataKey, null, { requeueOnFailure: true });
  }

  queueChange(dataKey, null);
  return false;
}

export function saveData(
  dataKey: string,
  data: unknown,
  rawSerializedValue?: string,
): void {
  if (typeof window !== "undefined") {
    const serialized =
      rawSerializedValue !== undefined
        ? rawSerializedValue
        : serializeForLocalStorage(data);
    localStorage.setItem(dataKey, serialized);
    if (isSyncableKey(dataKey)) {
      setLocalKeyTimestamp(dataKey, Date.now());
    }
  }

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    return;
  }

  queueChange(dataKey, data);

  if (isOnline()) {
    scheduleSyncQueueFlush(SAVE_DEBOUNCE_MS);
  }
}

export function scheduleDeleteSync(dataKey: string): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(dataKey);
    removeLocalKeyTimestamp(dataKey);
  }

  if (!isSyncableKey(dataKey)) {
    return;
  }

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    return;
  }

  queueChange(dataKey, null);

  if (isOnline()) {
    scheduleSyncQueueFlush(DELETE_DEBOUNCE_MS);
  }
}
