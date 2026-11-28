/**
 * Utilitário de migração de dados locais para a nuvem (Cloud Firestore).
 *
 * Executado no primeiro login do usuário quando há dados locais não sincronizados.
 * Utiliza a mesma lógica de upload do sync-manager, mas como operação explícita e rastreada.
 */

import { collection, getDocs, limit, query } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { syncToCloud } from "./sync-manager";
import { getAllSyncableKeys } from "./types";

const MIGRATION_FLAG_KEY = "cloud-migration-completed";

function isMigrationDone(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(MIGRATION_FLAG_KEY) === "true";
}

export function markMigrationDone(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MIGRATION_FLAG_KEY, "true");
}

export async function needsCloudMigration(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (isMigrationDone()) return false;

  const localKeys = getAllSyncableKeys();
  if (localKeys.length === 0) return false;

  try {
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    if (!auth || !db) return false;

    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return false;

    const snapshot = await getDocs(
      query(collection(db, "users", user.uid, "userData"), limit(1)),
    );

    return snapshot.empty;
  } catch (error) {
    console.error("[CloudMigration] Erro inesperado:", error);
    return false;
  }
}

export function countLocalDataItems(): number {
  if (typeof window === "undefined") return 0;
  return getAllSyncableKeys().length;
}

export interface MigrationResult {
  success: boolean;
  migratedKeys: string[];
  errors: string[];
}

export type MigrationProgressCallback = (
  current: number,
  total: number,
  currentKey: string,
) => void;

export async function migrateLocalDataToCloud(
  onProgress?: MigrationProgressCallback,
): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    migratedKeys: [],
    errors: [],
  };

  if (typeof window === "undefined") return result;

  const localKeys = getAllSyncableKeys();
  const total = localKeys.length;

  if (total === 0) {
    result.success = true;
    markMigrationDone();
    return result;
  }

  for (let i = 0; i < total; i++) {
    const key = localKeys[i];
    onProgress?.(i + 1, total, key);

    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;

      let data: unknown;
      try {
        data = JSON.parse(raw);
      } catch {
        data = raw;
      }

      const ok = await syncToCloud(key, data);
      if (ok) {
        result.migratedKeys.push(key);
      } else {
        result.errors.push(`Falha ao enviar: ${key}`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      result.errors.push(`${key}: ${msg}`);
      console.error(`[CloudMigration] Erro ao migrar ${key}:`, error);
    }
  }

  result.success = result.errors.length === 0;
  markMigrationDone();
  return result;
}
