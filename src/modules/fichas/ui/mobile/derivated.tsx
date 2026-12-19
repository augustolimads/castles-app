"use client";

import classNames from "classnames";
import { useState } from "react";
import { formatSignedBonus } from "@/modules/fichas/combat-stats-utils";
import { useDerivedCombatStats } from "@/modules/fichas/use-derived-combat-stats";
import { AcModal } from "../shared/ac-modal";
import { BaModal } from "../shared/ba-modal";
import { EncumbranceModal } from "../shared/encumbrance-modal";
import { SpeedModal } from "../shared/speed-modal";

function Derivated() {
  const { ac, ba, speed, encumbrance } = useDerivedCombatStats();
  const [isAcOpen, setIsAcOpen] = useState(false);
  const [isBaOpen, setIsBaOpen] = useState(false);
  const [isSpeedOpen, setIsSpeedOpen] = useState(false);
  const [isEncumbranceOpen, setIsEncumbranceOpen] = useState(false);

  const isOverloaded = encumbrance.level === "overloaded";
  const isHeavy = encumbrance.level === "heavy";

  return (
    <>
      <div className="flex gap-2 justify-between">
        {/* CA */}
        <button
          type="button"
          onClick={() => setIsAcOpen(true)}
          title={`CA ${ac.total}${ac.head > 0 ? ` (Cabeça ${ac.head})` : ""}`}
          className={classNames(
            "flex flex-col rounded-md px-2 py-0.5 justify-center items-center flex-1 border transition-colors cursor-pointer min-w-0",
            ac.dexDeniedByOverload
              ? "border-destructive bg-destructive text-white"
              : "border-card-foreground bg-card-foreground text-card hover:opacity-90",
          )}
        >
          <span className="text-[10px] leading-tight opacity-85">
            {ac.head > 0 ? `CA · Cab ${ac.head}` : "CA"}
          </span>
          <span className="text-base font-extrabold leading-tight tabular-nums">
            {ac.total}
          </span>
        </button>

        {/* BA */}
        <button
          type="button"
          onClick={() => setIsBaOpen(true)}
          title={`BA ${formatSignedBonus(ba.total)} — toque para configurar ou rolar`}
          className="flex flex-col rounded-md px-2 py-0.5 justify-center items-center flex-1 border border-card-foreground bg-card text-card-foreground hover:bg-accent/60 transition-colors cursor-pointer min-w-0"
        >
          <span className="text-[10px] leading-tight opacity-80">BA</span>
          <span className="text-base font-extrabold leading-tight tabular-nums">
            {formatSignedBonus(ba.total)}
          </span>
        </button>

        {/* Vel. */}
        <button
          type="button"
          onClick={() => setIsSpeedOpen(true)}
          title={`Velocidade: ${speed.combined}`}
          className={classNames(
            "flex flex-col rounded-md px-1.5 py-0.5 justify-center items-center flex-1 border transition-colors cursor-pointer min-w-0",
            isOverloaded
              ? "border-destructive bg-destructive/15 text-destructive"
              : isHeavy
                ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "border-card-foreground bg-card text-card-foreground hover:bg-accent/60",
          )}
        >
          <span className="text-[10px] leading-tight opacity-80">Vel.</span>
          <span className="text-xs font-extrabold leading-tight tabular-nums whitespace-nowrap">
            {speed.ftText}{" "}
            <span className="font-normal opacity-80">{speed.mText}</span>
          </span>
        </button>

        {/* Carga */}
        <button
          type="button"
          onClick={() => setIsEncumbranceOpen(true)}
          title={`Carga: ${encumbrance.total} / ${encumbrance.breakdown.rating} EV`}
          className={classNames(
            "flex flex-col rounded-md px-1.5 py-0.5 justify-center items-center flex-1 border transition-colors cursor-pointer min-w-0",
            isOverloaded
              ? "border-destructive bg-destructive/15 text-destructive"
              : isHeavy
                ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "border-card-foreground bg-card text-card-foreground hover:bg-accent/60",
          )}
        >
          <span className="text-[10px] leading-tight opacity-80">Carga</span>
          <span className="text-xs font-extrabold leading-tight tabular-nums truncate">
            {encumbrance.total}/{encumbrance.breakdown.rating}
          </span>
        </button>
      </div>

      <AcModal open={isAcOpen} onOpenChange={setIsAcOpen} ac={ac} />
      <BaModal open={isBaOpen} onOpenChange={setIsBaOpen} ba={ba} />
      <SpeedModal
        open={isSpeedOpen}
        onOpenChange={setIsSpeedOpen}
        speed={speed}
      />
      <EncumbranceModal
        open={isEncumbranceOpen}
        onOpenChange={setIsEncumbranceOpen}
      />
    </>
  );
}

export default Derivated;
