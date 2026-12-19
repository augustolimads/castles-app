"use client";

import { useCompendiumSpells } from "@/modules/compendium-v2/data/use-compendium-catalog";
import SpellBlock from "./spell-block";

const ORDERED_SPELL_LEVELS = [
  "lv0",
  "lv1",
  "lv2",
  "lv3",
  "lv4",
  "lv5",
  "lv6",
  "lv7",
  "lv8",
  "lv9",
] as const;

function Spells() {
  const { spells: catalogSpells } = useCompendiumSpells();

  return (
    <div className="flex flex-col gap-3 md:overflow-y-auto md:max-h-170 pb-6 px-1 min-w-0 w-full">
      {ORDERED_SPELL_LEVELS.map((spellLevel) => (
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
