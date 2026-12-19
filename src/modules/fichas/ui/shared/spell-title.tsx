"use client";

import { Plus, Search } from "lucide-react";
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
  primary?: IAction;
  secondary?: IAction;
  search?: IAction;
  lv: number;
}

function SpellTitle({ name, primary, secondary, search, lv }: SpellTitleProps) {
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
    <div className="flex items-center justify-between gap-2 pl-3 pr-2 py-1 rounded-md bg-amber-50/15 border border-border/40">
      <h2 className="font-bold text-lg text-left shrink-0">{name}</h2>
      <div className="flex items-center gap-2 min-w-0">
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
    </div>
  );
}

export default SpellTitle;
