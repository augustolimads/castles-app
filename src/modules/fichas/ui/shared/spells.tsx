"use client";

import { useMemo } from "react";
import { useCompendiumSpells } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { useSpellsStore } from "../../stores/spell";
import SpellBlock from "./spell-block";

function Spells() {
  const spells = useSpellsStore();
  const { spells: catalogSpells } = useCompendiumSpells();
  const spellsLevel = useMemo(() => Object.keys(spells.level), [spells.level]);

  return (
    <div className="flex flex-col gap-3 md:overflow-y-auto md:max-h-170 pb-6 px-1 min-w-0 w-full">
      {spellsLevel.map((spellLevel) => (
        <SpellBlock
          key={spellLevel}
          spellLevel={spellLevel}
          catalogSpells={catalogSpells}
        />
      ))}
    </div>
  );
}

export default Spells;
