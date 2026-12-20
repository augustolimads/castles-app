"use client";

import {
  BookMarked,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Link2,
  Map as MapIcon,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDungeonStore } from "@/modules/dungeon/data/dungeon-store";
import { useWikiStore } from "@/modules/wiki/data/wiki-store";
import { getWikiNoteUrl } from "@/modules/wiki/domain/types";
import {
  generateHexEntityId,
  type HexLink,
  type HexLinkKind,
} from "../domain/types";

interface StoredSheetSummary {
  id: string;
  name?: string;
  class?: string;
  level?: number;
}

function loadLocalSheets(): StoredSheetSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("castles-character-sheets");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredSheetSummary =>
        Boolean(item) && typeof item.id === "string",
    );
  } catch {
    return [];
  }
}

const LINK_KIND_META: Record<
  HexLinkKind,
  { label: string; icon: typeof BookMarked }
> = {
  wiki: { label: "Wiki", icon: BookMarked },
  dungeon: { label: "Dungeon", icon: MapIcon },
  sheet: { label: "Ficha", icon: FileSpreadsheet },
  external: { label: "Link", icon: Globe },
};

interface HexcrawlLinksEditorProps {
  links: HexLink[];
  onChange: (nextLinks: HexLink[]) => void;
}

export function HexcrawlLinksEditor({
  links,
  onChange,
}: HexcrawlLinksEditorProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [externalLabel, setExternalLabel] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [sheets, setSheets] = useState<StoredSheetSummary[]>([]);

  const wikisMap = useWikiStore((s) => s.wikis);
  const wikiNotesMap = useWikiStore((s) => s.notes);
  const dungeonsMap = useDungeonStore((s) => s.maps);

  const openPicker = () => {
    setSearch("");
    setExternalLabel("");
    setExternalUrl("");
    setSheets(loadLocalSheets());
    setPickerOpen(true);
  };

  const term = search.trim().toLowerCase();

  const wikiNotes = useMemo(() => {
    return Object.values(wikiNotesMap)
      .filter((note) => {
        if (!term) return true;
        const wikiTitle = wikisMap[note.wikiId]?.title ?? "";
        return (
          note.title.toLowerCase().includes(term) ||
          wikiTitle.toLowerCase().includes(term) ||
          note.tags.some((t) => t.toLowerCase().includes(term))
        );
      })
      .sort((a, b) =>
        a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
      );
  }, [wikiNotesMap, wikisMap, term]);

  const dungeons = useMemo(() => {
    return Object.values(dungeonsMap)
      .filter((d) => !term || d.name.toLowerCase().includes(term))
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      );
  }, [dungeonsMap, term]);

  const filteredSheets = useMemo(() => {
    return sheets
      .filter((s) => !term || (s.name ?? "").toLowerCase().includes(term))
      .sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? "", "pt-BR", {
          sensitivity: "base",
        }),
      );
  }, [sheets, term]);

  const addLink = (label: string, href: string, kind: HexLinkKind) => {
    const trimmedHref = href.trim();
    if (!trimmedHref) return;
    if (links.some((l) => l.href === trimmedHref)) {
      setPickerOpen(false);
      return;
    }
    const next: HexLink = {
      id: generateHexEntityId("link"),
      label: label.trim() || trimmedHref,
      href: trimmedHref,
      kind,
    };
    onChange([...links, next]);
    setPickerOpen(false);
  };

  const handleAddExternal = () => {
    let url = externalUrl.trim();
    if (!url) return;
    if (!url.startsWith("/") && !/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    addLink(externalLabel.trim() || url, url, "external");
  };

  const removeLink = (id: string) => {
    onChange(links.filter((l) => l.id !== id));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold flex items-center gap-1.5">
          <Link2 className="h-3.5 w-3.5 text-primary" />
          Links ({links.length})
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={openPicker}
          className="h-7 px-2 text-xs gap-1 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar link
        </Button>
      </div>

      {links.length === 0 ? (
        <p className="text-[11px] text-muted-foreground rounded-md border border-dashed px-2.5 py-2">
          Vincule notas da Wiki, mapas de Dungeon, fichas ou URLs externas.
        </p>
      ) : (
        <div className="space-y-1.5">
          {links.map((item) => {
            const meta = LINK_KIND_META[item.kind] ?? LINK_KIND_META.external;
            const Icon = meta.icon;
            const isInternal = item.href.startsWith("/");

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-1.5 rounded-md border bg-background/80 px-2 py-1.5 text-xs"
              >
                {isInternal ? (
                  <Link
                    href={item.href}
                    className="flex items-center gap-1.5 min-w-0 flex-1 hover:text-primary transition-colors"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate font-medium">{item.label}</span>
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-1.5 py-0 shrink-0"
                    >
                      {meta.label}
                    </Badge>
                  </Link>
                ) : (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 min-w-0 flex-1 hover:text-primary transition-colors"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate font-medium">{item.label}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                  </a>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeLink(item.id)}
                  title="Remover link"
                  className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              Adicionar Link
            </DialogTitle>
            <DialogDescription>
              Escolha uma nota da Wiki, mapa de Dungeon, ficha de personagem ou
              cole uma URL externa.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="wiki" className="flex-1 flex flex-col min-h-0">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="wiki" className="text-xs cursor-pointer">
                Wiki
              </TabsTrigger>
              <TabsTrigger value="dungeon" className="text-xs cursor-pointer">
                Dungeon
              </TabsTrigger>
              <TabsTrigger value="sheet" className="text-xs cursor-pointer">
                Fichas
              </TabsTrigger>
              <TabsTrigger value="external" className="text-xs cursor-pointer">
                URL
              </TabsTrigger>
            </TabsList>

            <TabsContent value="wiki" className="space-y-2 mt-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar nota da Wiki..."
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                {wikiNotes.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    Nenhuma nota da Wiki encontrada.
                  </p>
                ) : (
                  wikiNotes.map((note) => {
                    const wikiTitle = wikisMap[note.wikiId]?.title;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() =>
                          addLink(
                            note.title,
                            getWikiNoteUrl(note.wikiId, note.id),
                            "wiki",
                          )
                        }
                        className="w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{note.title}</p>
                          {wikiTitle && (
                            <p className="text-[11px] text-muted-foreground truncate">
                              {wikiTitle}
                            </p>
                          )}
                        </div>
                        <BookMarked className="h-3.5 w-3.5 shrink-0 text-primary" />
                      </button>
                    );
                  })
                )}
              </div>
            </TabsContent>

            <TabsContent value="dungeon" className="space-y-2 mt-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar mapa de Dungeon..."
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                {dungeons.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    Nenhum mapa de Dungeon encontrado.
                  </p>
                ) : (
                  dungeons.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        addLink(d.name, `/dungeon/${d.id}`, "dungeon")
                      }
                      className="w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{d.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {d.width}×{d.height}
                        </p>
                      </div>
                      <MapIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                    </button>
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="sheet" className="space-y-2 mt-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar ficha..."
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                {filteredSheets.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    Nenhuma ficha encontrada.
                  </p>
                ) : (
                  filteredSheets.map((sheet) => (
                    <button
                      key={sheet.id}
                      type="button"
                      onClick={() =>
                        addLink(
                          sheet.name || "Ficha",
                          `/fichas/${sheet.id}`,
                          "sheet",
                        )
                      }
                      className="w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {sheet.name || "Sem nome"}
                        </p>
                        {(sheet.class || sheet.level) && (
                          <p className="text-[11px] text-muted-foreground">
                            {[
                              sheet.class,
                              sheet.level ? `Nv. ${sheet.level}` : null,
                            ]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                        )}
                      </div>
                      <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-primary" />
                    </button>
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="external" className="space-y-3 mt-2">
              <div className="space-y-1.5">
                <Label htmlFor="hex-ext-label" className="text-xs">
                  Rótulo (opcional)
                </Label>
                <Input
                  id="hex-ext-label"
                  value={externalLabel}
                  onChange={(e) => setExternalLabel(e.target.value)}
                  placeholder="Ex: Mapa da Capital, Documento da Sessão..."
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hex-ext-url" className="text-xs">
                  URL ou rota interna
                </Label>
                <Input
                  id="hex-ext-url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://... ou /wiki/..."
                  className="h-8 text-xs"
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddExternal}
                  disabled={!externalUrl.trim()}
                  className="cursor-pointer"
                >
                  Adicionar URL
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
