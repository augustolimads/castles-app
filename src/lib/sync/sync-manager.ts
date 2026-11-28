/**
 * Motor de sincronização entre localStorage e Cloud Firestore
 *
 * Implementa sincronização bidirecional com merge de dados:
 * - Upload: envia dados locais → Firestore
 * - Download: baixa dados Firestore → localStorage
 * - Merge: preserva dados únicos de ambos os lados
 * - Conflitos: resolve por timestamp (last-write-wins)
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
import { resolveConflict } from "./sync-conflict-resolver";
import {
  addToQueue,
  getQueue,
  incrementRetries,
  removeFromQueue,
} from "./sync-queue";
import { useSyncStatusStore } from "./sync-status-store";
import type { SyncOperation, SyncResult } from "./types";
import { getAllSyncableKeys, isSyncableKey } from "./types";

const MAX_RETRY_DELAY = 5000; // 5 segundos
const SYNC_OPERATION_TIMEOUT_MS = 15000; // 15 segundos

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

async function isAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();
  return !!user;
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

function normalizeLocalData(
  key: string,
  value: string,
): {
  dataKey: string;
  dataValue: unknown;
  timestamp: number;
} {
  try {
    const parsed = JSON.parse(value);
    const timestamp = parsed.lastModified ?? parsed.updated_at ?? Date.now();

    return {
      dataKey: key,
      dataValue: parsed,
      timestamp,
    };
  } catch {
    return {
      dataKey: key,
      dataValue: value,
      timestamp: Date.now(),
    };
  }
}

function getUserDataDocRef(uid: string, dataKey: string) {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase Firestore não configurado.");
  }
  return doc(db, "users", uid, "userData", encodeURIComponent(dataKey));
}

/**
 * UPLOAD: Envia um dado local para o Firestore
 */
export async function syncToCloud(
  dataKey: string,
  data: unknown,
): Promise<boolean> {
  try {
    if (!isOnline()) {
      console.log(`[SyncManager] Offline, adicionando à fila: ${dataKey}`);
      queueChange(dataKey, data);
      return false;
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      console.log(
        `[SyncManager] Não autenticado, adicionando à fila: ${dataKey}`,
      );
      queueChange(dataKey, data);
      return false;
    }

    useSyncStatusStore.getState().setCurrentOperation(`Enviando ${dataKey}`);
    const docRef = getUserDataDocRef(currentUser.uid, dataKey);

    if (data === null || data === undefined) {
      await withTimeout(deleteDoc(docRef), `delete:${dataKey}`);
      console.log(`[SyncManager] Deletado do servidor: ${dataKey}`);
      return true;
    }

    await withTimeout(
      setDoc(docRef, {
        dataKey,
        dataValue: data,
        updatedAt: new Date().toISOString(),
      }),
      `upsert:${dataKey}`,
    );

    console.log(`[SyncManager] Enviado para servidor: ${dataKey}`);
    return true;
  } catch (error) {
    console.error(`[SyncManager] Erro ao enviar ${dataKey}:`, error);
    const friendlyError = getFriendlySyncError(error);
    useSyncStatusStore.getState().setError(friendlyError);
    await signOutIfAuthError(error);
    queueChange(dataKey, data);
    return false;
  } finally {
    useSyncStatusStore.getState().setCurrentOperation(null);
  }
}

/**
 * DOWNLOAD: Baixa um dado do Firestore para localStorage
 */
export async function syncFromCloud(dataKey: string): Promise<unknown | null> {
  try {
    if (!isOnline()) {
      console.log(`[SyncManager] Offline, não pode baixar: ${dataKey}`);
      return null;
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      console.log(`[SyncManager] Não autenticado, não pode baixar: ${dataKey}`);
      return null;
    }

    useSyncStatusStore.getState().setCurrentOperation(`Baixando ${dataKey}`);
    const docRef = getUserDataDocRef(currentUser.uid, dataKey);
    const snap = await withTimeout(getDoc(docRef), `download:${dataKey}`);

    if (!snap.exists()) {
      console.log(`[SyncManager] Não existe no servidor: ${dataKey}`);
      return null;
    }

    const data = snap.data() as RemoteUserDataDoc;
    console.log(`[SyncManager] Baixado do servidor: ${dataKey}`);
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
 * SYNC COMPLETA: Sincroniza todos os dados (merge bidirecional)
 */
export async function fullSync(): Promise<SyncResult> {
  const result: SyncResult = {
    success: false,
    uploaded: 0,
    downloaded: 0,
    conflicts: 0,
    errors: [],
  };

  try {
    if (!isOnline()) {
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

    // 3. DOWNLOAD: Para cada dado remoto
    for (const remote of remoteDocs) {
      processedKeys.add(remote.data_key);

      const localValue = localStorage.getItem(remote.data_key);

      if (!localValue) {
        localStorage.setItem(
          remote.data_key,
          JSON.stringify(remote.data_value),
        );
        result.downloaded++;
        console.log(`[FullSync] Baixado: ${remote.data_key}`);
      } else {
        try {
          const localData = JSON.parse(localValue);
          const localTs =
            localData?.lastModified ?? localData?.updated_at ?? null;
          const remoteTs = remote?.updated_at ?? null;
          const winner = resolveConflict(localData, remote);

          if (winner === "remote") {
            localStorage.setItem(
              remote.data_key,
              JSON.stringify(remote.data_value),
            );
            result.conflicts++;
            result.downloaded++;
            console.log(
              `[FullSync] Conflito resolvido (remoto vence): ${remote.data_key} | localTs=${String(localTs)} remoteTs=${String(remoteTs)}`,
            );
          } else {
            await syncToCloud(remote.data_key, localData);
            result.conflicts++;
            result.uploaded++;
            console.log(
              `[FullSync] Conflito resolvido (local vence): ${remote.data_key} | localTs=${String(localTs)} remoteTs=${String(remoteTs)}`,
            );
          }
        } catch (error) {
          console.error(
            `[FullSync] Erro ao resolver conflito para ${remote.data_key}:`,
            error,
          );
          result.errors.push(`Erro em ${remote.data_key}: ${String(error)}`);
        }
      }
    }

    // 4. UPLOAD: Para cada chave local que NÃO está no servidor
    for (const localKey of localKeys) {
      if (processedKeys.has(localKey)) {
        continue;
      }

      const localValue = localStorage.getItem(localKey);
      if (!localValue) continue;

      try {
        const { dataValue } = normalizeLocalData(localKey, localValue);
        const success = await syncToCloud(localKey, dataValue);

        if (success) {
          result.uploaded++;
          console.log(`[FullSync] Enviado: ${localKey}`);
        } else {
          result.errors.push(`Falha ao enviar: ${localKey}`);
        }
      } catch (error) {
        console.error(`[FullSync] Erro ao enviar ${localKey}:`, error);
        result.errors.push(`Erro em ${localKey}: ${String(error)}`);
      }
    }

    // Atualizar timestamp de última sincronização no perfil do usuário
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

    result.success = result.errors.length === 0;

    useSyncStatusStore.getState().setLastSync(Date.now());
    useSyncStatusStore.getState().setStatus("synced");

    console.log(
      `[FullSync] Concluída: ${result.uploaded} enviados, ${result.downloaded} baixados, ${result.conflicts} conflitos, ${result.errors.length} erros`,
    );

    return result;
  } catch (error) {
    console.error("[FullSync] Erro:", error);
    result.errors.push(String(error));
    useSyncStatusStore.getState().setError(getFriendlySyncError(error));
    await signOutIfAuthError(error);
    return result;
  } finally {
    useSyncStatusStore.getState().setCurrentOperation(null);
  }
}

export function queueChange(dataKey: string, data: unknown): void {
  if (!isSyncableKey(dataKey)) {
    console.log(`[SyncManager] Chave não sincronizável: ${dataKey}`);
    return;
  }

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    console.log(
      `[SyncManager] Cloud sync inativa ou não autenticado, ignorando fila: ${dataKey}`,
    );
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
  useSyncStatusStore.getState().setStatus("pending");
  console.log(`[SyncManager] Operação adicionada à fila: ${dataKey}`);
}

export async function processSyncQueue(): Promise<void> {
  const queue = getQueue();

  if (queue.length === 0) {
    console.log("[SyncManager] Fila vazia, nada a processar");
    return;
  }

  if (!isOnline()) {
    console.log("[SyncManager] Offline, não pode processar fila");
    return;
  }

  if (!(await isAuthenticated())) {
    console.log("[SyncManager] Não autenticado, não pode processar fila");
    return;
  }

  console.log(`[SyncManager] Processando fila: ${queue.length} operações`);
  useSyncStatusStore.getState().setStatus("syncing");

  for (const item of queue) {
    try {
      useSyncStatusStore
        .getState()
        .setCurrentOperation(`Sincronizando ${item.dataKey}`);

      const success = await syncToCloud(item.dataKey, item.data);

      if (success) {
        removeFromQueue(item.id);
      } else {
        const retryDelay = getRetryDelay(item.retries);
        await delay(retryDelay);
        incrementRetries(item.id, "Falha ao sincronizar");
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

  if (remainingQueue.length === 0) {
    useSyncStatusStore.getState().setStatus("synced");
    useSyncStatusStore.getState().setLastSync(Date.now());
    console.log("[SyncManager] Fila processada com sucesso");
  } else {
    useSyncStatusStore.getState().setStatus("pending");
    console.log(
      `[SyncManager] Fila parcialmente processada, ${remainingQueue.length} operações restantes`,
    );
  }

  useSyncStatusStore.getState().setCurrentOperation(null);
}

export async function deleteData(dataKey: string): Promise<boolean> {
  localStorage.removeItem(dataKey);
  return await syncToCloud(dataKey, null);
}

export function saveData(dataKey: string, data: unknown): void {
  localStorage.setItem(dataKey, JSON.stringify(data));

  if (!isCloudSyncEnabled() || !isAuthenticatedForSync()) {
    return;
  }

  if (isOnline()) {
    syncToCloud(dataKey, data).catch((error) => {
      console.error(`[SyncManager] Erro ao sincronizar ${dataKey}:`, error);
    });
  } else {
    queueChange(dataKey, data);
  }
}
