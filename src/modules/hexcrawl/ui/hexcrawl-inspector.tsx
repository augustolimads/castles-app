"use client";

import {
  AtSign,
  Eye,
  Hexagon,
  MapPin,
  Pencil,
  Pentagon,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RichMarkdown } from "@/components/rich-markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useWikiStore } from "@/modules/wiki/data/wiki-store";
import { buildWikiNoteMarkdownLink } from "@/modules/wiki/domain/types";
import { WikiMentionModal } from "@/modules/wiki/ui/wiki-mention-modal";
import { parseHexKey } from "../domain/hex-math";
import {
  getMarkerIconSrc,
  HEX_LANDMARKS,
  HEX_TERRAINS,
  HEX_TOKENS,
  type HexcrawlMap,
  type HexLandmarkId,
  type HexLink,
  type HexMarker,
  type HexTerrainId,
  type HexTokenId,
  type HexZone,
  hasHexCellContent,
} from "../domain/types";
import type { HexcrawlSelection } from "../engine/renderer";
import { HexcrawlLinksEditor } from "./hexcrawl-links-editor";

interface MarkdownNotesFieldProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}

export function MarkdownNotesField({
  value,
  onChange,
  placeholder,
}: MarkdownNotesFieldProps) {
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [mentionOpen, setMentionOpen] = useState(false);
  const wikiNotesMap = useWikiStore((s) => s.notes);
  const allWikiNotes = useMemo(
    () => Object.values(wikiNotesMap),
    [wikiNotesMap],
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold">Notas (Markdown)</Label>
        <div className="flex items-center gap-1">
          {allWikiNotes.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setMentionOpen(true)}
              title="Inserir referência para uma nota da Wiki"
              className="h-6 px-1.5 text-[11px] gap-1 text-primary cursor-pointer"
            >
              <AtSign className="h-3 w-3" />
              Wiki
            </Button>
          )}
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setTab("write")}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium cursor-pointer",
                tab === "write"
                  ? "bg-background shadow-xs text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <Pencil className="h-2.5 w-2.5" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium cursor-pointer",
                tab === "preview"
                  ? "bg-background shadow-xs text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <Eye className="h-2.5 w-2.5" />
              Ver
            </button>
          </div>
        </div>
      </div>

      {tab === "write" ? (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            placeholder ??
            "Escreva detalhes, encontros, rumores, tesouros em Markdown..."
          }
          rows={6}
          className="text-xs font-mono leading-relaxed resize-y"
        />
      ) : (
        <div className="min-h-28 max-h-64 overflow-y-auto rounded-md border bg-background/80 p-2.5 text-xs">
          {value.trim() ? (
            <RichMarkdown content={value} />
          ) : (
            <p className="italic text-muted-foreground">
              Sem notas adicionadas ainda.
            </p>
          )}
        </div>
      )}

      <WikiMentionModal
        open={mentionOpen}
        onOpenChange={setMentionOpen}
        notes={allWikiNotes}
        onSelectNote={(note) => {
          const link = buildWikiNoteMarkdownLink(note.wikiId, note);
          onChange(
            value
              ? `${value}${value.endsWith(" ") || value.endsWith("\n") ? "" : " "}${link}`
              : link,
          );
        }}
      />
    </div>
  );
}

interface HexcrawlInspectorProps {
  map: HexcrawlMap;
  selection: HexcrawlSelection | null;
  onClose: () => void;
  onSelect: (sel: HexcrawlSelection | null) => void;
  onUpdateHex: (
    col: number,
    row: number,
    updates: {
      terrain?: HexTerrainId;
      title?: string;
      notes?: string;
      links?: HexLink[];
    },
  ) => void;
  onClearHexContent: (col: number, row: number) => void;
  onUpdateMarker: (
    markerId: string,
    updates: Partial<Pick<HexMarker, "name" | "iconId" | "notes" | "links">>,
  ) => void;
  onDeleteMarker: (markerId: string) => void;
  onUpdateZone: (zoneId: string, updates: Partial<Omit<HexZone, "id">>) => void;
  onDeleteZone: (zoneId: string) => void;
}

export function HexcrawlInspector({
  map,
  selection,
  onClose,
  onSelect,
  onUpdateHex,
  onClearHexContent,
  onUpdateMarker,
  onDeleteMarker,
  onUpdateZone,
  onDeleteZone,
}: HexcrawlInspectorProps) {
  if (!selection) return null;

  if (selection.type === "hex" && selection.hexKey) {
    const coord = parseHexKey(selection.hexKey);
    if (!coord) return null;
    const cell = map.cells[selection.hexKey];
    const terrain = cell?.terrain ?? map.defaultTerrain;
    const markersHere = map.markers.filter(
      (m) => m.col === coord.col && m.row === coord.row,
    );
    const hasContent = hasHexCellContent(cell);

    return (
      <aside className="w-80 shrink-0 border-l bg-card/95 backdrop-blur-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Hexagon className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                Hexágono {selection.hexKey}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Coluna {coord.col}, Linha {coord.row}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="h-7 w-7 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="hex-title" className="text-xs font-semibold">
              Título / Nome do Hexágono
            </Label>
            <Input
              id="hex-title"
              value={cell?.title ?? ""}
              onChange={(e) =>
                onUpdateHex(coord.col, coord.row, { title: e.target.value })
              }
              placeholder="Ex: Floresta dos Sussurros, Cruzamento..."
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hex-terrain" className="text-xs font-semibold">
              Terreno
            </Label>
            <Select
              value={terrain}
              onValueChange={(val) =>
                onUpdateHex(coord.col, coord.row, {
                  terrain: val as HexTerrainId,
                })
              }
            >
              <SelectTrigger id="hex-terrain" className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HEX_TERRAINS.map((t) => (
                  <SelectItem key={t.id} value={t.id} className="text-xs">
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <MarkdownNotesField
            value={cell?.notes ?? ""}
            onChange={(notes) => onUpdateHex(coord.col, coord.row, { notes })}
          />

          <HexcrawlLinksEditor
            links={cell?.links ?? []}
            onChange={(links) => onUpdateHex(coord.col, coord.row, { links })}
          />

          {markersHere.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t">
              <Label className="text-xs font-semibold">
                Marcadores neste hexágono ({markersHere.length})
              </Label>
              <div className="space-y-1">
                {markersHere.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelect({ type: "marker", markerId: m.id })}
                    className="w-full flex items-center gap-2 rounded-md border bg-background/70 px-2 py-1.5 text-left text-xs hover:border-primary/50 cursor-pointer"
                  >
                    {/* biome-ignore lint/performance/noImgElement: Ícone local pequeno */}
                    <img
                      src={getMarkerIconSrc(m)}
                      alt={m.name}
                      className="h-6 w-6 rounded object-cover shrink-0"
                    />
                    <span className="truncate font-medium flex-1">
                      {m.name}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {m.kind === "token" ? "Token" : "Ponto"}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasContent && (
            <div className="pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onClearHexContent(coord.col, coord.row)}
                className="w-full gap-1.5 text-xs text-destructive hover:text-destructive cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar conteúdo do hexágono
              </Button>
            </div>
          )}
        </div>
      </aside>
    );
  }

  if (selection.type === "marker" && selection.markerId) {
    const marker = map.markers.find((m) => m.id === selection.markerId);
    if (!marker) return null;
    const iconOptions = marker.kind === "landmark" ? HEX_LANDMARKS : HEX_TOKENS;

    return (
      <aside className="w-80 shrink-0 border-l bg-card/95 backdrop-blur-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">{marker.name}</h2>
              <p className="text-[11px] text-muted-foreground">
                {marker.kind === "token"
                  ? "Token de Mapa"
                  : "Ponto de Referência"}{" "}
                • Hex {marker.col},{marker.row}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="h-7 w-7 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="marker-name" className="text-xs font-semibold">
              Nome
            </Label>
            <Input
              id="marker-name"
              value={marker.name}
              onChange={(e) =>
                onUpdateMarker(marker.id, { name: e.target.value })
              }
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Ícone</Label>
            <div className="grid grid-cols-4 gap-1.5">
              {iconOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateMarker(marker.id, {
                      iconId: opt.id as HexLandmarkId | HexTokenId,
                    })
                  }
                  title={opt.label}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border p-1.5 transition-colors cursor-pointer",
                    marker.iconId === opt.id
                      ? "border-primary bg-primary/15"
                      : "hover:border-amber-500/40",
                  )}
                >
                  {/* biome-ignore lint/performance/noImgElement: Miniatura de ícone local */}
                  <img
                    src={opt.imageSrc}
                    alt={opt.label}
                    className="h-7 w-7 rounded object-cover"
                  />
                  <span className="text-[9px] leading-tight truncate w-full text-center">
                    {opt.label.split(" ")[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <MarkdownNotesField
            value={marker.notes}
            onChange={(notes) => onUpdateMarker(marker.id, { notes })}
          />

          <HexcrawlLinksEditor
            links={marker.links}
            onChange={(links) => onUpdateMarker(marker.id, { links })}
          />

          <div className="pt-2 border-t flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onSelect({
                  type: "hex",
                  hexKey: `${marker.col},${marker.row}`,
                })
              }
              className="flex-1 text-xs cursor-pointer"
            >
              Ver Hex {marker.col},{marker.row}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                onDeleteMarker(marker.id);
                onClose();
              }}
              className="gap-1 text-xs cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </Button>
          </div>
        </div>
      </aside>
    );
  }

  if (selection.type === "zone" && selection.zoneId) {
    const zone = map.zones.find((z) => z.id === selection.zoneId);
    if (!zone) return null;

    return (
      <aside className="w-80 shrink-0 border-l bg-card/95 backdrop-blur-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Pentagon className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">{zone.name}</h2>
              <p className="text-[11px] text-muted-foreground">
                Zona personalizada ({zone.hexKeys?.length ?? 0}{" "}
                {(zone.hexKeys?.length ?? 0) === 1 ? "hexágono" : "hexágonos"})
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="h-7 w-7 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="zone-name" className="text-xs font-semibold">
              Nome da Zona
            </Label>
            <Input
              id="zone-name"
              value={zone.name}
              onChange={(e) => onUpdateZone(zone.id, { name: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="zone-border" className="text-xs font-semibold">
                Cor da Borda
              </Label>
              <div className="flex items-center gap-1.5">
                <input
                  id="zone-border"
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
              <Label htmlFor="zone-fill" className="text-xs font-semibold">
                Cor de Fundo
              </Label>
              <div className="flex items-center gap-1.5">
                <input
                  id="zone-fill"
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
              <Label htmlFor="zone-opacity" className="font-semibold">
                Opacidade do Fundo
              </Label>
              <span className="font-mono text-muted-foreground">
                {Math.round(zone.fillOpacity * 100)}%
              </span>
            </div>
            <input
              id="zone-opacity"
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
          />

          <HexcrawlLinksEditor
            links={zone.links}
            onChange={(links) => onUpdateZone(zone.id, { links })}
          />

          <div className="pt-2 border-t">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                onDeleteZone(zone.id);
                onClose();
              }}
              className="w-full gap-1.5 text-xs cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir Zona
            </Button>
          </div>
        </div>
      </aside>
    );
  }

  return null;
}
