"use client";

import { Dices, Swords } from "lucide-react";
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
import {
  type DynamicBaResult,
  formatSignedBonus,
} from "../../combat-stats-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";

interface BaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ba: DynamicBaResult;
}

export function BaModal({ open, onOpenChange, ba }: BaModalProps) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);

  function handleLevelChange(rawValue: string) {
    handleInputChange();
    const parsed = Number.parseInt(rawValue, 10);
    const safeLevel = Number.isNaN(parsed) ? 1 : Math.max(1, parsed);
    const currentInfo = useCharacterStore.getState().info;
    updateCharacter({
      info: {
        ...currentInfo,
        level: safeLevel,
      },
    });
    saveCharacter();
  }

  function handleBonusChange(rawValue: string) {
    handleInputChange();
    const parsed = Number(rawValue);
    const safeBonus = Number.isNaN(parsed) ? 0 : parsed;
    const currentStats = useCharacterStore.getState().stats;
    updateCharacter({
      stats: {
        ...currentStats,
        bthBonus: safeBonus,
      },
    });
    saveCharacter();
  }

  function handleOverrideChange(rawValue: string) {
    handleInputChange();
    const trimmed = rawValue.trim();
    const currentStats = useCharacterStore.getState().stats;
    if (!trimmed) {
      updateCharacter({
        stats: {
          ...currentStats,
          bthOverride: null,
        },
      });
      saveCharacter();
      return;
    }

    const parsed = Number(trimmed);
    updateCharacter({
      stats: {
        ...currentStats,
        bthOverride: Number.isNaN(parsed) ? null : parsed,
      },
    });
    saveCharacter();
  }

  function handleRollAttack() {
    setRollDice(buildD20Formula(ba.total), "Ataque (BA)");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="flex items-center gap-2">
              <Swords className="h-5 w-5 text-primary" />
              Bônus de Ataque (BA)
            </span>
            <Badge
              variant="secondary"
              className="text-base font-extrabold tabular-nums px-2.5"
            >
              {formatSignedBonus(ba.total)}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Atualizado automaticamente pelo nível e classe do personagem.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumo + botão de rolagem */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                BA Atual
              </p>
              <p className="text-3xl font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                {formatSignedBonus(ba.total)}
              </p>
            </div>
            <Button
              type="button"
              onClick={handleRollAttack}
              className="gap-1.5 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Rolar {buildD20Formula(ba.total)}
            </Button>
          </div>

          {/* Composição do BA */}
          <div className="rounded-lg border bg-muted/30 p-3 space-y-3 text-xs">
            <p className="font-semibold text-foreground">Composição do BA</p>

            {/* Nível */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ba-level-input" className="text-xs font-medium">
                  Nível do personagem
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {ba.source === "class"
                    ? `Tabela da classe ${ba.className}: ${formatSignedBonus(ba.baseFromClassOrLevel)}`
                    : `Base pelo nível (sem classe no Compendium): ${formatSignedBonus(ba.baseFromClassOrLevel)}`}
                </p>
              </div>
              <Input
                id="ba-level-input"
                type="number"
                min={1}
                value={character.info.level ?? 1}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => handleLevelChange(e.target.value)}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>

            {/* Bônus extra */}
            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ba-bonus-input" className="text-xs font-medium">
                  Bônus extra
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Somado ao BA base (ex.: bênçãos ou talentos)
                </p>
              </div>
              <Input
                id="ba-bonus-input"
                type="number"
                disabled={ba.override !== null}
                value={character.stats.bthBonus ?? 0}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => handleBonusChange(e.target.value)}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>

            {/* Valor fixo / Override */}
            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div>
                <Label
                  htmlFor="ba-override-input"
                  className="text-xs font-medium"
                >
                  Valor fixo (opcional)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Deixe vazio para calcular automaticamente
                </p>
              </div>
              <Input
                id="ba-override-input"
                type="number"
                placeholder="Auto"
                value={
                  character.stats.bthOverride !== undefined &&
                  character.stats.bthOverride !== null
                    ? String(character.stats.bthOverride)
                    : ""
                }
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => handleOverrideChange(e.target.value)}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
