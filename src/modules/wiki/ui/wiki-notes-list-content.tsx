"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  FileText,
  Filter,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import { useWikiStore } from "../data/wiki-store";
import {
  extractMarkdownExcerpt,
  getWikiNoteUrl,
  getWikiUrl,
  WIKI_NOTE_CATEGORIES,
  WIKI_NOTE_CATEGORY_LABELS,
  type WikiNote,
  type WikiNoteCategory,
  type WikiNoteSort,
} from "../domain/types";
import { WikiBookModal } from "./wiki-book-modal";

const PER_PAGE = 12;

interface WikiNotesListContentProps {
  wikiId: string;
}

export function WikiNotesListContent({ wikiId }: WikiNotesListContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTag = searchParams.get("tag") ?? "";

  const wiki = useWikiStore((state) => state.wikis[wikiId]);
  const notesMap = useWikiStore((state) => state.notes);
  const updateWiki = useWikiStore((state) => state.updateWiki);
  const deleteNote = useWikiStore((state) => state.deleteNote);

  const [mounted, setMounted] = useState(false);
  const [search, setSearchState] = useState("");
  const [category, setCategoryState] = useState<"all" | WikiNoteCategory>(
    "all",
  );
  const [selectedTag, setSelectedTagState] = useState(initialTag);
  const [sort, setSortState] = useState<WikiNoteSort>("updated_desc");
  const [page, setPage] = useState(1);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isEditWikiOpen, setIsEditWikiOpen] = useState(false);

  const setSearch = (value: string) => {
    setSearchState(value);
    setPage(1);
  };
  const setCategory = (value: "all" | WikiNoteCategory) => {
    setCategoryState(value);
    setPage(1);
  };
  const setSelectedTag = (value: string) => {
    setSelectedTagState(value);
    setPage(1);
  };
  const setSort = (value: WikiNoteSort) => {
    setSortState(value);
    setPage(1);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setSelectedTagState(initialTag);
    setPage(1);
  }, [initialTag]);

  const wikiNotes = useMemo(() => {
    if (!mounted) return [];
    return Object.values(notesMap).filter((note) => note.wikiId === wikiId);
  }, [mounted, notesMap, wikiId]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const note of wikiNotes) {
      for (const tag of note.tags) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [wikiNotes]);

  const filteredNotes = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = wikiNotes.filter((note) => {
      if (category !== "all" && note.category !== category) return false;
      if (selectedTag && !note.tags.includes(selectedTag)) return false;
      if (!term) return true;

      return (
        note.title.toLowerCase().includes(term) ||
        note.content.toLowerCase().includes(term) ||
        WIKI_NOTE_CATEGORY_LABELS[note.category].toLowerCase().includes(term) ||
        note.tags.some((t) => t.toLowerCase().includes(term))
      );
    });

    list.sort((a, b) => {
      if (sort === "title_asc") {
        return a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" });
      }
      if (sort === "title_desc") {
        return b.title.localeCompare(a.title, "pt-BR", { sensitivity: "base" });
      }
      if (sort === "updated_asc") {
        return a.updatedAt.localeCompare(b.updatedAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return list;
  }, [wikiNotes, category, selectedTag, search, sort]);

  const totalItems = filteredNotes.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startOffset = (safePage - 1) * PER_PAGE;
  const paginatedNotes = filteredNotes.slice(
    startOffset,
    startOffset + PER_PAGE,
  );
  const startIndex = totalItems === 0 ? 0 : startOffset + 1;
  const endIndex = Math.min(startOffset + PER_PAGE, totalItems);

  const activeFilterCount =
    (selectedTag ? 1 : 0) + (sort !== "updated_desc" ? 1 : 0);

  const handleDeleteNote = (note: WikiNote) => {
    if (!window.confirm(`Excluir a nota "${note.title}"?`)) return;
    deleteNote(note.id);
    toast.success(`Nota "${note.title}" excluída.`);
  };

  if (!mounted) {
    return (
      <div className="space-y-4 pt-2 max-w-6xl mx-auto">
        <div className="h-14 rounded-xl border bg-muted/50 animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["n1", "n2", "n3"].map((key) => (
            <div
              key={key}
              className="h-44 rounded-xl border bg-muted/50 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!wiki) {
    return (
      <div className="space-y-4 pt-6 max-w-2xl mx-auto text-center">
        <Card>
          <CardContent className="py-12 space-y-4">
            <BookMarked className="h-10 w-10 text-muted-foreground mx-auto" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold">Wiki não encontrada</h1>
              <p className="text-sm text-muted-foreground">
                Esta campanha pode ter sido excluída ou ainda não foi
                sincronizada neste dispositivo.
              </p>
            </div>
            <Button asChild className="cursor-pointer">
              <Link href="/wiki">Voltar para Wikis</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const coverSrc = wiki.coverImage
    ? resolveThumbnailSrc(wiki.coverImage)
    : null;

  return (
    <div className="space-y-4 pt-2 pb-12 max-w-6xl mx-auto min-w-0">
      {/* Header fixo no padrão do Compendium */}
      <header className="sticky top-2 z-10 page-header-bar py-2 px-2 flex flex-col gap-2 min-w-0">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            <SidebarTrigger
              variant="outline"
              size="lg"
              className="p-4 shrink-0"
            />
            <Button
              asChild
              variant="outline"
              size="icon"
              title="Voltar para todas as wikis"
              aria-label="Voltar para todas as wikis"
              className="shrink-0 cursor-pointer"
            >
              <Link href="/wiki">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>

            <div className="relative flex-1 min-w-0 lg:max-w-md">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Buscar notas em ${wiki.title}...`}
                className="w-full pl-8 pr-8 bg-background/90"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFiltersOpen(true)}
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Filtros e ordenação"
              aria-label="Filtros e ordenação"
            >
              <Filter className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Filtros</span>
              {activeFilterCount > 0 && (
                <Badge
                  variant="secondary"
                  className="h-5 min-w-5 px-1 text-[11px] tabular-nums"
                >
                  {activeFilterCount}
                </Badge>
              )}
            </Button>

            <Button
              asChild
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Nova nota"
            >
              <Link href={`${getWikiUrl(wiki.id)}/nova`}>
                <Plus className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Nova Nota</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Carrossel de categorias em 1 linha (igual /compendium) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
              category === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background/80 text-muted-foreground hover:text-foreground hover:border-amber-500/40",
            )}
          >
            Todas ({wikiNotes.length})
          </button>
          {WIKI_NOTE_CATEGORIES.map((cat) => {
            const count = wikiNotes.filter((n) => n.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  category === cat
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background/80 text-muted-foreground hover:text-foreground hover:border-amber-500/40",
                )}
              >
                {WIKI_NOTE_CATEGORY_LABELS[cat]}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>
      </header>

      {/* Resumo da Wiki (livro) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card/80 p-3.5 sm:p-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {coverSrc ? (
            // biome-ignore lint/performance/noImgElement: Capa aceita URLs arbitrárias
            <img
              src={coverSrc}
              alt={wiki.title}
              className="h-14 w-14 rounded-lg border object-cover shrink-0 bg-muted"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-primary">
              <BookMarked className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
              {wiki.title}
            </h1>
            {wiki.description && (
              <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">
                {wiki.description}
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditWikiOpen(true)}
          className="gap-1.5 shrink-0 cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
          Editar Wiki
        </Button>
      </div>

      {/* Chips de filtros ativos */}
      {(selectedTag || category !== "all" || search.trim()) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Filtros ativos:</span>
          {category !== "all" && (
            <Badge variant="secondary" className="gap-1">
              {WIKI_NOTE_CATEGORY_LABELS[category]}
              <button
                type="button"
                onClick={() => setCategory("all")}
                className="cursor-pointer"
                aria-label="Remover filtro de categoria"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {selectedTag && (
            <Badge variant="secondary" className="gap-1">
              #{selectedTag}
              <button
                type="button"
                onClick={() => {
                  setSelectedTag("");
                  router.replace(getWikiUrl(wiki.id));
                }}
                className="cursor-pointer"
                aria-label="Remover filtro de tag"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {search.trim() && (
            <Badge variant="secondary" className="gap-1">
              Busca: &quot;{search.trim()}&quot;
              <button
                type="button"
                onClick={() => setSearch("")}
                className="cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
      )}

      {/* Lista paginada de notas */}
      {totalItems === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-primary">
              <FileText className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="font-semibold text-base">
                {wikiNotes.length === 0
                  ? "Nenhuma nota nesta wiki"
                  : "Nenhuma nota corresponde aos filtros"}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {wikiNotes.length === 0
                  ? "Crie a primeira nota de NPC, local, facção ou sessão e conecte-as digitando @."
                  : "Limpe os filtros ou ajuste sua busca."}
              </p>
            </div>
            {wikiNotes.length === 0 ? (
              <Button asChild className="gap-1.5 cursor-pointer mt-1">
                <Link href={`${getWikiUrl(wiki.id)}/nova`}>
                  <Plus className="h-4 w-4" />
                  Criar primeira Nota
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                  setSelectedTag("");
                  setSort("updated_desc");
                }}
                className="cursor-pointer"
              >
                Limpar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedNotes.map((note) => {
              const thumbSrc = note.image
                ? resolveThumbnailSrc(note.image)
                : null;
              const excerpt = extractMarkdownExcerpt(note.content, 135);
              const updatedLabel = new Date(note.updatedAt).toLocaleDateString(
                "pt-BR",
              );

              return (
                <Card
                  key={note.id}
                  className="group overflow-hidden p-0 flex flex-col justify-between transition-all hover:border-amber-500/50 hover:shadow-md"
                >
                  <Link
                    href={getWikiNoteUrl(wiki.id, note.id)}
                    className="block flex-1"
                  >
                    <CardHeader className="p-4 pb-2 space-y-2.5">
                      <div className="flex items-start gap-3">
                        {thumbSrc ? (
                          // biome-ignore lint/performance/noImgElement: Aceita URLs externas arbitrárias
                          <img
                            src={thumbSrc}
                            alt={note.title}
                            className="h-12 w-12 rounded-lg border object-cover shrink-0 bg-muted"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground">
                            <FileText className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="secondary" className="text-[10px]">
                              {WIKI_NOTE_CATEGORY_LABELS[note.category]}
                            </Badge>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                          </div>
                          <CardTitle className="text-base leading-snug truncate group-hover:text-primary transition-colors">
                            {note.title}
                          </CardTitle>
                        </div>
                      </div>

                      <CardDescription className="text-xs leading-relaxed line-clamp-3 min-h-12">
                        {excerpt || "Sem conteúdo escrito ainda."}
                      </CardDescription>
                    </CardHeader>

                    {note.tags.length > 0 && (
                      <CardContent className="px-4 pt-0 pb-3">
                        <div className="flex flex-wrap gap-1">
                          {note.tags.slice(0, 4).map((tag) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="text-[10px] px-1.5 py-0"
                            >
                              #{tag}
                            </Badge>
                          ))}
                          {note.tags.length > 4 && (
                            <span className="text-[10px] text-muted-foreground self-center">
                              +{note.tags.length - 4}
                            </span>
                          )}
                        </div>
                      </CardContent>
                    )}
                  </Link>

                  <div className="flex items-center justify-between border-t px-4 py-2 text-[11px] text-muted-foreground bg-muted/20">
                    <span>Atualizado em {updatedLabel}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        asChild
                        variant="ghost"
                        size="icon-sm"
                        title="Abrir / editar nota"
                        className="h-7 w-7 cursor-pointer"
                      >
                        <Link
                          href={`${getWikiNoteUrl(wiki.id, note.id)}?edit=1`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteNote(note)}
                        title="Excluir nota"
                        aria-label={`Excluir ${note.title}`}
                        className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              hasNextPage={safePage < totalPages}
              hasPreviousPage={safePage > 1}
            />
          )}
        </>
      )}

      {/* Modal de Filtros e Ordenação */}
      <Dialog open={isFiltersOpen} onOpenChange={setIsFiltersOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" />
              Filtros e ordenação
            </DialogTitle>
            <DialogDescription>
              Filtre por tag ou altere a ordem de exibição das notas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wiki-notes-sort">Ordenar por</Label>
              <Select
                value={sort}
                onValueChange={(val) => setSort(val as WikiNoteSort)}
              >
                <SelectTrigger id="wiki-notes-sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updated_desc">Mais recentes</SelectItem>
                  <SelectItem value="updated_asc">Mais antigas</SelectItem>
                  <SelectItem value="title_asc">Título (A-Z)</SelectItem>
                  <SelectItem value="title_desc">Título (Z-A)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                Filtrar por tag
              </Label>
              {availableTags.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhuma tag cadastrada nas notas desta wiki ainda.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedTag("")}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                      !selectedTag
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:border-amber-500/40",
                    )}
                  >
                    Todas
                  </button>
                  {availableTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setSelectedTag(selectedTag === tag ? "" : tag)
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                        selectedTag === tag
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background hover:border-amber-500/40",
                      )}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSelectedTag("");
                setSort("updated_desc");
              }}
              className="cursor-pointer"
            >
              Limpar
            </Button>
            <Button
              type="button"
              onClick={() => setIsFiltersOpen(false)}
              className="cursor-pointer"
            >
              Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <WikiBookModal
        open={isEditWikiOpen}
        onOpenChange={setIsEditWikiOpen}
        initialWiki={wiki}
        onSubmit={(input) => {
          updateWiki(wiki.id, input);
          toast.success(`Wiki "${input.title}" atualizada!`);
        }}
      />
    </div>
  );
}
