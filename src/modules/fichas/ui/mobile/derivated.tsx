"use client";

import classNames from "classnames";
import { useState } from "react";
import { handleInputChange } from "@/modules/fichas/appChanges";
import {
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
} from "@/modules/fichas/inventory-utils";
import {
  saveCharacter,
  useCharacterStore,
} from "@/modules/fichas/stores/character";
import { useInventoryStore } from "@/modules/fichas/stores/inventory";
import { EncumbranceModal } from "../shared/encumbrance-modal";

type DerivatedCardProps = {
  isHighlighted?: boolean;
  label: string;
  inputId: string;
  value: string | number;
  type?: "number" | "text";
  onChange: (value: string) => void;
};

function DerivatedCard({
  isHighlighted,
  label,
  inputId,
  value,
  type = "number",
  onChange,
}: DerivatedCardProps) {
  return (
    <div
      className={classNames(
        "flex gap-1 rounded-md px-2 py-1 justify-center items-center flex-1 border border-card-foreground",
        {
          "bg-card-foreground text-card": isHighlighted,
          "bg-card text-card-foreground": !isHighlighted,
        },
      )}
    >
      <label className="text-xs shrink-0" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className="text-xl text-center w-full bg-transparent outline-none min-w-0"
        value={value}
        type={type}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}

function Derivated() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const inventory = useInventoryStore();
  const [isEncumbranceOpen, setIsEncumbranceOpen] = useState(false);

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

  function updateStat(id: "speed" | "bth", newValue: string) {
    handleInputChange();

    const parsedValue = id === "speed" ? newValue : Number(newValue);
    const safeValue =
      id === "speed"
        ? parsedValue
        : Number.isNaN(parsedValue)
          ? 0
          : parsedValue;

    updateCharacter({
      stats: {
        ...character.stats,
        [id]: safeValue,
      },
    });

    saveCharacter();
  }

  function updateAcMain(newValue: string) {
    handleInputChange();

    const parsedValue = Number(newValue);
    const safeValue = Number.isNaN(parsedValue) ? 0 : parsedValue;

    updateCharacter({
      ac: {
        ...character.ac,
        main: safeValue,
      },
    });

    saveCharacter();
  }

  return (
    <>
      <div className="flex gap-2 justify-between">
        <DerivatedCard
          label="CA"
          inputId="mobile-ac-main"
          value={character.ac.main}
          isHighlighted={true}
          onChange={updateAcMain}
        />
        <DerivatedCard
          label="BBA"
          inputId="mobile-bth"
          value={character.stats.bth}
          onChange={(value) => updateStat("bth", value)}
        />
        <DerivatedCard
          label="Vel."
          inputId="mobile-speed"
          value={character.stats.speed}
          type="text"
          onChange={(value) => updateStat("speed", value)}
        />
        <button
          type="button"
          onClick={() => setIsEncumbranceOpen(true)}
          title={`Carga: ${encumbranceTotal} / ${breakdown.rating} EV`}
          className={classNames(
            "flex flex-col rounded-md px-2 py-0.5 justify-center items-center flex-1 border transition-colors cursor-pointer min-w-0",
            isOverloaded
              ? "border-destructive bg-destructive/15 text-destructive"
              : isHeavy
                ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "border-card-foreground bg-card text-card-foreground hover:bg-accent/60",
          )}
        >
          <span className="text-[10px] leading-tight opacity-80">Carga</span>
          <span className="text-sm font-bold leading-tight tabular-nums truncate">
            {encumbranceTotal}/{breakdown.rating}
          </span>
        </button>
      </div>

      <EncumbranceModal
        open={isEncumbranceOpen}
        onOpenChange={setIsEncumbranceOpen}
      />
    </>
  );
}

export default Derivated;
