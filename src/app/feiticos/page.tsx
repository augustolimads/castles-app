"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import {
  type LegacySpell,
  spellEntityToLegacySpell,
} from "@/modules/compendium-v2/data/adapters";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "@/modules/compendium-v2/data/client-fetch";
import type {
  CompendiumListResponse,
  SpellEntity,
} from "@/modules/compendium-v2/domain/types";
import { SpellsContent } from "@/modules/feiticos/ui/spells-content";

export default function FeiticosPage() {
  const { user, initialized } = useAuth();
  const [spells, setSpells] = useState<LegacySpell[]>([]);
  const [loading, setLoading] = useState(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetchCompendiumApi(
          "/api/compendium-v2?category=feiti%C3%A7os&perPage=500&sort=name_asc",
        );
        const data = await parseCompendiumResponse<CompendiumListResponse>(
          res,
          "Falha ao carregar feitiços",
        );
        if (!cancelled) {
          setSpells(
            data.items
              .filter((e): e is SpellEntity => e.category === "feitiços")
              .map(spellEntityToLegacySpell),
          );
        }
      } catch (error) {
        console.error("[FeiticosPage]", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [initialized, user?.uid]);

  if (loading) {
    return (
      <div className="container mx-auto p-6 text-sm text-muted-foreground">
        Carregando feitiços...
      </div>
    );
  }

  return (
    <div className="container mx-auto md:px-4 md:py-6">
      <SpellsContent spells={spells} />
    </div>
  );
}
