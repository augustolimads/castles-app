"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { handleInputChange } from "../../appChanges";
import { saveCharacter } from "../../stores/character";
import { useSpellsStore } from "../../stores/spell";
import TextInput from "../desktop/text-input";

interface IAction {
  title: string;
  action: () => void;
}

interface SpellTitleProps {
  name: string;
  spellCount?: number;
  primary?: IAction;
  secondary?: IAction;
  search?: IAction;
  lv: number;
}

function SpellTitle({
  name,
  spellCount = 0,
  primary,
  secondary,
  search,
  lv,
}: SpellTitleProps) {
  const spells = useSpellsStore();
  const updateSpells = useSpellsStore((state) => state.updateSpells);

  const id = `${lv}slots`;
  const slots = spells.level[`lv${lv}` as keyof typeof spells.level];

  function handleUpdateSlots(_id: string, newValue: string | number) {
    handleInputChange();
    updateSpells({
      ...spells,
      level: {
        ...spells.level,
        [`lv${lv}`]: Number(newValue) || 0,
      },
    });
    saveCharacter();
  }

  return (
    <AccordionPrimitive.Header className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-amber-50/15 border border-border/40">
      <AccordionPrimitive.Trigger className="flex flex-1 min-w-0 items-center gap-1.5 py-0.5 text-left cursor-pointer group">
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
        <span className="font-bold text-base sm:text-lg truncate">{name}</span>
        {spellCount > 0 && (
          <Badge
            variant="secondary"
            className="h-5 px-1.5 text-[11px] tabular-nums shrink-0"
          >
            {spellCount}
          </Badge>
        )}
      </AccordionPrimitive.Trigger>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>espaços</span>
          <div className="w-12">
            <TextInput
              id={id}
              name=""
              value={slots}
              updateInput={handleUpdateSlots}
              isNumber
            />
          </div>
        </div>

        {search?.action && (
          <button
            type="button"
            className="btn-xs cursor-pointer flex items-center justify-center p-1"
            onClick={() => search.action?.()}
            title={search.title}
            aria-label={search.title}
          >
            <Search size={14} />
          </button>
        )}

        {secondary?.action && (
          <button
            type="button"
            className="btn-xs cursor-pointer flex justify-center"
            onClick={() => secondary.action?.()}
            title={secondary.title}
          >
            {secondary.title}
          </button>
        )}

        {primary?.action && (
          <button
            type="button"
            className="cursor-pointer flex items-center justify-center"
            onClick={() => primary.action?.()}
            title={primary.title}
            aria-label={primary.title}
          >
            <Plus size={18} />
          </button>
        )}
      </div>
    </AccordionPrimitive.Header>
  );
}

export default SpellTitle;
