"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import type {
  AbilityEntity,
  CompendiumEntity,
  CompendiumListResponse,
  ListEntity,
} from "../domain/types";
import {
  classEntitiesToLegacyClasses,
  type LegacyCharClass,
  type LegacyRace,
  raceEntitiesToLegacyRaces,
} from "./adapters";
import { fetchCompendiumApi, parseCompendiumResponse } from "./client-fetch";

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

export function useCompendiumLists(): {
  lists: ListEntity[];
  loading: boolean;
} {
  const { user, initialized } = useAuth();
  const [lists, setLists] = useState<ListEntity[]>([]);
  const [loading, setLoading] = useState(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetchCompendiumApi(
          "/api/compendium-v2?category=listas&perPage=200&sort=name_asc",
        );
        const data = await parseCompendiumResponse<CompendiumListResponse>(
          res,
          "Falha ao carregar listas",
        );
        if (!cancelled) {
          setLists(
            data.items.filter(
              (item): item is ListEntity => item.category === "listas",
            ),
          );
        }
      } catch (error) {
        console.error("[useCompendiumLists]", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, initialized]);

  return { lists, loading };
}

export function useCompendiumAbilities(): {
  abilities: AbilityEntity[];
  loading: boolean;
} {
  const { user, initialized } = useAuth();
  const [abilities, setAbilities] = useState<AbilityEntity[]>([]);
  const [loading, setLoading] = useState(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetchCompendiumApi(
          "/api/compendium-v2?category=habilidades&perPage=500&sort=name_asc",
        );
        const data = await parseCompendiumResponse<CompendiumListResponse>(
          res,
          "Falha ao carregar habilidades",
        );
        if (!cancelled) {
          setAbilities(
            data.items.filter(
              (item): item is AbilityEntity => item.category === "habilidades",
            ),
          );
        }
      } catch (error) {
        console.error("[useCompendiumAbilities]", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, initialized]);

  return { abilities, loading };
}

let cachedCatalogPromise: Promise<CompendiumEntity[]> | null = null;
let cachedCatalogUid: string | null | undefined;

async function fetchRacesAndClassesCatalog(
  uid: string | null,
): Promise<CompendiumEntity[]> {
  if (cachedCatalogPromise && cachedCatalogUid === uid) {
    return cachedCatalogPromise;
  }

  cachedCatalogUid = uid;
  cachedCatalogPromise = (async () => {
    const [racesRes, classesRes, abilitiesRes] = await Promise.all([
      fetchCompendiumApi(
        "/api/compendium-v2?category=ra%C3%A7as&perPage=200&sort=name_asc",
      ),
      fetchCompendiumApi(
        "/api/compendium-v2?category=classes&perPage=200&sort=name_asc",
      ),
      fetchCompendiumApi(
        "/api/compendium-v2?category=habilidades&perPage=500&sort=name_asc",
      ),
    ]);

    const [racesData, classesData, abilitiesData] = await Promise.all([
      parseCompendiumResponse<CompendiumListResponse>(racesRes, "Erro raças"),
      parseCompendiumResponse<CompendiumListResponse>(
        classesRes,
        "Erro classes",
      ),
      parseCompendiumResponse<CompendiumListResponse>(
        abilitiesRes,
        "Erro habilidades",
      ),
    ]);

    return [...racesData.items, ...classesData.items, ...abilitiesData.items];
  })();

  try {
    return await cachedCatalogPromise;
  } catch (error) {
    cachedCatalogPromise = null;
    throw error;
  }
}

export function useCompendiumRacesAndClasses(): {
  races: LegacyRace[];
  classes: LegacyCharClass[];
  loading: boolean;
} {
  const { user, initialized } = useAuth();
  const [races, setRaces] = useState<LegacyRace[]>([]);
  const [classes, setClasses] = useState<LegacyCharClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    fetchRacesAndClassesCatalog(user?.uid ?? null)
      .then((entities) => {
        if (!cancelled) {
          setRaces(raceEntitiesToLegacyRaces(entities));
          setClasses(classEntitiesToLegacyClasses(entities));
          setLoading(false);
        }
      })
      .catch((error) => {
        console.error("[useCompendiumRacesAndClasses]", error);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, initialized]);

  return { races, classes, loading };
}
