"use client";

import { AlertTriangle, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  type DynamicAcResult,
  formatSignedBonus,
} from "../../combat-stats-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";

interface AcModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ac: DynamicAcResult;
}

export function AcModal({ open, onOpenChange, ac }: AcModalProps) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);

  function updateAcField(
    updates: Partial<{
      base: number;
      bonus: number;
      head: number;
      useDexMod: boolean;
    }>,
  ) {
    handleInputChange();
    const currentAc = useCharacterStore.getState().ac;
    updateCharacter({
      ac: {
        ...currentAc,
        ...updates,
      },
    });
    saveCharacter();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Classe de Armadura (CA)
            </span>
            <Badge
              variant="secondary"
              className="text-base font-extrabold tabular-nums px-2.5"
            >
              CA {ac.total}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Calculada automaticamente com base, Destreza e armaduras/escudos
            equipados.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumo visual */}
          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                CA Total
              </p>
              <p className="text-3xl font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                {ac.total}
              </p>
            </div>
            {ac.head > 0 && (
              <div className="text-right">
                <p className="text-xs text-muted-foreground">CA Cabeça</p>
                <p className="text-lg font-bold tabular-nums">{ac.head}</p>
              </div>
            )}
          </div>

          {ac.dexDeniedByOverload && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Muito Sobrecarregado:</strong> bônus positivo de
                Destreza ({formatSignedBonus(ac.rawDexMod)}) está anulado na CA.
              </span>
            </div>
          )}

          {/* Composição da CA */}
          <div className="rounded-lg border bg-muted/30 p-3 space-y-3 text-xs">
            <p className="font-semibold text-foreground">Composição da CA</p>

            {/* Base */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ac-base-input" className="text-xs font-medium">
                  CA Base
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Padrão de Castles & Crusades: 10
                </p>
              </div>
              <Input
                id="ac-base-input"
                type="number"
                value={character.ac.base ?? 10}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  updateAcField({ base: Number.isNaN(parsed) ? 10 : parsed });
                }}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>

            {/* Modificador de DES */}
            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ac-use-dex"
                  checked={ac.useDexMod}
                  onCheckedChange={(checked) =>
                    updateAcField({ useDexMod: checked === true })
                  }
                />
                <Label
                  htmlFor="ac-use-dex"
                  className="text-xs font-medium cursor-pointer"
                >
                  Somar mod. de Destreza
                </Label>
              </div>
              <span className="font-semibold tabular-nums">
                {formatSignedBonus(ac.appliedDexMod)}
              </span>
            </div>

            {/* Armaduras / Equipamentos equipados */}
            <div className="border-t pt-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground font-medium">
                  Equipamentos equipados com CA
                </span>
                <span className="font-semibold tabular-nums text-primary">
                  {formatSignedBonus(ac.equippedArmorBonus)}
                </span>
              </div>

              {ac.equippedArmorItems.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Nenhuma armadura ou escudo equipado. Equipe um item com CA na
                  aba <strong>Inventário</strong>.
                </p>
              ) : (
                <ul className="space-y-1 pl-2 text-[11px] text-muted-foreground">
                  {ac.equippedArmorItems.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between"
                    >
                      <span className="truncate">{entry.name}</span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatSignedBonus(entry.ac)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Bônus extra */}
            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ac-bonus-input" className="text-xs font-medium">
                  Bônus / ajuste manual
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Magias, habilidades de classe ou cobertura
                </p>
              </div>
              <Input
                id="ac-bonus-input"
                type="number"
                value={character.ac.bonus ?? 0}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  updateAcField({ bonus: Number.isNaN(parsed) ? 0 : parsed });
                }}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>

            {/* CA Cabeça */}
            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ac-head-input" className="text-xs font-medium">
                  CA Cabeça (opcional)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Exibida no card quando maior que 0
                </p>
              </div>
              <Input
                id="ac-head-input"
                type="number"
                min={0}
                value={character.ac.head ?? 0}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  updateAcField({
                    head: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
                  });
                }}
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
