"use client";

import { useEffect, useState } from "react";
import { syncedLocalStorage } from "@/lib/sync";
import {
  type Container,
  createContainerInStorage,
  ensureGroupContainerInStorage,
  syncGroupContainerNameInStorage,
  unlinkGroupContainerInStorage,
} from "@/modules/containers/use-containers";

export interface SheetGroup {
  id: string;
  name: string;
  sheetIds: string[];
  createdAt: number;
  containerId?: string;
}

const SHEET_GROUPS_STORAGE_KEY = "castles-sheet-groups";
const SHEET_GROUPS_UPDATED_EVENT = "sheet-groups-updated";
const PINNED_GROUPS_STORAGE_KEY = "castles-pinned-sheet-groups";
const PINNED_GROUPS_UPDATED_EVENT = "pinned-sheet-groups-updated";
export const MAX_PINNED_SHEET_GROUPS = 2;
export const DEFAULT_SHEET_GROUP_NAME = "sem nome";
export const DEFAULT_SHEET_GROUP_ID = "sheet-group-default";

export type PinGroupResult =
  | { ok: true; pinnedIds: string[] }
  | { ok: false; reason: "limit_reached"; pinnedIds: string[] };

/**
 * Aplica a regra pura de fixação de grupos (máximo de 2 atalhos simultâneos).
 */
export function computeNextPinnedGroupIds(
  currentIds: string[],
  targetGroupId: string,
  action: "pin" | "unpin",
  maxPinned = MAX_PINNED_SHEET_GROUPS,
): PinGroupResult {
  const unique = Array.from(new Set(currentIds));

  if (action === "unpin") {
    return {
      ok: true,
      pinnedIds: unique.filter((id) => id !== targetGroupId),
    };
  }

  if (unique.includes(targetGroupId)) {
    return { ok: true, pinnedIds: unique };
  }

  if (unique.length >= maxPinned) {
    return { ok: false, reason: "limit_reached", pinnedIds: unique };
  }

  return { ok: true, pinnedIds: [...unique, targetGroupId] };
}

function getStoredPinnedGroupIds(): string[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = localStorage.getItem(PINNED_GROUPS_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is string => typeof item === "string" && Boolean(item),
      )
      .slice(0, MAX_PINNED_SHEET_GROUPS);
  } catch {
    return [];
  }
}

function savePinnedGroupIds(ids: string[]) {
  if (typeof window === "undefined") return;

  const trimmed = Array.from(new Set(ids)).slice(0, MAX_PINNED_SHEET_GROUPS);
  syncedLocalStorage.setItem(
    PINNED_GROUPS_STORAGE_KEY,
    JSON.stringify(trimmed),
  );
  window.dispatchEvent(new Event(PINNED_GROUPS_UPDATED_EVENT));
  window.dispatchEvent(new Event("storage"));
}

export function pinSheetGroup(groupId: string): PinGroupResult {
  const storedGroups = getStoredGroups();
  const validGroupIds = new Set(storedGroups.map((g) => g.id));
  const activePinned = getStoredPinnedGroupIds().filter((id) =>
    validGroupIds.has(id),
  );
  const result = computeNextPinnedGroupIds(activePinned, groupId, "pin");
  if (result.ok) {
    savePinnedGroupIds(result.pinnedIds);
  }
  return result;
}

export function unpinSheetGroup(groupId: string): PinGroupResult {
  const current = getStoredPinnedGroupIds();
  const result = computeNextPinnedGroupIds(current, groupId, "unpin");
  savePinnedGroupIds(result.pinnedIds);
  return result;
}

export function usePinnedSheetGroups() {
  const [pinnedGroupIds, setPinnedGroupIds] = useState<string[]>([]);

  useEffect(() => {
    const loadPinned = () => {
      setPinnedGroupIds(getStoredPinnedGroupIds());
    };

    loadPinned();

    window.addEventListener(PINNED_GROUPS_UPDATED_EVENT, loadPinned);
    window.addEventListener("storage", loadPinned);

    return () => {
      window.removeEventListener(PINNED_GROUPS_UPDATED_EVENT, loadPinned);
      window.removeEventListener("storage", loadPinned);
    };
  }, []);

  return {
    pinnedGroupIds,
    pinGroup: pinSheetGroup,
    unpinGroup: unpinSheetGroup,
  };
}

function getStoredGroups(): SheetGroup[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = localStorage.getItem(SHEET_GROUPS_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveGroups(groups: SheetGroup[]) {
  if (typeof window === "undefined") return;

  syncedLocalStorage.setItem(SHEET_GROUPS_STORAGE_KEY, JSON.stringify(groups));
  window.dispatchEvent(new Event(SHEET_GROUPS_UPDATED_EVENT));
  window.dispatchEvent(new Event("storage"));
}

export function ensureDefaultSheetGroup(): SheetGroup {
  const groups = getStoredGroups();
  const existingDefault = groups.find(
    (group) => group.id === DEFAULT_SHEET_GROUP_ID,
  );

  if (existingDefault) {
    if (existingDefault.name !== DEFAULT_SHEET_GROUP_NAME) {
      const updated = groups.map((group) =>
        group.id === DEFAULT_SHEET_GROUP_ID
          ? { ...group, name: DEFAULT_SHEET_GROUP_NAME }
          : group,
      );
      saveGroups(updated);
      return updated.find(
        (group) => group.id === DEFAULT_SHEET_GROUP_ID,
      ) as SheetGroup;
    }
    return existingDefault;
  }

  const defaultGroup: SheetGroup = {
    id: DEFAULT_SHEET_GROUP_ID,
    name: DEFAULT_SHEET_GROUP_NAME,
    sheetIds: [],
    createdAt: Date.now(),
  };

  saveGroups([...groups, defaultGroup]);
  return defaultGroup;
}

export function removeSheetFromAllGroups(sheetId: string) {
  const groups = getStoredGroups();
  const updated = groups.map((group) => ({
    ...group,
    sheetIds: group.sheetIds.filter((id) => id !== sheetId),
  }));

  saveGroups(updated);
}

export function assignSheetToGroup(sheetId: string, targetGroupId: string) {
  const groups = getStoredGroups();
  if (groups.length === 0) {
    ensureDefaultSheetGroup();
    assignSheetToGroup(sheetId, targetGroupId);
    return;
  }

  const targetExists = groups.some((group) => group.id === targetGroupId);
  if (!targetExists) return;

  const updated = groups.map((group) => {
    const withoutSheet = group.sheetIds.filter((id) => id !== sheetId);

    if (group.id === targetGroupId) {
      return {
        ...group,
        sheetIds: [...withoutSheet, sheetId],
      };
    }

    return {
      ...group,
      sheetIds: withoutSheet,
    };
  });

  saveGroups(updated);
}

export function assignSheetToDefaultGroup(sheetId: string) {
  const defaultGroup = ensureDefaultSheetGroup();
  assignSheetToGroup(sheetId, defaultGroup.id);
}

/**
 * Garante a existência de um container em `/containers` vinculado ao grupo informado
 * (inclusive para grupos antigos criados antes da funcionalidade ou o grupo padrão "sem nome")
 * e persiste `containerId` no grupo se ainda não estiver salvo.
 */
export function ensureGroupContainer(groupId: string): Container | null {
  const allGroups = getStoredGroups();
  const target = allGroups.find((group) => group.id === groupId);
  if (!target) return null;

  const container = ensureGroupContainerInStorage(target);
  if (target.containerId !== container.id) {
    const updated = allGroups.map((group) =>
      group.id === groupId ? { ...group, containerId: container.id } : group,
    );
    saveGroups(updated);
  }

  return container;
}

export function useSheetGroups() {
  const [groups, setGroups] = useState<SheetGroup[]>([]);

  useEffect(() => {
    const loadGroups = () => {
      const stored = getStoredGroups();

      if (stored.length === 0) {
        const defaultGroup = ensureDefaultSheetGroup();
        setGroups([defaultGroup]);
        return;
      }

      const sorted = [...stored].sort((a, b) => a.createdAt - b.createdAt);
      setGroups(sorted);
    };

    loadGroups();

    const handleUpdate = () => loadGroups();
    window.addEventListener(SHEET_GROUPS_UPDATED_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener(SHEET_GROUPS_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const createGroup = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    const allGroups = getStoredGroups();
    const newGroupId = `sheet-group-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const linkedContainer = createContainerInStorage(trimmed, {
      groupId: newGroupId,
    });
    const newGroup: SheetGroup = {
      id: newGroupId,
      name: trimmed,
      sheetIds: [],
      createdAt: Date.now(),
      containerId: linkedContainer.id,
    };

    saveGroups([...allGroups, newGroup]);
  };

  const renameGroup = (groupId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (groupId === DEFAULT_SHEET_GROUP_ID) return;

    const allGroups = getStoredGroups();
    const target = allGroups.find((group) => group.id === groupId);
    const updated = allGroups.map((group) =>
      group.id === groupId ? { ...group, name: trimmed } : group,
    );

    saveGroups(updated);
    syncGroupContainerNameInStorage(groupId, target?.containerId, trimmed);
  };

  const deleteGroup = (groupId: string) => {
    if (groupId === DEFAULT_SHEET_GROUP_ID) return;

    const allGroups = getStoredGroups();
    const defaultGroup = ensureDefaultSheetGroup();

    const groupToDelete = allGroups.find((group) => group.id === groupId);
    if (!groupToDelete) return;

    const movedSheetIds = groupToDelete.sheetIds;

    const updated = allGroups
      .filter((group) => group.id !== groupId)
      .map((group) => {
        if (group.id !== defaultGroup.id) return group;

        const mergedIds = Array.from(
          new Set([...group.sheetIds, ...movedSheetIds]),
        );
        return { ...group, sheetIds: mergedIds };
      });

    saveGroups(updated);
    unpinSheetGroup(groupId);
    unlinkGroupContainerInStorage(groupId, groupToDelete.containerId);
  };

  return {
    groups,
    createGroup,
    renameGroup,
    deleteGroup,
    assignSheetToGroup,
  };
}
