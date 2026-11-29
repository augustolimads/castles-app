"use client";

import { CompendiumContent } from "@/modules/compendium/ui/compendium-content";
import { useMonsters } from "@/modules/compendium/use-monsters";

function Monstros() {
  const { monsters, loading } = useMonsters();

  if (loading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Carregando monstros...
      </div>
    );
  }

  return (
    <div>
      <CompendiumContent monsters={monsters} />
    </div>
  );
}

export default Monstros;
