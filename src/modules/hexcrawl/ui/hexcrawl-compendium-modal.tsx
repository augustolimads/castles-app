"use client";

import {
  BookOpen,
  Crosshair,
  Hexagon,
  Link2,
  MapPin,
  Pentagon,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RichMarkdown } from "@/components/rich-markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { parseHexKey } from "../domain/hex-math";
import {
  getMarkerIconSrc,
  HEX_TERRAIN_MAP,
  type HexcrawlMap,
  hasHexCellContent,
} from "../domain/types";
import type { HexcrawlSelection } from "../engine/renderer";

interface HexcrawlCompendiumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  map: HexcrawlMap;
  onFocusHex: (col: number, row: number, selection: HexcrawlSelection) => void;
  onFocusZone: (zoneId: string) => void;
}

export function HexcrawlCompendiumModal({
  open,
  onOpenChange,
  map,
  onFocusHex,
  onFocusZone,
}: HexcrawlCompendiumModalProps) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  const populatedHexes = useMemo(() => {
    return Object.entries(map.cells)
      .filter(([, cell]) => hasHexCellContent(cell))
      .map(([key, cell]) => ({
        key,
        coord: parseHexKey(key),
        cell,
      }))
      .filter((item) => {
        if (!item.coord) return false;
        if (!term) return true;
        return (
          item.key.includes(term) ||
          (item.cell.title ?? "").toLowerCase().includes(term) ||
          (item.cell.notes ?? "").toLowerCase().includes(term) ||
          (HEX_TERRAIN_MAP[item.cell.terrain]?.label ?? "")
            .toLowerCase()
            .includes(term)
        );
      })
      .sort((a, b) => {
        if (!a.coord || !b.coord) return 0;
        if (a.coord.col !== b.coord.col) return a.coord.col - b.coord.col;
        return a.coord.row - b.coord.row;
      });
  }, [map.cells, term]);

  const filteredMarkers = useMemo(() => {
    return map.markers
      .filter((m) => {
        if (!term) return true;
        return (
          m.name.toLowerCase().includes(term) ||
          m.notes.toLowerCase().includes(term) ||
          `${m.col},${m.row}`.includes(term)
        );
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );
  }, [map.markers, term]);

  const filteredZones = useMemo(() => {
    return map.zones
      .filter((z) => {
        if (!term) return true;
        return (
          z.name.toLowerCase().includes(term) ||
          z.notes.toLowerCase().includes(term)
        );
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );
  }, [map.zones, term]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Compendium do Mapa — {map.name}
          </DialogTitle>
          <DialogDescription>
            Consulte rapidamente todos os hexágonos com conteúdo, pontos de
            referência, tokens e zonas cadastradas neste mapa regional.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nome, coordenada (ex: 4,2) ou nota..."
            className="pl-9"
          />
        </div>

        <Tabs
          defaultValue="hexes"
          className="flex-1 flex flex-col min-h-0 mt-1"
        >
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger
              value="hexes"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <Hexagon className="h-3.5 w-3.5" />
              Hexágonos ({populatedHexes.length})
            </TabsTrigger>
            <TabsTrigger
              value="markers"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              Pontos de Referência ({filteredMarkers.length})
            </TabsTrigger>
            <TabsTrigger
              value="zones"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <Pentagon className="h-3.5 w-3.5" />
              Zonas ({filteredZones.length})
            </TabsTrigger>
          </TabsList>

          {/* Aba Hexágonos com conteúdo */}
          <TabsContent
            value="hexes"
            className="flex-1 overflow-y-auto space-y-2 pr-1 mt-2 max-h-[46vh]"
          >
            {populatedHexes.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
                Nenhum hexágono com título, notas ou links encontrado.
              </div>
            ) : (
              populatedHexes.map(({ key, coord, cell }) => {
                const terrain = HEX_TERRAIN_MAP[cell.terrain];
                return (
                  <div
                    key={key}
                    className="rounded-lg border bg-card/80 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="outline"
                            className="font-mono text-[11px]"
                          >
                            Hex {key}
                          </Badge>
                          <span className="font-semibold text-sm truncate">
                            {cell.title?.trim() || terrain?.label || "Hexágono"}
                          </span>
                          {terrain && (
                            <Badge variant="secondary" className="text-[10px]">
                              {terrain.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                      {coord && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onFocusHex(coord.col, coord.row, {
                              type: "hex",
                              hexKey: key,
                            });
                            onOpenChange(false);
                          }}
                          className="h-7 px-2 text-xs gap-1 shrink-0 cursor-pointer"
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                          Focar
                        </Button>
                      )}
                    </div>

                    {cell.notes?.trim() && (
                      <div className="text-xs text-muted-foreground border-t pt-2 max-h-28 overflow-y-auto">
                        <RichMarkdown content={cell.notes} />
                      </div>
                    )}

                    {cell.links && cell.links.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {cell.links.map((l) => (
                          <Badge
                            key={l.id}
                            variant="outline"
                            className="text-[10px] gap-1"
                          >
                            <Link2 className="h-2.5 w-2.5" />
                            {l.label}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </TabsContent>

          {/* Aba Pontos de Referência & Tokens */}
          <TabsContent
            value="markers"
            className="flex-1 overflow-y-auto space-y-2 pr-1 mt-2 max-h-[46vh]"
          >
            {filteredMarkers.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
                Nenhum ponto de referência ou token posicionado no mapa.
              </div>
            ) : (
              filteredMarkers.map((marker) => (
                <div
                  key={marker.id}
                  className="rounded-lg border bg-card/80 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* biome-ignore lint/performance/noImgElement: Miniatura local */}
                      <img
                        src={getMarkerIconSrc(marker)}
                        alt={marker.name}
                        className="h-9 w-9 rounded-md border object-cover shrink-0 bg-muted"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {marker.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            Hex {marker.col},{marker.row}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {marker.kind === "token"
                              ? "Token de Mapa"
                              : "Ponto de Referência"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onFocusHex(marker.col, marker.row, {
                          type: "marker",
                          markerId: marker.id,
                        });
                        onOpenChange(false);
                      }}
                      className="h-7 px-2 text-xs gap-1 shrink-0 cursor-pointer"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Focar
                    </Button>
                  </div>

                  {marker.notes.trim() && (
                    <div className="text-xs text-muted-foreground border-t pt-2 max-h-28 overflow-y-auto">
                      <RichMarkdown content={marker.notes} />
                    </div>
                  )}

                  {marker.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {marker.links.map((l) => (
                        <Badge
                          key={l.id}
                          variant="outline"
                          className="text-[10px] gap-1"
                        >
                          <Link2 className="h-2.5 w-2.5" />
                          {l.label}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </TabsContent>

          {/* Aba Zonas */}
          <TabsContent
            value="zones"
            className="flex-1 overflow-y-auto space-y-2 pr-1 mt-2 max-h-[46vh]"
          >
            {filteredZones.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
                Nenhuma zona personalizada criada neste mapa.
              </div>
            ) : (
              filteredZones.map((zone) => (
                <div
                  key={zone.id}
                  className="rounded-lg border bg-card/80 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-4 w-4 rounded-sm border-2 shrink-0"
                        style={{
                          borderColor: zone.borderColor,
                          backgroundColor: zone.fillColor,
                        }}
                      />
                      <span className="font-semibold text-sm truncate">
                        {zone.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {zone.hexKeys?.length ?? 0}{" "}
                        {(zone.hexKeys?.length ?? 0) === 1 ? "hex" : "hexes"}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onFocusZone(zone.id);
                        onOpenChange(false);
                      }}
                      className="h-7 px-2 text-xs gap-1 shrink-0 cursor-pointer"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Focar
                    </Button>
                  </div>

                  {zone.notes.trim() && (
                    <div className="text-xs text-muted-foreground border-t pt-2 max-h-28 overflow-y-auto">
                      <RichMarkdown content={zone.notes} />
                    </div>
                  )}

                  {zone.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {zone.links.map((l) => (
                        <Badge
                          key={l.id}
                          variant="outline"
                          className="text-[10px] gap-1"
                        >
                          <Link2 className="h-2.5 w-2.5" />
                          {l.label}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
