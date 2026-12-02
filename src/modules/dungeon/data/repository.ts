import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { ServerAuthUser } from "@/lib/firebase/server-auth";
import { clampDungeonDimensions } from "../domain/grid-ops";
import { DUNGEON_THEMES } from "../domain/themes";
import {
  type CellData,
  type DungeonMap,
  type DungeonThemeId,
  generateDungeonId,
  isCellEmpty,
} from "../domain/types";

export const DUNGEONS_COLLECTION = "dungeons";

function getDungeonsCollection() {
  return getAdminDb().collection(DUNGEONS_COLLECTION);
}

function isValidTheme(value: unknown): value is DungeonThemeId {
  return typeof value === "string" && value in DUNGEON_THEMES;
}

function parseDim(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(num);
}

function sanitizeCells(raw: unknown): Record<string, CellData> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, CellData> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+,\d+$/.test(key)) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const cell = value as CellData;
    if (!isCellEmpty(cell)) {
      result[key] = cell;
    }
  }
  return result;
}

export function sanitizeDungeonDoc(
  id: string,
  raw: Record<string, unknown>,
): DungeonMap {
  const nowIso = new Date().toISOString();
  const { width, height } = clampDungeonDimensions(
    parseDim(raw.width, 32),
    parseDim(raw.height, 24),
  );
  return {
    id,
    name: String(raw.name ?? "Mapa sem nome").trim() || "Mapa sem nome",
    description: String(raw.description ?? ""),
    ownerId: typeof raw.ownerId === "string" ? raw.ownerId : null,
    ownerName: typeof raw.ownerName === "string" ? raw.ownerName : null,
    width,
    height,
    theme: isValidTheme(raw.theme) ? raw.theme : "crosshatch",
    showGrid: raw.showGrid !== false,
    gridSizeFt: Math.max(1, Math.min(100, Number(raw.gridSizeFt) || 5)),
    cells: sanitizeCells(raw.cells),
    thumbnail: typeof raw.thumbnail === "string" ? raw.thumbnail : "",
    createdAt: String(raw.createdAt ?? nowIso),
    updatedAt: String(raw.updatedAt ?? raw.createdAt ?? nowIso),
  };
}

/**
 * Remove segredos do Mestre (gmOnly, portas secretas e conteúdo sob névoa) antes de
 * enviar o mapa para visitantes públicos que não são o autor.
 */
export function sanitizeDungeonForPlayerView(map: DungeonMap): DungeonMap {
  const safeCells: Record<string, CellData> = {};

  for (const [key, cell] of Object.entries(map.cells)) {
    if (cell.fog) {
      safeCells[key] = { fog: true };
      continue;
    }

    if (cell.gmOnly) {
      if (cell.divider === "secret-door") {
        safeCells[key] = { divider: "wall" };
      }
      continue;
    }

    if (cell.divider === "secret-door") {
      safeCells[key] = { ...cell, divider: "wall" };
      continue;
    }

    safeCells[key] = cell;
  }

  return {
    ...map,
    cells: safeCells,
  };
}

export async function listUserDungeons(userId: string): Promise<DungeonMap[]> {
  if (!isFirebaseAdminConfigured()) return [];

  const snapshot = await getDungeonsCollection()
    .where("ownerId", "==", userId)
    .get();

  return snapshot.docs
    .map((doc) =>
      sanitizeDungeonDoc(doc.id, doc.data() as Record<string, unknown>),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDungeonById(
  id: string,
  requester: ServerAuthUser | null,
): Promise<{ map: DungeonMap; isOwner: boolean } | null> {
  if (!isFirebaseAdminConfigured()) return null;

  const snap = await getDungeonsCollection().doc(id).get();
  if (!snap.exists) return null;

  const map = sanitizeDungeonDoc(
    snap.id,
    snap.data() as Record<string, unknown>,
  );
  const isOwner = Boolean(requester && map.ownerId === requester.uid);

  return {
    map: isOwner ? map : sanitizeDungeonForPlayerView(map),
    isOwner,
  };
}

export async function upsertDungeon(
  user: ServerAuthUser,
  input: Partial<DungeonMap> & { id?: string },
): Promise<{ map?: DungeonMap; forbidden?: boolean }> {
  if (!isFirebaseAdminConfigured()) {
    throw new Error("Firebase Admin não configurado.");
  }

  const col = getDungeonsCollection();
  const requestedId =
    typeof input.id === "string" &&
    /^[a-zA-Z0-9_-]{4,80}$/.test(input.id.trim())
      ? input.id.trim()
      : generateDungeonId();

  const existingSnap = await col.doc(requestedId).get();
  const nowIso = new Date().toISOString();

  if (existingSnap.exists) {
    const existingData = existingSnap.data() as Record<string, unknown>;
    if (existingData.ownerId && existingData.ownerId !== user.uid) {
      return { forbidden: true };
    }

    const merged = sanitizeDungeonDoc(requestedId, {
      ...existingData,
      ...input,
      ownerId: user.uid,
      ownerName:
        user.displayName ?? user.email ?? existingData.ownerName ?? null,
      createdAt: existingData.createdAt ?? nowIso,
      updatedAt: nowIso,
    });

    await col.doc(requestedId).set(merged);
    return { map: merged };
  }

  const created = sanitizeDungeonDoc(requestedId, {
    ...input,
    ownerId: user.uid,
    ownerName: user.displayName ?? user.email ?? null,
    createdAt: input.createdAt ?? nowIso,
    updatedAt: nowIso,
  });

  await col.doc(requestedId).set(created);
  return { map: created };
}

export async function deleteDungeon(
  user: ServerAuthUser,
  id: string,
): Promise<{ deleted: boolean; forbidden?: boolean }> {
  if (!isFirebaseAdminConfigured()) return { deleted: false };

  const col = getDungeonsCollection();
  const snap = await col.doc(id).get();
  if (!snap.exists) {
    return { deleted: false };
  }

  const data = snap.data() as Record<string, unknown>;
  if (data.ownerId && data.ownerId !== user.uid) {
    return { deleted: false, forbidden: true };
  }

  await col.doc(id).delete();
  return { deleted: true };
}
