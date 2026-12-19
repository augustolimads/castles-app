"use client";

import { useEffect, useMemo } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import { itemEntityToStoreItem } from "@/modules/compendium-v2/data/adapters";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import type { ItemEntity } from "@/modules/compendium-v2/domain/types";
import type { ItemClassification } from "@/modules/fichas/types";

export interface Item {
  id: string;
  type: string;
  name: string;
  gold: number;
  ev: number | null;
  obs: string;
  effect: string;
  proficience: string[];
  icon: string;
  tags: string;
  image: string;
  classification?: ItemClassification;
}

export function useItems() {
  const { user, initialized } = useAuth();
  const entities = useCompendiumStore((state) => state.entities);
  const isInitialLoading = useCompendiumStore(
    (state) => state.isInitialLoading,
  );
  const hasLoadedRemote = useCompendiumStore((state) => state.hasLoadedRemote);
  const lastError = useCompendiumStore((state) => state.lastError);
  const ensureSyncedForUser = useCompendiumStore(
    (state) => state.ensureSyncedForUser,
  );

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  const items = useMemo<Item[]>(
    () =>
      entities
        .filter((entity): entity is ItemEntity => entity.category === "itens")
        .map(itemEntityToStoreItem)
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  const loading =
    items.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));
  const error = items.length === 0 && lastError ? new Error(lastError) : null;

  return { items, loading, error };
}
