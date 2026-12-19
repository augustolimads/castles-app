"use client";

import { AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  type DynamicAcResult,
  formatSignedBonus,
} from "../../combat-stats-utils";

interface AcProps {
  ac: DynamicAcResult;
  onOpenModal: () => void;
}

function Ac({ ac, onOpenModal }: AcProps) {
  return (
    <button
      type="button"
      id="AC"
      onClick={onOpenModal}
      title="Clique para configurar CA, armaduras e bônus"
      className={cn(
        "flex flex-col justify-between relative card rounded-t-none! py-2.5! px-2! cursor-pointer transition-colors hover:bg-accent/50 text-center",
        ac.dexDeniedByOverload && "border-destructive/60 bg-destructive/5",
      )}
    >
      <div className="flex items-center justify-between gap-1 w-full min-h-4">
        {ac.head > 0 ? (
          <span
            title="CA Cabeça"
            className="inline-flex items-center rounded-full border border-border bg-muted/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none"
          >
            Cab. {ac.head}
          </span>
        ) : (
          <Shield className="h-3.5 w-3.5 text-primary/70" aria-hidden="true" />
        )}
        {ac.dexDeniedByOverload && (
          <span
            title="Muito sobrecarregado: bônus de DES anulado na CA"
            className="text-destructive"
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>

      <div id="ACMain" className="flex flex-col flex-1 justify-center py-1">
        <span className="text-4xl font-extrabold tabular-nums leading-none">
          {ac.total}
        </span>
        {ac.equippedArmorBonus !== 0 && (
          <span className="text-[10px] text-muted-foreground mt-1 tabular-nums">
            Arm. {formatSignedBonus(ac.equippedArmorBonus)}
          </span>
        )}
      </div>

      <span className="text-xs font-semibold text-muted-foreground">CA</span>
    </button>
  );
}

export default Ac;
