/**
 * Sistema de Sincronização localStorage ↔ Cloud Firestore
 *
 * Exporta todas as funções e tipos necessários para sincronização
 */

// Auth state (sync flag, no circular dep)
export {
  isAuthenticatedForSync,
  setIsAuthenticatedForSync,
} from "./auth-state";

// Conflict Resolution
export {
  hasConflict,
  mergeData,
  normalizeTimestamp,
  resolveConflict,
} from "./sync-conflict-resolver";

// Sync Manager (core)
export {
  deleteData,
  flushScheduledSync,
  fullSync,
  processSyncQueue,
  queueChange,
  SYNC_DOWNLOADED_EVENT,
  sanitizeForFirestore,
  saveData,
  scheduleDeleteSync,
  scheduleSyncQueueFlush,
  serializeForLocalStorage,
  syncFromCloud,
  syncToCloud,
} from "./sync-manager";

// Queue Management
export {
  addToQueue,
  clearQueue,
  getQueue,
  getQueueStats,
  hasPendingKey,
  incrementRetries,
  MAX_RETRIES,
  removeFromQueue,
  removeFromQueueByKey,
  updateQueueItem,
} from "./sync-queue";

// Status Store
export { useSyncStatus, useSyncStatusStore } from "./sync-status-store";

// Local key timestamps
export {
  clearLocalKeyTimestamps,
  getLocalKeyTimestamp,
  removeLocalKeyTimestamp,
  SYNC_TIMESTAMPS_KEY,
  setLocalKeyTimestamp,
} from "./sync-timestamps";

// Wrapper de localStorage
export {
  syncedLocalStorage,
  useSyncedLocalStorage,
} from "./synced-local-storage";

// Types
export type {
  SyncOperation,
  SyncQueueItem,
  SyncResult,
  SyncStatus,
} from "./types";
export {
  getAllSyncableKeys,
  isSyncableKey,
  NON_SYNCABLE_KEYS,
  SYNCABLE_KEY_PATTERNS,
} from "./types";

// Zustand storage adapter
export { syncedStorage } from "./zustand-synced-storage";
