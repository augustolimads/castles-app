"use client";

import { Coins } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { handleInputChange } from "../../appChanges";
import { updateEncumbraceRating } from "../../attributeLogic";
import {
  calculateTreasureTotalInGold,
  formatGoldSummary,
} from "../../inventory-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";

interface TreasureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const COIN_FIELDS = [
  {
    key: "platinum",
    label: "Platina (PL)",
    rateHint: "1 PL = 10 PO",
    dotClass: "bg-slate-300 border-slate-400",
  },
  {
    key: "gold",
    label: "Ouro (PO)",
    rateHint: "Moeda base",
    dotClass: "bg-amber-400 border-amber-500",
  },
  {
    key: "silver",
    label: "Prata (PP)",
    rateHint: "10 PP = 1 PO",
    dotClass: "bg-zinc-400 border-zinc-500",
  },
  {
    key: "copper",
    label: "Cobre (PC)",
    rateHint: "100 PC = 1 PO",
    dotClass: "bg-orange-500 border-orange-600",
  },
] as const;

export function TreasureModal({ open, onOpenChange }: TreasureModalProps) {
  const treasure = useCharacterStore((state) => state.treasure);
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);

  const totalGold = calculateTreasureTotalInGold(treasure);
  const totalCoinsEv =
    Math.floor((treasure.platinum || 0) / 160) +
    Math.floor((treasure.gold || 0) / 160) +
    Math.floor((treasure.silver || 0) / 160) +
    Math.floor((treasure.copper || 0) / 160);

  function handleCoinChange(
    coinKey: "platinum" | "gold" | "silver" | "copper",
    rawValue: string,
  ) {
    handleInputChange();
    const parsed = Number(rawValue);
    const safeValue = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    const currentTreasure = useCharacterStore.getState().treasure;

    updateCharacter({
      treasure: {
        ...currentTreasure,
        [coinKey]: safeValue,
      },
    });
    updateEncumbraceRating();
    saveCharacter();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-amber-500" />
            Tesouro & Moedas
          </DialogTitle>
          <DialogDescription>
            Edite as moedas do personagem. O resumo no inventário converte tudo
            para peças de ouro (PO).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total convertido
              </p>
              <p className="text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                {formatGoldSummary(totalGold)} PO
              </p>
            </div>
            <Badge variant="outline" className="tabular-nums text-xs">
              {totalCoinsEv} EV em moedas
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {COIN_FIELDS.map(({ key, label, rateHint, dotClass }) => (
              <div
                key={key}
                className="space-y-1.5 rounded-lg border bg-card/60 p-3"
              >
                <Label
                  htmlFor={`treasure-modal-${key}`}
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full border ${dotClass}`}
                    aria-hidden="true"
                  />
                  {label}
                </Label>
                <Input
                  id={`treasure-modal-${key}`}
                  type="number"
                  min={0}
                  step="any"
                  value={treasure[key]}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) =>
                    handleCoinChange(key, event.target.value)
                  }
                  className="text-base font-bold tabular-nums"
                />
                <p className="text-[11px] text-muted-foreground">{rateHint}</p>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-muted-foreground text-center">
            Regra de carga: cada 160 moedas do mesmo tipo contam como 1 EV.
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Concluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
