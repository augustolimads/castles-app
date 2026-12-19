/**
 * Resolvedor de conflitos de sincronização
 *
 * Estratégia: Last-write-wins (timestamp mais recente prevalece)
 *
 * Usado quando:
 * - Mesmo dado existe localmente e remotamente
 * - Ambos foram modificados em dispositivos diferentes
 */

export interface DataWithTimestamp {
  lastModified?: number;
  updated_at?: number | string | { toMillis: () => number };
  updatedAt?: number | string | { toMillis: () => number };
  [key: string]: unknown;
}

/**
 * Converte timestamp para número (aceita Date, Firestore Timestamp, string ISO, ou number)
 */
export function normalizeTimestamp(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? 0 : time;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    const time = (value as { toMillis: () => number }).toMillis();
    return Number.isFinite(time) ? time : 0;
  }

  return 0; // Timestamp inválido
}

function extractObjectTimestamp(value: unknown): number {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return 0;
  }

  const obj = value as DataWithTimestamp;
  return normalizeTimestamp(
    obj.lastModified ?? obj.updatedAt ?? obj.updated_at ?? 0,
  );
}

/**
 * Resolve conflito entre dados local e remoto
 *
 * @param local - Dados locais (localStorage) — pode ser objeto, array ou primitivo
 * @param remote - Dados remotos (Firestore)
 * @param localFallbackTimestamp - Timestamp local auxiliar (ex.: sync-key-timestamps)
 * @returns "local" | "remote" - qual versão deve prevalecer
 */
export function resolveConflict(
  local: unknown,
  remote: DataWithTimestamp,
  localFallbackTimestamp?: number | null,
): "local" | "remote" {
  // Prioriza o timestamp mais recente entre o campo interno do objeto e o fallback local
  const embeddedLocalTs = extractObjectTimestamp(local);
  const fallbackLocalTs = normalizeTimestamp(localFallbackTimestamp ?? 0);
  const localTimestamp = Math.max(embeddedLocalTs, fallbackLocalTs);

  const remoteTimestamp = normalizeTimestamp(
    remote.updatedAt ?? remote.updated_at ?? remote.lastModified ?? 0,
  );

  // Validar timestamps
  if (localTimestamp === 0 && remoteTimestamp === 0) {
    console.warn(
      "[ConflictResolver] Ambos os timestamps são inválidos, usando remoto por padrão",
    );
    return "remote";
  }

  if (localTimestamp === 0) {
    console.log("[ConflictResolver] Timestamp local inválido, usando remoto");
    return "remote";
  }

  if (remoteTimestamp === 0) {
    console.log("[ConflictResolver] Timestamp remoto inválido, usando local");
    return "local";
  }

  // Last-write-wins
  const winner = localTimestamp > remoteTimestamp ? "local" : "remote";

  console.log(
    `[ConflictResolver] Conflito resolvido: ${winner} vence (local: ${new Date(localTimestamp).toISOString()}, remote: ${new Date(remoteTimestamp).toISOString()})`,
  );

  return winner;
}

/**
 * Verifica se há conflito entre local e remoto
 * (ambos existem e têm timestamps diferentes)
 */
export function hasConflict(
  local: unknown,
  remote: DataWithTimestamp | null,
  localFallbackTimestamp?: number | null,
): boolean {
  if (local === null || local === undefined || !remote) {
    return false;
  }

  const localTimestamp = Math.max(
    extractObjectTimestamp(local),
    normalizeTimestamp(localFallbackTimestamp ?? 0),
  );
  const remoteTimestamp = normalizeTimestamp(
    remote.updatedAt ?? remote.updated_at ?? remote.lastModified ?? 0,
  );

  return localTimestamp !== remoteTimestamp;
}

/**
 * Mescla dados locais e remotos (merge profundo simples)
 */
export function mergeData<T extends Record<string, unknown>>(
  local: T,
  remote: T,
): T {
  return {
    ...local,
    ...remote,
  };
}
