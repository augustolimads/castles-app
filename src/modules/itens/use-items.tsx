"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "@/modules/compendium-v2/data/client-fetch";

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
}

export function useItems() {
  const { user, initialized } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetchCompendiumApi("/api/items");
        const data = await parseCompendiumResponse<Item[]>(
          res,
          "Failed to fetch items",
        );
        if (!cancelled) {
          setItems(data);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [initialized, user?.uid]);

  return { items, loading, error };
}
