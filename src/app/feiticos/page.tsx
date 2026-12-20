"use client";

import { useEffect, useMemo } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import {
  type LegacySpell,
  spellEntityToLegacySpells,
} from "@/modules/compendium-v2/data/adapters";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import { deduplicateSpellEntities } from "@/modules/compendium-v2/domain/spell-dedup";
import type { SpellEntity } from "@/modules/compendium-v2/domain/types";
import { SpellsContent } from "@/modules/feiticos/ui/spells-content";

export default function FeiticosPage() {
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

  const spells = useMemo<LegacySpell[]>(
    () =>
      deduplicateSpellEntities(
        entities.filter((e): e is SpellEntity => e.category === "feitiços"),
      )
        .flatMap(spellEntityToLegacySpells)
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [entities],
  );

  const loading =
    entities.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));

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
