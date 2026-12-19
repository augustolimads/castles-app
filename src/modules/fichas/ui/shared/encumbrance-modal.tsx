"use client";

import { Backpack, Scale } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { handleInputChange } from "../../appChanges";
import { updateEncumbraceRating } from "../../attributeLogic";
import {
  calculateEncumbranceBreakdown,
  calculateInventoryEncumbranceTotal,
} from "../../inventory-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";

interface EncumbranceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EncumbranceModal({
  open,
  onOpenChange,
}: EncumbranceModalProps) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const inventory = useInventoryStore();

  const breakdown = calculateEncumbranceBreakdown(character, inventory.items);
  const total = calculateInventoryEncumbranceTotal(
    inventory,
    character.treasure,
  );

  const isOverloaded = breakdown.enc3x > 0 && total > breakdown.enc3x;
  const isHeavy =
    !isOverloaded && breakdown.rating > 0 && total > breakdown.rating;

  const statusLabel = isOverloaded
    ? "Muito Sobrecarregado"
    : isHeavy
      ? "Pesado"
      : "Carga Normal";

  const statusBadgeClass = isOverloaded
    ? "border-destructive/40 bg-destructive/15 text-destructive"
    : isHeavy
      ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";

  const progressRatio =
    breakdown.rating > 0
      ? Math.min(100, Math.round((total / breakdown.rating) * 100))
      : 0;

  function handleManualCapacityChange(rawValue: string) {
    handleInputChange();
    const parsed = Number(rawValue);
    const safeValue = Number.isNaN(parsed) ? 0 : parsed;
    const currentStats = useCharacterStore.getState().stats;

    updateCharacter({
      stats: {
        ...currentStats,
        capacity: safeValue,
      },
    });
    updateEncumbraceRating();
    saveCharacter();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-primary" />
              Carga & Capacidade
            </span>
            <Badge
              variant="outline"
              className={cn("text-xs", statusBadgeClass)}
            >
              {statusLabel}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Limite calculado por Força, atributos primários e itens com
            capacidade equipados.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumo principal */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border bg-card/70 p-2.5 text-center">
              <p className="text-[11px] text-muted-foreground">Atual</p>
              <p
                className={cn(
                  "text-xl font-extrabold tabular-nums",
                  isOverloaded && "text-destructive",
                  isHeavy && "text-amber-600 dark:text-amber-400",
                )}
              >
                {total}
              </p>
              <p className="text-[10px] text-muted-foreground">EV</p>
            </div>
            <div className="rounded-lg border bg-card/70 p-2.5 text-center">
              <p className="text-[11px] text-muted-foreground">Pesado</p>
              <p className="text-xl font-extrabold tabular-nums">
                {breakdown.rating}
              </p>
              <p className="text-[10px] text-muted-foreground">EV limite</p>
            </div>
            <div className="rounded-lg border bg-card/70 p-2.5 text-center">
              <p className="text-[11px] text-muted-foreground">Sobrec.</p>
              <p className="text-xl font-extrabold tabular-nums">
                {breakdown.enc3x}
              </p>
              <p className="text-[10px] text-muted-foreground">EV máx (3×)</p>
            </div>
          </div>

          {/* Barra de uso */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Uso da carga leve</span>
              <span className="tabular-nums font-medium">
                {total} / {breakdown.rating} EV
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  isOverloaded
                    ? "bg-destructive"
                    : isHeavy
                      ? "bg-amber-500"
                      : "bg-primary",
                )}
                style={{ width: `${progressRatio}%` }}
              />
            </div>
          </div>

          {/* Composição do limite */}
          <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-xs">
            <p className="font-semibold text-foreground">
              Composição do limite
            </p>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Atributos (FOR {breakdown.strValue}
                {breakdown.strPrimaryBonus > 0 ? " +3 FOR prim." : ""}
                {breakdown.conPrimaryBonus > 0 ? " +3 CON prim." : ""})
              </span>
              <span className="font-semibold tabular-nums">
                {breakdown.baseFromAttributes} EV
              </span>
            </div>

            <div className="space-y-1 border-t pt-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Backpack className="h-3.5 w-3.5 text-primary" />
                  Itens equipados com capacidade
                </span>
                <span className="font-semibold tabular-nums text-primary">
                  {breakdown.equippedItemsBonus >= 0 ? "+" : ""}
                  {breakdown.equippedItemsBonus} EV
                </span>
              </div>

              {breakdown.equippedCapacityItems.length === 0 ? (
                <p className="text-[11px] text-muted-foreground pl-5">
                  Nenhum item equipado com capacidade extra. Defina{" "}
                  <strong>Capacidade extra (EV)</strong> em um item e equipe-o.
                </p>
              ) : (
                <ul className="space-y-0.5 pl-5 text-[11px] text-muted-foreground">
                  {breakdown.equippedCapacityItems.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between"
                    >
                      <span className="truncate">{entry.name}</span>
                      <span className="tabular-nums font-medium text-foreground">
                        {entry.capacity > 0
                          ? `+${entry.capacity}`
                          : entry.capacity}{" "}
                        EV
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t pt-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Label
                  htmlFor="encumbrance-manual-bonus"
                  className="text-xs font-medium"
                >
                  Bônus manual (opcional)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Ajuste extra da mesa ou fichas antigas
                </p>
              </div>
              <Input
                id="encumbrance-manual-bonus"
                type="number"
                step="any"
                value={character.stats.capacity ?? 0}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) =>
                  handleManualCapacityChange(event.target.value)
                }
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>
          </div>

          {/* Regras resumidas */}
          <div className="rounded-lg border bg-card/50 p-3 text-xs space-y-1 text-muted-foreground">
            <p>
              <span className="font-semibold text-foreground">Moedas:</span> 160
              moedas = 1 EV
            </p>
            <p>
              <span className="font-semibold text-foreground">Pesado:</span>{" "}
              ND+2 DES, movimento -10ft (-3m)
            </p>
            <p>
              <span className="font-semibold text-foreground">
                Muito Sobrecarregado:
              </span>{" "}
              ND DES falha, CA perde DES
            </p>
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
