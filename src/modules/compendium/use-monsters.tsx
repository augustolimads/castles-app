"use client";

import { useEffect, useMemo } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import { monsterEntityToLegacyMonster } from "@/modules/compendium-v2/data/adapters";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import type { MonsterEntity } from "@/modules/compendium-v2/domain/types";

export interface Monster {
  id: string;
  nome: string;
  nivel: string;
  pv: string;
  numero: string;
  ca: string;
  rm: string;
  tamanho: string;
  jp: string;
  inteligencia: string;
  movimento: string;
  disposicao: string;
  sanidade: string;
  clima: string;
  ataques: string;
  bioma: string;
  xp: string;
  tesouros: string;
  habilidades: string;
  pag: string;
  bloco: number;
}

export function useMonsters() {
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

  const monsters = useMemo<Monster[]>(
    () =>
      entities
        .filter((e): e is MonsterEntity => e.category === "monstros")
        .map(monsterEntityToLegacyMonster)
        .sort((a, b) =>
          a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  const loading =
    entities.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));
  const error =
    entities.length === 0 && lastError ? new Error(lastError) : null;

  return { monsters, loading, error };
}
