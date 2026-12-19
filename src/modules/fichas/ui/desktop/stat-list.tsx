"use client";

import { Dices } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatSignedBonus } from "../../combat-stats-utils";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";
import { useDerivedCombatStats } from "../../use-derived-combat-stats";
import { AcModal } from "../shared/ac-modal";
import { BaModal } from "../shared/ba-modal";
import { EncumbranceModal } from "../shared/encumbrance-modal";
import { SpeedModal } from "../shared/speed-modal";
import Ac from "./Ac";
import Hp from "./Hp";

function StatList() {
  const { ac, ba, speed, encumbrance } = useDerivedCombatStats();
  const [isAcOpen, setIsAcOpen] = useState(false);
  const [isBaOpen, setIsBaOpen] = useState(false);
  const [isSpeedOpen, setIsSpeedOpen] = useState(false);
  const [isEncumbranceOpen, setIsEncumbranceOpen] = useState(false);

  const isOverloaded = encumbrance.level === "overloaded";
  const isHeavy = encumbrance.level === "heavy";

  return (
    <div id="StatList" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Ac ac={ac} onOpenModal={() => setIsAcOpen(true)} />
        <Hp />
      </div>

      <div className="grid grid-cols-3 gap-3">
        {/* Card BA (abre modal + atalho rápido de rolagem 1d20+BA) */}
        <div
          id="bth"
          className="card flex flex-col justify-center mb-1 relative px-2! pb-3! hover:bg-accent/50 transition-colors"
        >
          <button
            type="button"
            onClick={() => setIsBaOpen(true)}
            title={`BA ${formatSignedBonus(ba.total)} — clique para configurar`}
            className="flex flex-1 flex-col items-center justify-center py-2 cursor-pointer w-full"
          >
            <span className="font-extrabold tabular-nums text-lg leading-tight">
              {formatSignedBonus(ba.total)}
            </span>
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setRollDice(buildD20Formula(ba.total), "Ataque (BA)");
            }}
            title={`Rolar ataque (${buildD20Formula(ba.total)})`}
            aria-label={`Rolar ataque (${buildD20Formula(ba.total)})`}
            className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
          >
            <Dices className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setIsBaOpen(true)}
            className="badge px-2 text-xs cursor-pointer"
          >
            BA
          </button>
        </div>

        {/* Card Velocidade (ft + m, afetado por carga) */}
        <button
          type="button"
          id="speed"
          onClick={() => setIsSpeedOpen(true)}
          title={`Velocidade: ${speed.combined} — clique para configurar`}
          className={cn(
            "card flex flex-col justify-center mb-1 relative px-1.5! pb-3! cursor-pointer transition-colors hover:bg-accent/50",
            isOverloaded &&
              "border-destructive/60 bg-destructive/10 text-destructive",
            isHeavy &&
              "border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          )}
        >
          <div className="flex flex-1 flex-col items-center justify-center py-1.5 leading-tight">
            <span className="font-extrabold tabular-nums text-sm">
              {speed.ftText}
            </span>
            <span className="text-[11px] font-medium opacity-75 tabular-nums">
              {speed.mText}
            </span>
          </div>
          <span className="badge px-2 text-xs">Vel.</span>
        </button>

        {/* Card Carga */}
        <button
          type="button"
          id="encumbranceTrigger"
          onClick={() => setIsEncumbranceOpen(true)}
          title={`Carga: ${encumbrance.total} / ${encumbrance.breakdown.rating} EV (clique para detalhes)`}
          className={cn(
            "card flex flex-col justify-center mb-1 relative px-1.5! pb-3! cursor-pointer transition-colors hover:bg-accent/50",
            isOverloaded &&
              "border-destructive/60 bg-destructive/10 text-destructive",
            isHeavy &&
              "border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          )}
        >
          <span className="flex flex-1 items-center justify-center py-2 font-extrabold tabular-nums text-sm">
            {encumbrance.total}/{encumbrance.breakdown.rating}
          </span>
          <span className="badge px-2 text-xs">Carga</span>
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
    </div>
  );
}

export default StatList;
