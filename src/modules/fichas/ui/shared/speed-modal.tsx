"use client";

import { AlertTriangle, Footprints } from "lucide-react";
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
import {
  type DynamicSpeedResult,
  feetToMeters,
  formatMeters,
} from "../../combat-stats-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";

interface SpeedModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  speed: DynamicSpeedResult;
}

const SPEED_PRESETS_FT = [20, 30, 40] as const;

export function SpeedModal({ open, onOpenChange, speed }: SpeedModalProps) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);

  const isOverloaded = speed.encumbranceLevel === "overloaded";
  const isHeavy = speed.encumbranceLevel === "heavy";

  function updateSpeedFields(
    updates: Partial<{ speedBaseFt: number; speedBonusFt: number }>,
  ) {
    handleInputChange();
    const currentStats = useCharacterStore.getState().stats;
    updateCharacter({
      stats: {
        ...currentStats,
        speedBaseFt:
          updates.speedBaseFt !== undefined
            ? updates.speedBaseFt
            : (currentStats.speedBaseFt ?? speed.baseFt),
        speedBonusFt:
          updates.speedBonusFt !== undefined
            ? updates.speedBonusFt
            : (currentStats.speedBonusFt ?? 0),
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
              <Footprints className="h-5 w-5 text-primary" />
              Velocidade de Movimento
            </span>
            <Badge
              variant="outline"
              className={cn(
                "text-xs tabular-nums",
                isOverloaded
                  ? "border-destructive/40 bg-destructive/15 text-destructive"
                  : isHeavy
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
              )}
            >
              {isOverloaded
                ? "Muito Sobrecarregado"
                : isHeavy
                  ? "Pesado (-10ft)"
                  : "Normal"}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Velocidade padrão em pés (ft) com conversão automática para metros
            (5ft = 1,5m) e penalidade por carga.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumo atual */}
          <div
            className={cn(
              "flex items-center justify-between rounded-xl border px-4 py-3",
              isOverloaded
                ? "border-destructive/40 bg-destructive/10"
                : isHeavy
                  ? "border-amber-500/40 bg-amber-500/10"
                  : "border-amber-500/30 bg-amber-500/10",
            )}
          >
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Velocidade Atual
              </p>
              <div className="flex items-baseline gap-2">
                <span
                  className={cn(
                    "text-3xl font-extrabold tabular-nums",
                    isOverloaded
                      ? "text-destructive"
                      : "text-amber-700 dark:text-amber-300",
                  )}
                >
                  {speed.ftText}
                </span>
                <span className="text-base font-semibold text-muted-foreground tabular-nums">
                  ({speed.mText})
                </span>
              </div>
            </div>
            {speed.penaltyFt < 0 && (
              <Badge
                variant="outline"
                className={cn(
                  "tabular-nums text-xs",
                  isOverloaded
                    ? "border-destructive/40 text-destructive"
                    : "border-amber-500/50 text-amber-700 dark:text-amber-300",
                )}
              >
                {speed.penaltyFt}ft (
                {formatMeters(feetToMeters(Math.abs(speed.penaltyFt)))})
              </Badge>
            )}
          </div>

          {(isHeavy || isOverloaded) && (
            <div
              className={cn(
                "flex items-start gap-2 rounded-lg border p-2.5 text-xs",
                isOverloaded
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200",
              )}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {isOverloaded
                  ? "Carga Muito Sobrecarregada: movimento reduzido para 5ft (1,5m)."
                  : "Carga Pesada: velocidade reduzida em -10ft (-3m), mínimo de 5ft."}
              </span>
            </div>
          )}

          {/* Configurações de velocidade */}
          <div className="rounded-lg border bg-muted/30 p-3 space-y-3 text-xs">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label
                    htmlFor="speed-base-input"
                    className="text-xs font-medium"
                  >
                    Velocidade base (ft)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Equivale a {formatMeters(feetToMeters(speed.baseFt))}
                  </p>
                </div>
                <Input
                  id="speed-base-input"
                  type="number"
                  min={0}
                  step={5}
                  value={speed.baseFt}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    updateSpeedFields({
                      speedBaseFt: Number.isNaN(parsed)
                        ? 30
                        : Math.max(0, parsed),
                    });
                  }}
                  className="w-20 h-8 text-center font-semibold tabular-nums"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {SPEED_PRESETS_FT.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={speed.baseFt === preset ? "default" : "outline"}
                    onClick={() => updateSpeedFields({ speedBaseFt: preset })}
                    className="h-7 px-2.5 text-[11px] cursor-pointer tabular-nums"
                  >
                    {preset}ft ({formatMeters(feetToMeters(preset))})
                  </Button>
                ))}
              </div>
            </div>

            <div className="border-t pt-2.5 flex items-center justify-between gap-3">
              <div>
                <Label
                  htmlFor="speed-bonus-input"
                  className="text-xs font-medium"
                >
                  Bônus / ajuste extra (ft)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Magias, habilidades (ex.: Bárbaro, Monge) ou terreno
                </p>
              </div>
              <Input
                id="speed-bonus-input"
                type="number"
                step={5}
                value={character.stats.speedBonusFt ?? 0}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  updateSpeedFields({
                    speedBonusFt: Number.isNaN(parsed) ? 0 : parsed,
                  });
                }}
                className="w-20 h-8 text-center font-semibold tabular-nums"
              />
            </div>

            <div className="border-t pt-2 text-[11px] text-muted-foreground space-y-0.5">
              <p>
                <span className="font-semibold text-foreground">
                  Conversão:
                </span>{" "}
                5ft = 1,5m (30ft = 9m)
              </p>
              <p>
                <span className="font-semibold text-foreground">Pesado:</span>{" "}
                -10ft (-3m), mínimo 5ft (1,5m)
              </p>
              <p>
                <span className="font-semibold text-foreground">
                  Muito Sobrecarregado:
                </span>{" "}
                reduzido para 5ft (1,5m)
              </p>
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
