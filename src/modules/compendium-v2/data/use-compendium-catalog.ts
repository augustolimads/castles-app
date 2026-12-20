"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import { deduplicateSpellEntities } from "../domain/spell-dedup";
import type {
  AbilityEntity,
  ListEntity,
  MonsterEntity,
  SpellEntity,
} from "../domain/types";
import {
  classEntitiesToLegacyClasses,
  type LegacyCharClass,
  type LegacyRace,
  raceEntitiesToLegacyRaces,
} from "./adapters";
import { fetchCompendiumApi } from "./client-fetch";
import { useCompendiumStore } from "./compendium-store";

export function useIsAdmin(): { isAdmin: boolean; loading: boolean } {
  const { user, initialized } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!initialized) return;
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetchCompendiumApi("/api/auth/me")
      .then((res) => res.json())
      .then((data: { isAdmin?: boolean }) => {
        if (!cancelled) {
          setIsAdmin(Boolean(data.isAdmin));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, initialized]);

  return { isAdmin, loading };
}

function useSyncedCompendiumEntities() {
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

  const loading =
    entities.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));

  return { entities, loading, error: entities.length === 0 ? lastError : null };
}

export function useCompendiumLists(): {
  lists: ListEntity[];
  loading: boolean;
} {
  const { entities, loading } = useSyncedCompendiumEntities();

  const lists = useMemo(
    () =>
      entities
        .filter((item): item is ListEntity => item.category === "listas")
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  return { lists, loading };
}

export function useCompendiumAbilities(): {
  abilities: AbilityEntity[];
  loading: boolean;
} {
  const { entities, loading } = useSyncedCompendiumEntities();

  const abilities = useMemo(
    () =>
      entities
        .filter(
          (item): item is AbilityEntity => item.category === "habilidades",
        )
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  return { abilities, loading };
}

export function useCompendiumSpells(): {
  spells: SpellEntity[];
  loading: boolean;
} {
  const { entities, loading } = useSyncedCompendiumEntities();

  const spells = useMemo(
    () =>
      deduplicateSpellEntities(
        entities.filter(
          (item): item is SpellEntity => item.category === "feitiços",
        ),
      ).sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      ),
    [entities],
  );

  return { spells, loading };
}

export function useCompendiumRacesAndClasses(): {
  races: LegacyRace[];
  classes: LegacyCharClass[];
  loading: boolean;
} {
  const { entities, loading } = useSyncedCompendiumEntities();

  const races = useMemo(() => raceEntitiesToLegacyRaces(entities), [entities]);
  const classes = useMemo(
    () => classEntitiesToLegacyClasses(entities),
    [entities],
  );

  return { races, classes, loading };
}

export function useCompendiumMonsters(): {
  monsters: MonsterEntity[];
  abilitiesById: Map<string, AbilityEntity>;
  loading: boolean;
} {
  const { entities, loading } = useSyncedCompendiumEntities();

  const monsters = useMemo(
    () =>
      entities
        .filter((item): item is MonsterEntity => item.category === "monstros")
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  const abilitiesById = useMemo(() => {
    const map = new Map<string, AbilityEntity>();
    for (const item of entities) {
      if (item.category === "habilidades") {
        map.set(item.id, item);
      }
    }
    return map;
  }, [entities]);

  return { monsters, abilitiesById, loading };
}
