"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { handleInputChange } from "../../appChanges";
import {
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
} from "../../inventory-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";
import { EncumbranceModal } from "../shared/encumbrance-modal";
import Ac from "./Ac";
import Hp from "./Hp";
import Stat from "./stat";

function StatList() {
  const character = useCharacterStore();
  const inventory = useInventoryStore();
  const [isEncumbranceOpen, setIsEncumbranceOpen] = useState(false);

  type TStatKey = keyof typeof character.stats;

  const breakdown = calculateEncumbranceBreakdown(character, inventory.items);
  const encumbranceTotal = calculateInventoryEncumbranceTotal(
    inventory,
    character.treasure,
  );
  const isOverloaded =
    breakdown.enc3x > 0 && encumbranceTotal > breakdown.enc3x;
  const isHeavy =
    !isOverloaded &&
    breakdown.rating > 0 &&
    encumbranceTotal > breakdown.rating;

  function updateStat(id: string, newValue: string) {
    handleInputChange();
    const statId = id as TStatKey;
    useCharacterStore.getState().updateCharacter({
      stats: {
        ...character.stats,
        [statId]: newValue,
      },
    });
    saveCharacter();
  }

  return (
    <div id="StatList" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Ac />
        <Hp />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Stat
          id="bth"
          name="BBA"
          value={character.stats.bth}
          updateStat={updateStat}
        />
        <Stat
          id="speed"
          name="Velocidade"
          value={character.stats.speed}
          updateStat={updateStat}
        />
        <button
          type="button"
          id="encumbranceTrigger"
          onClick={() => setIsEncumbranceOpen(true)}
          title={`Carga: ${encumbranceTotal} / ${breakdown.rating} EV (clique para detalhes)`}
          className={cn(
            "card flex flex-col justify-center mb-1 relative px-2! pb-3! cursor-pointer transition-colors hover:bg-accent/50",
            isOverloaded &&
              "border-destructive/60 bg-destructive/10 text-destructive",
            isHeavy &&
              "border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          )}
        >
          <span className="flex flex-1 items-center justify-center py-2 font-extrabold tabular-nums text-sm">
            {encumbranceTotal}/{breakdown.rating}
          </span>
          <span className="badge px-2 text-xs">Carga</span>
        </button>
      </div>

      <EncumbranceModal
        open={isEncumbranceOpen}
        onOpenChange={setIsEncumbranceOpen}
      />
    </div>
  );
}

export default StatList;
