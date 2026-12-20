"use client";

import { Expand } from "lucide-react";
import { useState } from "react";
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
import {
  type HexExpansionDelta,
  MAX_HEX_COLS,
  MAX_HEX_ROWS,
} from "../domain/types";

interface HexcrawlExpandModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCols: number;
  currentRows: number;
  onExpand: (delta: HexExpansionDelta) => void;
}

export function HexcrawlExpandModal({
  open,
  onOpenChange,
  currentCols,
  currentRows,
  onExpand,
}: HexcrawlExpandModalProps) {
  const [north, setNorth] = useState(0);
  const [south, setSouth] = useState(4);
  const [east, setEast] = useState(4);
  const [west, setWest] = useState(0);

  const nextCols = Math.min(MAX_HEX_COLS, currentCols + west + east);
  const nextRows = Math.min(MAX_HEX_ROWS, currentRows + north + south);
  const hasAny = north > 0 || south > 0 || east > 0 || west > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAny) return;
    onExpand({ north, south, east, west });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Expand className="h-5 w-5 text-primary" />
            Expandir Mapa Hexcrawl
          </DialogTitle>
          <DialogDescription>
            Adicione colunas ou linhas de hexágonos em qualquer direção.
            Terrenos, marcadores, estradas, rios, fog e zonas são preservados.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="exp-north" className="text-xs">
                Norte (linhas acima)
              </Label>
              <Input
                id="exp-north"
                type="number"
                min={0}
                max={MAX_HEX_ROWS - currentRows}
                value={north}
                onChange={(e) =>
                  setNorth(
                    Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp-south" className="text-xs">
                Sul (linhas abaixo)
              </Label>
              <Input
                id="exp-south"
                type="number"
                min={0}
                max={MAX_HEX_ROWS - currentRows}
                value={south}
                onChange={(e) =>
                  setSouth(
                    Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp-west" className="text-xs">
                Oeste (colunas à esquerda)
              </Label>
              <Input
                id="exp-west"
                type="number"
                min={0}
                max={MAX_HEX_COLS - currentCols}
                value={west}
                onChange={(e) =>
                  setWest(Math.max(0, Number.parseInt(e.target.value, 10) || 0))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exp-east" className="text-xs">
                Leste (colunas à direita)
              </Label>
              <Input
                id="exp-east"
                type="number"
                min={0}
                max={MAX_HEX_COLS - currentCols}
                value={east}
                onChange={(e) =>
                  setEast(Math.max(0, Number.parseInt(e.target.value, 10) || 0))
                }
              />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs flex items-center justify-between">
            <span className="text-muted-foreground">Novo tamanho:</span>
            <span className="font-mono font-semibold">
              {currentCols}×{currentRows} → {nextCols}×{nextRows} (máx.{" "}
              {MAX_HEX_COLS}×{MAX_HEX_ROWS})
            </span>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!hasAny} className="cursor-pointer">
              Expandir Mapa
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
