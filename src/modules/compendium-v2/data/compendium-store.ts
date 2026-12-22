"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { normalizeItemClassification } from "@/modules/fichas/item-quality";
import { resolveEntityTraits } from "../domain/ability-resolution";
import { deduplicateCompendiumEntities } from "../domain/spell-dedup";
import {
  type AbilityEntity,
  type ClassEntity,
  type ClassLevel,
  type CompendiumCategory,
  type CompendiumDetailResponse,
  type CompendiumEntity,
  type CompendiumListItem,
  type CompendiumListResponse,
  type CompendiumUpsertInput,
  computeListStats,
  generateEntityId,
  getSpellClasses,
  type ItemEntity,
  isCompendiumCategory,
  type ListEntity,
  type MonsterEntity,
  normalizeSpellClasses,
  normalizeTag,
  normalizeTags,
  type RaceEntity,
  type RuleEntity,
  type SpellEntity,
  slugify,
} from "../domain/types";
import { fetchCompendiumApi, parseCompendiumResponse } from "./client-fetch";
import { compendiumIndexedDbStorage } from "./compendium-idb-storage";

export type CompendiumSyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "pending"
  | "offline"
  | "error";

export type CompendiumListSort =
  | "updated_desc"
  | "name_asc"
  | "name_desc"
  | "category_asc"
  | "category_desc";

export interface LocalCompendiumQuery {
  page?: number;
  perPage?: number;
  search?: string;
  category?: CompendiumCategory;
  tags?: string[];
  listTag?: string;
  dmScreen?: boolean;
  itemType?: string;
  spellType?: string;
  abilityType?: string;
  scope?: "global" | "user";
  sort?: CompendiumListSort;
}

export type CompendiumSyncOp =
  | {
      id: string;
      op: "create";
      entityId: string;
      payload: CompendiumUpsertInput;
      timestamp: number;
    }
  | {
      id: string;
      op: "update";
      entityId: string;
      payload: Partial<CompendiumUpsertInput>;
      timestamp: number;
    }
  | {
      id: string;
      op: "delete";
      entityId: string;
      timestamp: number;
    }
  | {
      id: string;
      op: "toggleListTag";
      entityId: string;
      listTag: string;
      include: boolean;
      timestamp: number;
    };

interface SyncSnapshotResponse {
  notModified?: boolean;
  globalUnchanged?: boolean;
  global?: CompendiumEntity[];
  merged?: CompendiumEntity[];
  userEntries?: CompendiumEntity[];
  globalVersion: number;
  userVersion: string;
  syncedAt: number;
}

interface CompendiumStoreState {
  globalEntities: CompendiumEntity[];
  entities: CompendiumEntity[];
  pendingOps: CompendiumSyncOp[];
  syncStatus: CompendiumSyncStatus;
  hasLoadedRemote: boolean;
  isInitialLoading: boolean;
  lastSyncedAt: number | null;
  lastError: string | null;
  cacheUid: string | null;
  globalVersion: number | null;
  userVersion: string | null;
  hydrated: boolean;

  ensureSyncedForUser: (uid: string | null) => void;
  syncNow: (options?: { forcePull?: boolean }) => Promise<void>;
  createEntry: (
    input: CompendiumUpsertInput,
    opts: { isAdmin: boolean },
  ) => CompendiumEntity;
  updateEntry: (
    id: string,
    input: Partial<CompendiumUpsertInput>,
    opts: { isAdmin: boolean },
  ) => CompendiumEntity | null;
  deleteOrRestoreEntry: (
    id: string,
    opts: { isAdmin: boolean },
  ) => { deleted: boolean; restoredOriginal: boolean; targetId: string | null };
  toggleListTag: (
    entityId: string,
    listTag: string,
    include: boolean,
    opts: { isAdmin: boolean },
  ) => CompendiumEntity | null;
}

const STORAGE_KEY = "compendium-v3-offline-v1";
const SYNC_DEBOUNCE_MS = 2000;
const STALE_REFRESH_MS = 30 * 60 * 1000; // 30 minutos (checa versão leve, sem polling agressivo)

interface PersistedCompendiumSlice {
  globalEntities?: CompendiumEntity[];
  userEntities?: CompendiumEntity[];
  /** Legado (versões antigas que duplicavam `entities` no storage) */
  entities?: CompendiumEntity[];
  pendingOps?: CompendiumSyncOp[];
  hasLoadedRemote?: boolean;
  lastSyncedAt?: number | null;
  cacheUid?: string | null;
  globalVersion?: number | null;
  userVersion?: string | null;
}

let pendingEnsureUid: string | null | undefined;

function makeOpId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizeLevels(value: unknown): ClassLevel[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object"),
    )
    .map((item, index) => ({
      level: Math.max(1, Math.min(24, toNumber(item.level, index + 1))),
      newHP: String(item.newHP ?? ""),
      attackBonus: toNumber(item.attackBonus, 0),
      experience: toNumber(item.experience, 0),
    }))
    .sort((a, b) => a.level - b.level);
}

function buildLocalEntity(
  id: string,
  raw: Record<string, unknown>,
  meta: {
    scope: "global" | "user";
    originId: string | null;
    isModified: boolean;
    createdAt: string;
    updatedAt: string;
  },
): CompendiumEntity {
  const category = String(raw.category ?? "");
  if (!isCompendiumCategory(category)) {
    throw new Error(`Categoria inválida: ${category}`);
  }

  const base = {
    id,
    category,
    dmScreen: Boolean(raw.dmScreen),
    name: String(raw.name ?? ""),
    shortDescription: String(raw.shortDescription ?? ""),
    tags: normalizeTags(Array.isArray(raw.tags) ? (raw.tags as string[]) : []),
    thumbnail: String(raw.thumbnail ?? ""),
    completeDescription: String(raw.completeDescription ?? ""),
    scope: meta.scope,
    originId: meta.originId,
    isModified: meta.isModified,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  };

  switch (category) {
    case "regras":
      return { ...base, category: "regras" } satisfies RuleEntity;
    case "itens": {
      const normalizedClassification = normalizeItemClassification(
        typeof raw.classification === "string" ? raw.classification : undefined,
      );
      return {
        ...base,
        category: "itens",
        type: String(raw.type ?? "equipamento"),
        effect: String(raw.effect ?? ""),
        gold: toNumber(raw.gold, 0),
        ev: toNullableNumber(raw.ev),
        ...(normalizedClassification
          ? { classification: normalizedClassification }
          : {}),
      } satisfies ItemEntity;
    }
    case "feitiços": {
      const classes = normalizeSpellClasses(
        raw.classes,
        raw.type,
        toNumber(raw.level, 0),
      );
      const primary = classes[0];
      return {
        ...base,
        category: "feitiços",
        level: primary.level,
        type: primary.type,
        classes,
      } satisfies SpellEntity;
    }
    case "raças":
      return {
        ...base,
        category: "raças",
        attributes: String(raw.attributes ?? ""),
        languages: toStringArray(raw.languages),
        size: String(raw.size ?? ""),
        movement: String(raw.movement ?? ""),
        typicalClasses: String(raw.typicalClasses ?? ""),
        classMod: String(raw.classMod ?? ""),
        vision: String(raw.vision ?? ""),
        traits: toStringArray(raw.traits),
      } satisfies RaceEntity;
    case "habilidades":
      return {
        ...base,
        category: "habilidades",
        type: String(raw.type ?? ""),
      } satisfies AbilityEntity;
    case "monstros": {
      const rawMini = raw.taleSpireMini as
        | MonsterEntity["taleSpireMini"]
        | undefined;
      const taleSpireMini =
        rawMini &&
        typeof rawMini === "object" &&
        typeof rawMini.blueprintUrl === "string" &&
        rawMini.blueprintUrl.trim()
          ? {
              blueprintUrl: rawMini.blueprintUrl.trim(),
              creatureInfo: rawMini.creatureInfo,
              originalName: rawMini.originalName,
              isUnique: Boolean(rawMini.isUnique),
              linkedAt: rawMini.linkedAt || new Date().toISOString(),
            }
          : undefined;

      return {
        ...base,
        category: "monstros",
        level: toNumber(raw.level, 0),
        ac: toNumber(raw.ac, 10),
        hp: toNumber(raw.hp, 1),
        mr: toNumber(raw.mr, 0),
        savingThrow: raw.savingThrow === "mental" ? "mental" : "físico",
        inteligencia: String(raw.inteligencia ?? ""),
        movement: String(raw.movement ?? ""),
        disposition: String(raw.disposition ?? ""),
        sanity: String(raw.sanity ?? ""),
        weather: String(raw.weather ?? ""),
        biome: String(raw.biome ?? ""),
        xp: String(raw.xp ?? ""),
        treasure: String(raw.treasure ?? ""),
        quantity: String(raw.quantity ?? ""),
        traits: toStringArray(raw.traits),
        ...(taleSpireMini ? { taleSpireMini } : {}),
      } satisfies MonsterEntity;
    }
    case "classes":
      return {
        ...base,
        category: "classes",
        hitDice: String(raw.hitDice ?? ""),
        disposition: String(raw.disposition ?? ""),
        primaryAttribute: String(raw.primaryAttribute ?? ""),
        weapons: String(raw.weapons ?? ""),
        armor: String(raw.armor ?? ""),
        levels: normalizeLevels(raw.levels),
        traits: toStringArray(raw.traits),
      } satisfies ClassEntity;
    case "listas": {
      const listTag = normalizeTag(
        String(raw.listTag ?? "") || slugify(base.name) || base.name,
      );
      return {
        ...base,
        category: "listas",
        listTag,
      } satisfies ListEntity;
    }
  }
}

function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

// Estado de controle de sincronização fora do Zustand (timers, single-flight lock, listeners)
let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight: Promise<void> | null = null;
let needsFollowUpSync = false;
let mutationVersion = 0;
let listenersAttached = false;
let lastEnsuredUid: string | null | undefined;

function scheduleDebouncedSync(delayMs = SYNC_DEBOUNCE_MS) {
  if (typeof window === "undefined") return;
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
  }
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null;
    void useCompendiumStore.getState().syncNow();
  }, delayMs);
}

function mergeGlobalAndUserLocal(
  globalEntries: CompendiumEntity[],
  userEntries: CompendiumEntity[],
): CompendiumEntity[] {
  const overrideByOriginId = new Map<string, CompendiumEntity>();
  const customUserEntries: CompendiumEntity[] = [];

  for (const entry of userEntries) {
    if (entry.originId) {
      overrideByOriginId.set(entry.originId, {
        ...entry,
        scope: "user",
        isModified: true,
      });
    } else {
      customUserEntries.push({
        ...entry,
        scope: "user",
        isModified: false,
      });
    }
  }

  const merged: CompendiumEntity[] = [];
  for (const globalEntry of globalEntries) {
    const override = overrideByOriginId.get(globalEntry.id);
    if (override) {
      const overrideThumb = override.thumbnail?.trim() ?? "";
      const inheritGlobalThumb =
        (!overrideThumb || overrideThumb.startsWith("/icons/")) &&
        Boolean(globalEntry.thumbnail?.trim());
      merged.push(
        inheritGlobalThumb
          ? { ...override, thumbnail: globalEntry.thumbnail }
          : override,
      );
    } else {
      merged.push({
        ...globalEntry,
        scope: "global",
        isModified: false,
      });
    }
  }

  for (const custom of customUserEntries) {
    merged.push(custom);
  }

  return deduplicateCompendiumEntities(merged);
}

function attachSyncListeners() {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;

  window.addEventListener("online", () => {
    const state = useCompendiumStore.getState();
    if (state.pendingOps.length > 0) {
      void state.syncNow();
    } else if (!state.hasLoadedRemote || state.entities.length === 0) {
      void state.syncNow({ forcePull: true });
    } else {
      useCompendiumStore.setState({ syncStatus: "synced" });
    }
  });

  window.addEventListener("offline", () => {
    useCompendiumStore.setState({ syncStatus: "offline" });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const state = useCompendiumStore.getState();
    // Só envia alterações locais pendentes ao voltar para a aba (evita leituras desnecessárias no Firestore)
    if (isOnline() && state.pendingOps.length > 0) {
      void state.syncNow();
    }
  });
}

async function executeSyncOp(
  op: CompendiumSyncOp,
): Promise<CompendiumEntity | null> {
  if (op.op === "create") {
    const res = await fetchCompendiumApi("/api/compendium-v2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(op.payload),
    });
    return parseCompendiumResponse<CompendiumEntity>(
      res,
      "Falha ao sincronizar criação",
    );
  }

  if (op.op === "update") {
    const res = await fetchCompendiumApi(`/api/compendium-v2/${op.entityId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(op.payload),
    });
    return parseCompendiumResponse<CompendiumEntity>(
      res,
      "Falha ao sincronizar atualização",
    );
  }

  if (op.op === "toggleListTag") {
    const res = await fetchCompendiumApi(`/api/compendium-v2/${op.entityId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toggleListTag: { tag: op.listTag, include: op.include },
      }),
    });
    return parseCompendiumResponse<CompendiumEntity>(
      res,
      "Falha ao sincronizar tag de lista",
    );
  }

  if (op.op === "delete") {
    const res = await fetchCompendiumApi(`/api/compendium-v2/${op.entityId}`, {
      method: "DELETE",
    });
    // Se já não existe no servidor (404), considerar removido com sucesso
    if (res.status === 404) return null;
    await parseCompendiumResponse<{ success: boolean }>(
      res,
      "Falha ao sincronizar remoção",
    );
  }

  return null;
}

export const useCompendiumStore = create<CompendiumStoreState>()(
  persist(
    (set, get) => ({
      globalEntities: [],
      entities: [],
      pendingOps: [],
      syncStatus: "idle",
      hasLoadedRemote: false,
      isInitialLoading: false,
      lastSyncedAt: null,
      lastError: null,
      cacheUid: null,
      globalVersion: null,
      userVersion: null,
      hydrated: false,

      ensureSyncedForUser: (uid) => {
        attachSyncListeners();

        const state = get();
        // Aguarda a reidratação assíncrona do IndexedDB antes de disparar sync
        // para não refazer download completo de >3 MB antes do cache local subir.
        if (!state.hydrated) {
          pendingEnsureUid = uid;
          return;
        }

        const uidChanged = state.cacheUid !== uid;
        const alreadyEnsured =
          lastEnsuredUid === uid &&
          (state.hasLoadedRemote || state.isInitialLoading);

        if (alreadyEnsured && !uidChanged) {
          if (state.pendingOps.length > 0 && isOnline()) {
            scheduleDebouncedSync(400);
          }
          return;
        }

        lastEnsuredUid = uid;

        if (uidChanged) {
          // Não transfere operações pendentes de uma conta autenticada anterior para outra conta/sessão
          const switchedFromAuthenticatedUser = state.cacheUid !== null;
          const nextPendingOps = switchedFromAuthenticatedUser
            ? []
            : state.pendingOps;

          if (!uid && state.globalEntities.length > 0) {
            set({
              cacheUid: null,
              userVersion: null,
              pendingOps: nextPendingOps,
              entities: state.globalEntities,
            });
          } else {
            set({
              cacheUid: uid,
              userVersion: null,
              pendingOps: nextPendingOps,
            });
          }

          if (nextPendingOps.length === 0) {
            void get().syncNow({ forcePull: true });
            return;
          }
        }

        if (!state.hasLoadedRemote || state.entities.length === 0) {
          void get().syncNow({ forcePull: true });
        } else if (state.pendingOps.length > 0) {
          void get().syncNow();
        } else if (
          !state.lastSyncedAt ||
          Date.now() - state.lastSyncedAt > STALE_REFRESH_MS
        ) {
          // Checagem condicional leve após 30min mantendo o cache visível (0ms)
          void get().syncNow({ forcePull: true });
        }
      },

      syncNow: async (options) => {
        if (typeof window === "undefined") return;

        if (!isOnline()) {
          set({ syncStatus: "offline", isInitialLoading: false });
          return;
        }

        if (syncInFlight) {
          needsFollowUpSync = true;
          return syncInFlight;
        }

        const run = async () => {
          const initialState = get();
          const showInitialLoading =
            initialState.entities.length === 0 && !initialState.hasLoadedRemote;

          set({
            syncStatus: "syncing",
            lastError: null,
            ...(showInitialLoading ? { isInitialLoading: true } : {}),
          });

          try {
            // 1. Fase de Push: envia todas as operações locais pendentes em ordem FIFO
            while (true) {
              const nextOp = get().pendingOps[0];
              if (!nextOp) break;

              if (!isOnline()) {
                set({ syncStatus: "offline", isInitialLoading: false });
                return;
              }

              const savedEntity = await executeSyncOp(nextOp);

              set((state) => {
                const remainingPending = state.pendingOps.filter(
                  (item) => item.id !== nextOp.id,
                );
                const hasMoreForSameEntity = remainingPending.some(
                  (item) => item.entityId === nextOp.entityId,
                );

                // Reconcilia a entidade retornada pelo servidor sem precisar de Pull completo
                if (savedEntity && !hasMoreForSameEntity) {
                  const exists = state.entities.some(
                    (item) => item.id === savedEntity.id,
                  );
                  const nextEntities = exists
                    ? state.entities.map((item) =>
                        item.id === savedEntity.id ? savedEntity : item,
                      )
                    : [savedEntity, ...state.entities];

                  const nextGlobalEntities =
                    savedEntity.scope === "global"
                      ? state.globalEntities.some(
                          (item) => item.id === savedEntity.id,
                        )
                        ? state.globalEntities.map((item) =>
                            item.id === savedEntity.id ? savedEntity : item,
                          )
                        : [savedEntity, ...state.globalEntities]
                      : state.globalEntities;

                  return {
                    pendingOps: remainingPending,
                    entities: nextEntities,
                    globalEntities: nextGlobalEntities,
                  };
                }

                return { pendingOps: remainingPending };
              });
            }

            // 2. Fase de Pull: APENAS quando explicitamente solicitado (1ª carga, troca de conta, botão manual)
            // Nunca faz Pull completo após Push de edições comuns!
            const shouldPull =
              Boolean(options?.forcePull) ||
              !get().hasLoadedRemote ||
              get().entities.length === 0;

            if (shouldPull && get().pendingOps.length === 0) {
              const versionBeforePull = mutationVersion;
              const current = get();
              const params = new URLSearchParams();
              if (
                current.globalEntities.length > 0 &&
                current.globalVersion &&
                current.globalVersion > 0
              ) {
                params.set("globalVersion", String(current.globalVersion));
              }
              if (current.userVersion && current.entities.length > 0) {
                params.set("userVersion", current.userVersion);
              }
              const query = params.toString();
              const response = await fetchCompendiumApi(
                query
                  ? `/api/compendium-v2/sync?${query}`
                  : "/api/compendium-v2/sync",
                { cache: "no-store" },
              );
              const snapshot =
                await parseCompendiumResponse<SyncSnapshotResponse>(
                  response,
                  "Falha ao sincronizar compendium",
                );

              // Se o usuário fez novas edições locais enquanto o GET estava em voo,
              // não sobrescrevemos o estado otimista — disparamos novo ciclo de push!
              if (
                mutationVersion !== versionBeforePull ||
                get().pendingOps.length > 0
              ) {
                needsFollowUpSync = true;
              } else if (snapshot.notModified) {
                set({
                  hasLoadedRemote: true,
                  isInitialLoading: false,
                  lastSyncedAt: Date.now(),
                  syncStatus: "synced",
                  lastError: null,
                  globalVersion: snapshot.globalVersion,
                  userVersion: snapshot.userVersion,
                });
              } else if (snapshot.globalUnchanged && snapshot.userEntries) {
                set((state) => ({
                  entities: mergeGlobalAndUserLocal(
                    state.globalEntities,
                    snapshot.userEntries ?? [],
                  ),
                  hasLoadedRemote: true,
                  isInitialLoading: false,
                  lastSyncedAt: Date.now(),
                  syncStatus: "synced",
                  lastError: null,
                  globalVersion: snapshot.globalVersion,
                  userVersion: snapshot.userVersion,
                }));
              } else {
                set({
                  globalEntities: deduplicateCompendiumEntities(
                    snapshot.global ?? [],
                  ),
                  entities: deduplicateCompendiumEntities(
                    snapshot.merged ?? [],
                  ),
                  hasLoadedRemote: true,
                  isInitialLoading: false,
                  lastSyncedAt: Date.now(),
                  syncStatus: "synced",
                  lastError: null,
                  globalVersion: snapshot.globalVersion,
                  userVersion: snapshot.userVersion,
                });
              }
            } else {
              set((state) => ({
                isInitialLoading: false,
                lastSyncedAt: Date.now(),
                syncStatus: state.pendingOps.length > 0 ? "pending" : "synced",
              }));
            }
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "Erro ao sincronizar com o servidor";
            set({
              isInitialLoading: false,
              syncStatus: isOnline() ? "error" : "offline",
              lastError: message,
            });
          } finally {
            syncInFlight = null;
            if (needsFollowUpSync) {
              needsFollowUpSync = false;
              if (isOnline() && get().pendingOps.length > 0) {
                scheduleDebouncedSync(400);
              }
            }
          }
        };

        syncInFlight = run();
        return syncInFlight;
      },

      createEntry: (input, opts) => {
        mutationVersion += 1;
        const nowIso = new Date().toISOString();
        const saveAsGlobal = opts.isAdmin && input.targetScope === "global";
        const scope: "global" | "user" = saveAsGlobal ? "global" : "user";
        const id =
          typeof input.id === "string" &&
          /^[a-z0-9-]{3,100}$/.test(input.id.trim())
            ? input.id.trim()
            : generateEntityId(input.category, input.name);

        const entity = buildLocalEntity(
          id,
          input as unknown as Record<string, unknown>,
          {
            scope,
            originId: null,
            isModified: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        );

        const op: CompendiumSyncOp = {
          id: makeOpId(),
          op: "create",
          entityId: id,
          payload: { ...input, id },
          timestamp: Date.now(),
        };

        set((state) => ({
          entities: [entity, ...state.entities],
          globalEntities: saveAsGlobal
            ? [entity, ...state.globalEntities]
            : state.globalEntities,
          pendingOps: [...state.pendingOps, op],
          syncStatus: isOnline() ? "pending" : "offline",
          lastError: null,
        }));

        scheduleDebouncedSync();
        return entity;
      },

      updateEntry: (id, input, opts) => {
        const state = get();
        const existing =
          state.entities.find((item) => item.id === id) ??
          state.entities.find((item) => item.originId === id) ??
          null;
        if (!existing) return null;

        mutationVersion += 1;
        const nowIso = new Date().toISOString();
        const isGlobalDirectEdit =
          existing.scope === "global" &&
          opts.isAdmin &&
          input.targetScope !== "user";

        const nextScope: "global" | "user" = isGlobalDirectEdit
          ? "global"
          : "user";
        const nextOriginId = isGlobalDirectEdit
          ? null
          : existing.scope === "global"
            ? existing.id
            : (existing.originId ?? null);
        const nextIsModified = Boolean(nextOriginId);

        const mergedRaw = {
          ...existing,
          ...input,
          category: existing.category,
        } as Record<string, unknown>;

        const updatedEntity = buildLocalEntity(existing.id, mergedRaw, {
          scope: nextScope,
          originId: nextOriginId,
          isModified: nextIsModified,
          createdAt: existing.createdAt,
          updatedAt: nowIso,
        });

        set((prev) => {
          const nextEntities = prev.entities.map((item) =>
            item.id === existing.id ? updatedEntity : item,
          );
          const nextGlobalEntities = isGlobalDirectEdit
            ? prev.globalEntities.map((item) =>
                item.id === existing.id ? updatedEntity : item,
              )
            : prev.globalEntities;

          // Coalesce com op anterior da mesma entidade para reduzir chamadas à API
          const nextPending = [...prev.pendingOps];
          const existingCreateIdx = nextPending.findIndex(
            (op) => op.op === "create" && op.entityId === existing.id,
          );
          const lastOp = nextPending[nextPending.length - 1];

          if (existingCreateIdx !== -1) {
            const createOp = nextPending[existingCreateIdx];
            if (createOp.op === "create") {
              nextPending[existingCreateIdx] = {
                ...createOp,
                payload: {
                  ...createOp.payload,
                  ...input,
                  category: existing.category,
                  id: existing.id,
                } as CompendiumUpsertInput,
                timestamp: Date.now(),
              };
            }
          } else if (
            lastOp &&
            lastOp.op === "update" &&
            lastOp.entityId === existing.id
          ) {
            nextPending[nextPending.length - 1] = {
              ...lastOp,
              payload: {
                ...lastOp.payload,
                ...input,
              } as Partial<CompendiumUpsertInput>,
              timestamp: Date.now(),
            };
          } else {
            nextPending.push({
              id: makeOpId(),
              op: "update",
              entityId: existing.id,
              payload: input,
              timestamp: Date.now(),
            });
          }

          return {
            entities: nextEntities,
            globalEntities: nextGlobalEntities,
            pendingOps: nextPending,
            syncStatus: isOnline() ? "pending" : "offline",
            lastError: null,
          };
        });

        scheduleDebouncedSync();
        return updatedEntity;
      },

      deleteOrRestoreEntry: (id, opts) => {
        const state = get();
        const existing =
          state.entities.find((item) => item.id === id) ??
          state.entities.find((item) => item.originId === id) ??
          null;
        if (!existing) {
          return { deleted: false, restoredOriginal: false, targetId: null };
        }

        // Usuário não-admin não pode excluir registro global original
        if (existing.scope === "global" && !opts.isAdmin) {
          return { deleted: false, restoredOriginal: false, targetId: null };
        }

        mutationVersion += 1;

        const isRestore =
          existing.scope === "user" &&
          Boolean(existing.isModified || existing.originId);
        const originalId = existing.originId ?? existing.id;
        const originalGlobal = isRestore
          ? (state.globalEntities.find((item) => item.id === originalId) ??
            null)
          : null;

        set((prev) => {
          const hadPendingCreate = prev.pendingOps.some(
            (op) => op.op === "create" && op.entityId === existing.id,
          );

          const nextEntities: CompendiumEntity[] =
            isRestore && originalGlobal
              ? prev.entities.map((item) =>
                  item.id === existing.id
                    ? {
                        ...originalGlobal,
                        scope: "global" as const,
                        isModified: false,
                      }
                    : item,
                )
              : prev.entities.filter((item) => item.id !== existing.id);

          const nextGlobalEntities =
            existing.scope === "global" && opts.isAdmin
              ? prev.globalEntities.filter((item) => item.id !== existing.id)
              : prev.globalEntities;

          // Remove ops anteriores para o mesmo ID
          const filteredPending = prev.pendingOps.filter(
            (op) => op.entityId !== existing.id,
          );

          // Se nunca chegou ao servidor (tinha create pendente), não precisa mandar DELETE
          const nextPending: CompendiumSyncOp[] = hadPendingCreate
            ? filteredPending
            : [
                ...filteredPending,
                {
                  id: makeOpId(),
                  op: "delete",
                  entityId: existing.id,
                  timestamp: Date.now(),
                },
              ];

          return {
            entities: nextEntities,
            globalEntities: nextGlobalEntities,
            pendingOps: nextPending,
            syncStatus:
              nextPending.length === 0
                ? isOnline()
                  ? "synced"
                  : "offline"
                : isOnline()
                  ? "pending"
                  : "offline",
            lastError: null,
          };
        });

        if (get().pendingOps.length > 0) {
          scheduleDebouncedSync();
        }

        return {
          deleted: true,
          restoredOriginal: Boolean(isRestore && originalGlobal),
          targetId: isRestore && originalGlobal ? originalGlobal.id : null,
        };
      },

      toggleListTag: (entityId, listTag, include, opts) => {
        const state = get();
        const existing =
          state.entities.find((item) => item.id === entityId) ??
          state.entities.find((item) => item.originId === entityId) ??
          null;
        if (!existing || existing.category === "listas") return null;

        const normalized = normalizeTag(listTag);
        if (!normalized) return existing;

        const hasTag = existing.tags.includes(normalized);
        if ((include && hasTag) || (!include && !hasTag)) {
          return existing;
        }

        mutationVersion += 1;
        const nowIso = new Date().toISOString();
        const nextTags = include
          ? [...existing.tags, normalized]
          : existing.tags.filter((tag) => tag !== normalized);

        const isGlobalDirectEdit = existing.scope === "global" && opts.isAdmin;
        const nextScope: "global" | "user" = isGlobalDirectEdit
          ? "global"
          : "user";
        const nextOriginId = isGlobalDirectEdit
          ? null
          : existing.scope === "global"
            ? existing.id
            : (existing.originId ?? null);

        const updatedEntity: CompendiumEntity = {
          ...existing,
          tags: nextTags,
          scope: nextScope,
          originId: nextOriginId,
          isModified: Boolean(nextOriginId),
          updatedAt: nowIso,
        };

        set((prev) => {
          const nextEntities = prev.entities.map((item) =>
            item.id === existing.id ? updatedEntity : item,
          );
          const nextGlobalEntities = isGlobalDirectEdit
            ? prev.globalEntities.map((item) =>
                item.id === existing.id ? updatedEntity : item,
              )
            : prev.globalEntities;

          const nextPending = [...prev.pendingOps];
          const createIdx = nextPending.findIndex(
            (op) => op.op === "create" && op.entityId === existing.id,
          );

          if (createIdx !== -1) {
            const createOp = nextPending[createIdx];
            if (createOp.op === "create") {
              nextPending[createIdx] = {
                ...createOp,
                payload: {
                  ...createOp.payload,
                  tags: nextTags,
                },
                timestamp: Date.now(),
              };
            }
          } else {
            // Se há uma op toggleListTag pendente para a mesma (entityId, listTag),
            // cancela se for o inverso ou substitui se for igual.
            const reverseIdx = nextPending.findLastIndex(
              (op) =>
                op.op === "toggleListTag" &&
                op.entityId === existing.id &&
                op.listTag === normalized,
            );

            if (reverseIdx !== -1) {
              const prevToggle = nextPending[reverseIdx];
              if (
                prevToggle.op === "toggleListTag" &&
                prevToggle.include !== include
              ) {
                nextPending.splice(reverseIdx, 1);
              }
            } else {
              nextPending.push({
                id: makeOpId(),
                op: "toggleListTag",
                entityId: existing.id,
                listTag: normalized,
                include,
                timestamp: Date.now(),
              });
            }
          }

          return {
            entities: nextEntities,
            globalEntities: nextGlobalEntities,
            pendingOps: nextPending,
            syncStatus:
              nextPending.length === 0
                ? isOnline()
                  ? "synced"
                  : "offline"
                : isOnline()
                  ? "pending"
                  : "offline",
            lastError: null,
          };
        });

        if (get().pendingOps.length > 0) {
          scheduleDebouncedSync();
        }

        return updatedEntity;
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => compendiumIndexedDbStorage),
      partialize: (state): PersistedCompendiumSlice => ({
        globalEntities: state.globalEntities,
        // Salva apenas overrides/itens próprios do usuário para não duplicar ~3,2 MB de entidades globais
        userEntities: state.entities.filter((entry) => entry.scope === "user"),
        pendingOps: state.pendingOps,
        hasLoadedRemote: state.hasLoadedRemote,
        lastSyncedAt: state.lastSyncedAt,
        cacheUid: state.cacheUid,
        globalVersion: state.globalVersion,
        userVersion: state.userVersion,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as PersistedCompendiumSlice;
        const globalEntities = deduplicateCompendiumEntities(
          persisted.globalEntities ?? [],
        );
        const entities = Array.isArray(persisted.userEntities)
          ? mergeGlobalAndUserLocal(globalEntities, persisted.userEntities)
          : deduplicateCompendiumEntities(persisted.entities ?? globalEntities);

        return {
          ...currentState,
          globalEntities,
          entities,
          pendingOps: Array.isArray(persisted.pendingOps)
            ? persisted.pendingOps
            : currentState.pendingOps,
          hasLoadedRemote: Boolean(persisted.hasLoadedRemote),
          lastSyncedAt: persisted.lastSyncedAt ?? null,
          cacheUid: persisted.cacheUid ?? null,
          globalVersion: persisted.globalVersion ?? null,
          userVersion: persisted.userVersion ?? null,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.hydrated = true;
          if (state.pendingOps.length > 0) {
            state.syncStatus = isOnline() ? "pending" : "offline";
          } else if (state.hasLoadedRemote) {
            state.syncStatus = isOnline() ? "synced" : "offline";
          }
        } else {
          queueMicrotask(() => {
            useCompendiumStore.setState({ hydrated: true });
          });
        }

        if (pendingEnsureUid !== undefined) {
          const uidToEnsure = pendingEnsureUid;
          pendingEnsureUid = undefined;
          queueMicrotask(() => {
            useCompendiumStore.getState().ensureSyncedForUser(uidToEnsure);
          });
        }
      },
    },
  ),
);

/**
 * Consulta síncrona sobre as entidades em memória/localStorage (mesma lógica do servidor).
 */
export function queryLocalCompendium(
  allMerged: CompendiumEntity[],
  query: LocalCompendiumQuery,
): CompendiumListResponse {
  const page = Math.max(1, query.page ?? 1);
  const perPage = Math.min(Math.max(1, query.perPage ?? 50), 500);
  const from = (page - 1) * perPage;

  let entries = deduplicateCompendiumEntities(allMerged);

  if (query.category) {
    entries = entries.filter((entry) => entry.category === query.category);
  }

  if (query.dmScreen !== undefined) {
    entries = entries.filter((entry) => entry.dmScreen === query.dmScreen);
  }

  if (query.scope) {
    entries = entries.filter((entry) => entry.scope === query.scope);
  }

  if (query.itemType?.trim()) {
    const typeLower = query.itemType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "itens" && entry.type.toLowerCase() === typeLower,
    );
  }

  if (query.spellType?.trim()) {
    const typeLower = query.spellType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "feitiços" &&
        getSpellClasses(entry).some((c) => c.type.toLowerCase() === typeLower),
    );
  }

  if (query.abilityType?.trim()) {
    const typeLower = query.abilityType.trim().toLowerCase();
    entries = entries.filter(
      (entry) =>
        entry.category === "habilidades" &&
        entry.type.toLowerCase().includes(typeLower),
    );
  }

  if (query.listTag?.trim()) {
    const targetTag = normalizeTag(query.listTag);
    entries = entries.filter(
      (entry) => entry.category !== "listas" && entry.tags.includes(targetTag),
    );
  }

  const normalizedTags = normalizeTags(query.tags);
  if (normalizedTags.length > 0) {
    entries = entries.filter((entry) =>
      normalizedTags.every((tag) => entry.tags.includes(tag)),
    );
  }

  const searchLower = query.search?.trim().toLowerCase();
  if (searchLower) {
    entries = entries.filter(
      (entry) =>
        entry.name.toLowerCase().includes(searchLower) ||
        entry.shortDescription.toLowerCase().includes(searchLower) ||
        entry.tags.some((tag) => tag.includes(searchLower)),
    );
  }

  const sort = query.sort ?? "name_asc";
  entries = [...entries].sort((a, b) => {
    let primary = 0;
    if (sort === "name_asc") {
      primary = a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    } else if (sort === "name_desc") {
      primary = b.name.localeCompare(a.name, "pt-BR", { sensitivity: "base" });
    } else if (sort === "category_asc") {
      primary = a.category.localeCompare(b.category, "pt-BR", {
        sensitivity: "base",
      });
    } else if (sort === "category_desc") {
      primary = b.category.localeCompare(a.category, "pt-BR", {
        sensitivity: "base",
      });
    } else {
      primary = b.updatedAt.localeCompare(a.updatedAt);
    }

    if (primary !== 0) return primary;
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });

  const total = entries.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const paged = entries.slice(from, from + perPage);

  const nonListEntities = allMerged.filter(
    (entry) => entry.category !== "listas",
  );

  const items: CompendiumListItem[] = paged.map((entry) => {
    if (entry.category === "listas") {
      const members = nonListEntities.filter((candidate) =>
        candidate.tags.includes(entry.listTag),
      );
      return {
        ...entry,
        listStats: computeListStats(members),
      };
    }
    return entry;
  });

  return {
    items,
    page,
    perPage,
    total,
    totalPages,
  };
}

/**
 * Resolve detalhe + traits + membros de lista de forma 100% síncrona sobre o cache local.
 */
export function getLocalEntryDetail(
  allMerged: CompendiumEntity[],
  id: string,
): CompendiumDetailResponse | null {
  const entry =
    allMerged.find((item) => item.id === id) ??
    allMerged.find((item) => item.originId === id) ??
    null;

  if (!entry) return null;

  if (entry.category === "listas") {
    const listMembers = allMerged
      .filter(
        (candidate) =>
          candidate.category !== "listas" &&
          candidate.tags.includes(entry.listTag),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );

    return {
      entry,
      listMembers,
      listStats: computeListStats(listMembers),
    };
  }

  if (
    entry.category === "raças" ||
    entry.category === "classes" ||
    entry.category === "monstros"
  ) {
    const resolvedTraits = resolveEntityTraits(entry, allMerged);
    return {
      entry,
      resolvedTraits,
    };
  }

  return { entry };
}
