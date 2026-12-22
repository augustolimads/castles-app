import type { StateStorage } from "zustand/middleware";

const IDB_NAME = "castles-compendium-cache";
const IDB_STORE = "kv";
const IDB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openCompendiumDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB indisponível"));
      return;
    }

    const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Falha ao abrir IndexedDB"));
    };
  });

  return dbPromise;
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openCompendiumDb();
  return new Promise<string | null>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => {
      resolve(typeof req.result === "string" ? req.result : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openCompendiumDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transação abortada"));
  });
}

async function idbRemove(key: string): Promise<void> {
  const db = await openCompendiumDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearLegacyLocalStorageKey(name: string): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(name) !== null) {
      window.localStorage.removeItem(name);
    }
  } catch {
    // ignore
  }
}

/**
 * Storage assíncrono em IndexedDB para o cache offline do Compendium.
 * Evita o limite de ~5 MB do localStorage (QuotaExceededError) e libera a cota
 * do localStorage para fichas, wikis, containers e mapas.
 */
export const compendiumIndexedDbStorage: StateStorage = {
  getItem: async (name) => {
    if (typeof window === "undefined") return null;

    try {
      const fromIdb = await idbGet(name);
      if (fromIdb !== null) {
        // Garante que qualquer resquício antigo no localStorage seja limpo
        clearLegacyLocalStorageKey(name);
        return fromIdb;
      }

      // Migração transparente de cache legado que estava no localStorage
      let legacy: string | null = null;
      try {
        legacy = window.localStorage.getItem(name);
      } catch {
        legacy = null;
      }

      if (legacy !== null) {
        try {
          await idbSet(name, legacy);
          clearLegacyLocalStorageKey(name);
        } catch {
          // Mesmo se falhar gravar agora, ainda retorna o conteúdo legado
        }
        return legacy;
      }

      return null;
    } catch (error) {
      console.warn(
        "[compendium-store] IndexedDB indisponível na leitura:",
        error,
      );
      return null;
    }
  },

  setItem: async (name, value) => {
    if (typeof window === "undefined") return;
    try {
      await idbSet(name, value);
      clearLegacyLocalStorageKey(name);
    } catch (error) {
      console.warn(
        "[compendium-store] Falha ao salvar cache em IndexedDB:",
        error,
      );
    }
  },

  removeItem: async (name) => {
    if (typeof window === "undefined") return;
    clearLegacyLocalStorageKey(name);
    try {
      await idbRemove(name);
    } catch (error) {
      console.warn(
        "[compendium-store] Falha ao remover cache em IndexedDB:",
        error,
      );
    }
  },
};
