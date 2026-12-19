"use client";

import { Star } from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { handleInputChange } from "../../appChanges";
import { setAttributeMod, type TAttr } from "../../attributeLogic";
import { saveCharacter } from "../../stores/character";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";

interface AttributeProps {
  id: TAttr;
  name: string;
  desc: string;
  updateAttr: (id: TAttr, newValue: string) => void;
  togglePrimary: (id: string) => void;
  enableSecondaryAttributes?: boolean;
  score: {
    value: number;
    type: number;
  };
}

function Attribute({
  id,
  name,
  score,
  desc,
  updateAttr,
  togglePrimary,
  enableSecondaryAttributes = false,
}: AttributeProps) {
  const attrMod = useMemo(() => setAttributeMod(score.value), [score.value]);

  function handleClick() {
    const formula = buildD20Formula(attrMod);
    setRollDice(formula, name);
  }

  const isPrimary = score.type === 1;
  const isSecondary = enableSecondaryAttributes && score.type === 2;
  const toggleTitle = enableSecondaryAttributes
    ? "Alternar Tipo de Atributo (Primário / Secundário / Normal)"
    : "Alternar Atributo Primário";

  return (
    <div>
      <div
        className={cn(
          "card-xs flex flex-col relative transition-colors",
          isPrimary &&
            "border-primary! bg-primary/10 shadow-[0_0_8px_rgba(245,158,11,0.18)]",
          isSecondary && "border-amber-500/45!",
        )}
      >
        <label
          htmlFor={`${id}Score`}
          className={cn(
            "text-xs text-center inline-flex items-center justify-center gap-0.5",
            isPrimary && "font-bold text-amber-700 dark:text-amber-300",
            isSecondary && "font-semibold text-foreground/90",
            !isPrimary && !isSecondary && "text-muted-foreground",
          )}
        >
          <span>{name}</span>
          {isPrimary && (
            <Star
              className="h-2.5 w-2.5 fill-current shrink-0"
              aria-hidden="true"
            />
          )}
          {isSecondary && (
            <Star
              className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
          )}
        </label>
        <input
          id={`${id}Score`}
          className="text-4xl pb-3.5 text-center my-1 input"
          placeholder="10"
          value={score.value}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => {
            handleInputChange();
            const target = e.currentTarget;
            updateAttr(id, target.value);
            saveCharacter();
          }}
          type="number"
          min="1"
          max="99"
        />
        <button
          type="button"
          title={desc}
          className={cn(
            "cursor-pointer badge w-10",
            isPrimary &&
              "border-primary! bg-primary text-primary-foreground font-bold",
            isSecondary &&
              "border-amber-500/45! bg-secondary text-secondary-foreground font-semibold",
          )}
          onClick={handleClick}
        >
          {attrMod}
        </button>
        <button
          type="button"
          title={toggleTitle}
          aria-label={toggleTitle}
          className={cn(
            "absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer bg-background border border-border text-xs font-semibold transition-colors",
            isPrimary && "bg-primary border-primary text-primary-foreground",
            isSecondary &&
              "bg-secondary border-amber-500/50 text-amber-600 dark:text-amber-400",
          )}
          onClick={() => {
            handleInputChange();
            togglePrimary(id);
            saveCharacter();
          }}
        >
          {isPrimary && (
            <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
          )}
          {isSecondary && <Star className="h-2.5 w-2.5" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export default Attribute;
