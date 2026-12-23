"use client";

import { BookMarked, BookSearch, FileSpreadsheet, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/modules/auth/use-auth";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import { useSheets } from "@/modules/fichas/use-sheets";
import { useWikiStore } from "@/modules/wiki/data/wiki-store";
import { WIKI_NOTE_CATEGORY_LABELS } from "@/modules/wiki/domain/types";
import type { BoardEntityKind } from "../domain/types";

export interface SelectedBoardEntityPayload {
  entityKind: BoardEntityKind;
  entityId: string;
  wikiId?: string;
  title: string;
  subtitle: string;
  badge: string;
  thumbnail?: string;
  color: string;
}

interface EntityPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectEntity: (payload: SelectedBoardEntityPayload) => void;
}

const SHEET_TYPE_LABELS: Record<string, string> = {
  personagem: "Personagem",
  npc: "NPC",
  monstro: "Monstro",
};

const COMPENDIUM_CATEGORIES = [
  "all",
  "itens",
  "feitiços",
  "monstros",
  "habilidades",
  "raças",
  "classes",
  "regras",
  "listas",
] as const;

export function EntityPickerModal({
  open,
  onOpenChange,
  onSelectEntity,
}: EntityPickerModalProps) {
  const { user, initialized } = useAuth();
  const { sheets } = useSheets();
  const entities = useCompendiumStore((s) => s.entities);
  const ensureSyncedForUser = useCompendiumStore((s) => s.ensureSyncedForUser);
  const wikis = useWikiStore((s) => s.wikis);
  const notes = useWikiStore((s) => s.notes);

  const [tab, setTab] = useState<BoardEntityKind>("sheet");
  const [search, setSearch] = useState("");
  const [compendiumCategory, setCompendiumCategory] = useState<string>("all");

  useEffect(() => {
    if (open && initialized) {
      ensureSyncedForUser(user?.uid ?? null);
    }
  }, [open, initialized, user?.uid, ensureSyncedForUser]);

  const q = search.trim().toLowerCase();

  const filteredSheets = useMemo(() => {
    return sheets.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.class || "").toLowerCase().includes(q) ||
        (s.race || "").toLowerCase().includes(q)
      );
    });
  }, [sheets, q]);

  const filteredCompendium = useMemo(() => {
    const results = entities.filter((e) => {
      if (compendiumCategory !== "all" && e.category !== compendiumCategory) {
        return false;
      }
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.shortDescription.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return results.slice(0, 60);
  }, [entities, compendiumCategory, q]);

  const filteredNotes = useMemo(() => {
    return Object.values(notes)
      .filter((n) => {
        if (!q) return true;
        const wikiTitle = wikis[n.wikiId]?.title ?? "";
        return (
          n.title.toLowerCase().includes(q) ||
          wikiTitle.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 60);
  }, [notes, wikis, q]);

  const pick = (payload: SelectedBoardEntityPayload) => {
    onSelectEntity(payload);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base">
            Adicionar Card Linkado ao Quadro
          </DialogTitle>
          <DialogDescription className="text-xs">
            Selecione uma Ficha, item do Compendium ou Nota da Wiki para criar
            um card interativo de consulta rápida no board.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as BoardEntityKind)}
          className="flex-1 flex flex-col min-h-0 gap-3"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger
              value="sheet"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Fichas ({sheets.length})
            </TabsTrigger>
            <TabsTrigger
              value="compendium"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <BookSearch className="h-3.5 w-3.5" />
              Compendium ({entities.length})
            </TabsTrigger>
            <TabsTrigger
              value="wiki"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <BookMarked className="h-3.5 w-3.5" />
              Wiki ({Object.keys(notes).length})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, classe, tag..."
                className="h-9 pl-8 text-xs"
              />
            </div>

            {tab === "compendium" && (
              <Select
                value={compendiumCategory}
                onValueChange={setCompendiumCategory}
              >
                <SelectTrigger className="h-9 w-40 text-xs">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  {COMPENDIUM_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat === "all"
                        ? "Todas categorias"
                        : cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <TabsContent
            value="sheet"
            className="mt-0 flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[48vh]"
          >
            {filteredSheets.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">
                Nenhuma ficha encontrada.
              </p>
            ) : (
              filteredSheets.map((s) => {
                const badge = SHEET_TYPE_LABELS[s.type] ?? "Ficha";
                const subtitle = [
                  s.race,
                  s.class,
                  s.level ? `Nv. ${s.level}` : "",
                  s.hpMax ? `PV ${s.hpCurrent ?? s.hpMax}/${s.hpMax}` : "",
                  s.ac ? `CA ${s.ac}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      pick({
                        entityKind: "sheet",
                        entityId: s.id,
                        title: s.name || "Sem nome",
                        subtitle: subtitle || badge,
                        badge,
                        thumbnail: s.portrait,
                        color:
                          s.type === "monstro"
                            ? "rose"
                            : s.type === "npc"
                              ? "sky"
                              : "emerald",
                      })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {s.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {subtitle || badge}
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {badge}
                    </Badge>
                  </button>
                );
              })
            )}
          </TabsContent>

          <TabsContent
            value="compendium"
            className="mt-0 flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[48vh]"
          >
            {filteredCompendium.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">
                Nenhum registro encontrado no Compendium.
              </p>
            ) : (
              filteredCompendium.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() =>
                    pick({
                      entityKind: "compendium",
                      entityId: e.id,
                      title: e.name,
                      subtitle:
                        e.shortDescription?.slice(0, 90) ||
                        e.tags.slice(0, 3).join(", ") ||
                        e.category,
                      badge:
                        e.category.charAt(0).toUpperCase() +
                        e.category.slice(1),
                      thumbnail: e.thumbnail,
                      color:
                        e.category === "monstros"
                          ? "rose"
                          : e.category === "feitiços"
                            ? "violet"
                            : "amber",
                    })
                  }
                  className="w-full flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {e.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {e.shortDescription || e.tags.join(", ") || e.category}
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] shrink-0 capitalize"
                  >
                    {e.category}
                  </Badge>
                </button>
              ))
            )}
          </TabsContent>

          <TabsContent
            value="wiki"
            className="mt-0 flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[48vh]"
          >
            {filteredNotes.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">
                Nenhuma nota de Wiki encontrada.
              </p>
            ) : (
              filteredNotes.map((n) => {
                const wikiTitle = wikis[n.wikiId]?.title ?? "Wiki";
                const catLabel =
                  WIKI_NOTE_CATEGORY_LABELS[n.category] ?? "Nota";
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() =>
                      pick({
                        entityKind: "wiki",
                        entityId: n.id,
                        wikiId: n.wikiId,
                        title: n.title || "Nota sem título",
                        subtitle: `${wikiTitle}${n.tags.length > 0 ? ` · ${n.tags.slice(0, 3).join(", ")}` : ""}`,
                        badge: `Wiki · ${catLabel}`,
                        thumbnail: n.image,
                        color: "sky",
                      })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {n.title || "Nota sem título"}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {wikiTitle}
                        {n.tags.length > 0 ? ` · ${n.tags.join(", ")}` : ""}
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {catLabel}
                    </Badge>
                  </button>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
