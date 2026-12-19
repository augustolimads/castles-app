/**
 * Rastreamento local de timestamps de modificação por chave do localStorage.
 *
 * Motivação: a maioria das chaves sincronizáveis (listas de fichas, grupos,
 * containers, tabelas, configurações, tempo) são arrays, primitivos ou wrappers
 * Zustand que não possuem `lastModified` na raiz. Sem esse mapa, a resolução de
 * conflitos via last-write-wins sempre considerava timestamp local = 0 e
 * sobrescrevia mudanças locais pela cópia remota.
 */

export const SYNC_TIMESTAMPS_KEY = "sync-key-timestamps";

function readTimestampsMap(): Record<string, number> {
  if (typeof window === "undefined") return {};

  try {
    const raw = localStorage.getItem(SYNC_TIMESTAMPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, number>;
  } catch {
    return {};
  }
}

function writeTimestampsMap(map: Record<string, number>): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(SYNC_TIMESTAMPS_KEY, JSON.stringify(map));
  } catch (error) {
    console.warn("[SyncTimestamps] Erro ao salvar timestamps locais:", error);
  }
}

export function getLocalKeyTimestamp(dataKey: string): number | null {
  const map = readTimestampsMap();
  const value = map[dataKey];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function setLocalKeyTimestamp(
  dataKey: string,
  timestamp = Date.now(),
): void {
  if (typeof window === "undefined") return;
  if (!Number.isFinite(timestamp) || timestamp <= 0) return;

  const map = readTimestampsMap();
  map[dataKey] = timestamp;
  writeTimestampsMap(map);
}

export function removeLocalKeyTimestamp(dataKey: string): void {
  if (typeof window === "undefined") return;

  const map = readTimestampsMap();
  if (!(dataKey in map)) return;
  delete map[dataKey];
  writeTimestampsMap(map);
}

export function clearLocalKeyTimestamps(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SYNC_TIMESTAMPS_KEY);
}
