"use client";

import { Paintbrush, Pentagon, Trash2 } from "lucide-react";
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
import type { HexZone } from "../domain/types";
import { MarkdownNotesField } from "./hexcrawl-inspector";
import { HexcrawlLinksEditor } from "./hexcrawl-links-editor";

interface HexcrawlZoneModalProps {
  zone: HexZone | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateZone: (zoneId: string, updates: Partial<Omit<HexZone, "id">>) => void;
  onDeleteZone: (zoneId: string) => void;
  onEditZoneBrush: (zoneId: string) => void;
}

export function HexcrawlZoneModal({
  zone,
  open,
  onOpenChange,
  onUpdateZone,
  onDeleteZone,
  onEditZoneBrush,
}: HexcrawlZoneModalProps) {
  if (!zone) return null;

  const hexCount = zone.hexKeys?.length ?? 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span
              className="h-4 w-4 rounded-full border-2 shrink-0"
              style={{
                borderColor: zone.borderColor,
                backgroundColor: zone.fillColor,
              }}
            />
            <span className="truncate">{zone.name}</span>
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {hexCount} {hexCount === 1 ? "hex" : "hexes"}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Configure a aparência, notas em Markdown e links desta zona
            regional.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="zone-modal-name" className="text-xs font-semibold">
              Nome da Zona
            </Label>
            <Input
              id="zone-modal-name"
              value={zone.name}
              onChange={(e) => onUpdateZone(zone.id, { name: e.target.value })}
              placeholder="Ex: Floresta Proibida, Território Orc..."
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label
                htmlFor="zone-modal-border"
                className="text-xs font-semibold"
              >
                Cor da Borda
              </Label>
              <div className="flex items-center gap-2">
                <input
                  id="zone-modal-border"
                  type="color"
                  value={zone.borderColor}
                  onChange={(e) =>
                    onUpdateZone(zone.id, { borderColor: e.target.value })
                  }
                  className="h-8 w-10 rounded border bg-transparent cursor-pointer"
                />
                <span className="text-[11px] font-mono text-muted-foreground">
                  {zone.borderColor}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="zone-modal-fill"
                className="text-xs font-semibold"
              >
                Cor de Fundo
              </Label>
              <div className="flex items-center gap-2">
                <input
                  id="zone-modal-fill"
                  type="color"
                  value={zone.fillColor}
                  onChange={(e) =>
                    onUpdateZone(zone.id, { fillColor: e.target.value })
                  }
                  className="h-8 w-10 rounded border bg-transparent cursor-pointer"
                />
                <span className="text-[11px] font-mono text-muted-foreground">
                  {zone.fillColor}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="zone-modal-opacity" className="font-semibold">
                Opacidade do Fundo
              </Label>
              <span className="font-mono text-muted-foreground">
                {Math.round(zone.fillOpacity * 100)}%
              </span>
            </div>
            <input
              id="zone-modal-opacity"
              type="range"
              min={5}
              max={70}
              value={Math.round(zone.fillOpacity * 100)}
              onChange={(e) =>
                onUpdateZone(zone.id, {
                  fillOpacity: Number(e.target.value) / 100,
                })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <MarkdownNotesField
            value={zone.notes}
            onChange={(notes) => onUpdateZone(zone.id, { notes })}
            placeholder="Descreva facções, clima, perigos, tabelas de encontros ou história desta zona..."
          />

          <HexcrawlLinksEditor
            links={zone.links}
            onChange={(links) => onUpdateZone(zone.id, { links })}
          />
        </div>

        <DialogFooter className="flex-row items-center justify-between sm:justify-between gap-2 pt-2 border-t">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => {
              if (!window.confirm(`Excluir a zona "${zone.name}"?`)) return;
              onDeleteZone(zone.id);
              onOpenChange(false);
            }}
            className="gap-1.5 text-xs cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onEditZoneBrush(zone.id);
                onOpenChange(false);
              }}
              className="gap-1.5 text-xs cursor-pointer"
            >
              <Paintbrush className="h-3.5 w-3.5" />
              Editar no pincel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="gap-1 text-xs cursor-pointer"
            >
              <Pentagon className="h-3.5 w-3.5" />
              Fechar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
