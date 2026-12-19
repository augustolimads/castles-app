"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Accordion } from "@/components/ui/accordion";
import { useCompendiumSpells } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { useCharacterStore } from "../../stores/character";
import { useSpellsStore } from "../../stores/spell";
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

function computeDefaultOpenLevels(known: Array<{ level: number }>): string[] {
  const withSpells = ORDERED_SPELL_LEVELS.filter((key) => {
    const lv = Number.parseInt(key.slice(2), 10);
    return known.some((s) => s.level === lv);
  });
  return withSpells.length > 0 ? [...withSpells] : ["lv0", "lv1"];
}

function computeDefaultOpenLevels(
  known: Array<{ level: number }>,
): string[] {
  const withSpells = ORDERED_SPELL_LEVELS.filter((key) => {
    const lv = Number.parseInt(key.slice(2), 10);
    return known.some((s) => s.level === lv);
  });
  return withSpells.length > 0 ? [...withSpells] : ["lv0", "lv1"];
}

function Spells() {
  const characterId = useCharacterStore((state) => state.id);
  const knownSpells = useSpellsStore((state) => state.known);
  const { spells: catalogSpells } = useCompendiumSpells();

  const [openLevels, setOpenLevels] = useState<string[]>(() =>
    computeDefaultOpenLevels(knownSpells),
  );
  const initializedForCharRef = useRef<string | null>(null);

  useEffect(() => {
    if (characterId && initializedForCharRef.current !== characterId) {
      initializedForCharRef.current = characterId;
      setOpenLevels(computeDefaultOpenLevels(knownSpells));
    }
  }, [characterId, knownSpells]);

  const ensureLevelOpen = useCallback((spellLevel: string) => {
    setOpenLevels((prev) =>
      prev.includes(spellLevel) ? prev : [...prev, spellLevel],
    );
  }, []);

  return (
    <Accordion
      type="multiple"
      value={openLevels}
      onValueChange={setOpenLevels}
      className="flex flex-col gap-2 pb-6 px-1 min-w-0 w-full"
    >
      {ORDERED_SPELL_LEVELS.map((spellLevel) => (
        <SpellBlock
          key={spellLevel}
          spellLevel={spellLevel}
          catalogSpells={catalogSpells}
          onEnsureOpen={() => ensureLevelOpen(spellLevel)}
        />
      ))}
    </Accordion>
  );
}

export default Spells;
