"use client";

import {
  ArrowRight,
  BookMarked,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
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
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import { useWikiStore, type WikiBookInput } from "../data/wiki-store";
import { getWikiUrl, type WikiBook, type WikiBookSort } from "../domain/types";
import { WikiBookModal } from "./wiki-book-modal";

const PER_PAGE = 12;

export function WikiListContent() {
  const wikisMap = useWikiStore((state) => state.wikis);
  const notesMap = useWikiStore((state) => state.notes);
  const createWiki = useWikiStore((state) => state.createWiki);
  const updateWiki = useWikiStore((state) => state.updateWiki);
  const deleteWiki = useWikiStore((state) => state.deleteWiki);

  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<WikiBookSort>("updated_desc");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWiki, setEditingWiki] = useState<WikiBook | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const noteCountByWiki = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const note of Object.values(notesMap)) {
      counts[note.wikiId] = (counts[note.wikiId] ?? 0) + 1;
    }
    return counts;
  }, [notesMap]);

  const filteredWikis = useMemo(() => {
    if (!mounted) return [];
    const term = search.trim().toLowerCase();
    const list = Object.values(wikisMap).filter((wiki) => {
      if (!term) return true;
      return (
        wiki.title.toLowerCase().includes(term) ||
        wiki.description.toLowerCase().includes(term)
      );
    });

    list.sort((a, b) => {
      if (sort === "title_asc") {
        return a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" });
      }
      if (sort === "title_desc") {
        return b.title.localeCompare(a.title, "pt-BR", { sensitivity: "base" });
      }
      if (sort === "notes_desc") {
        const diff =
          (noteCountByWiki[b.id] ?? 0) - (noteCountByWiki[a.id] ?? 0);
        if (diff !== 0) return diff;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return list;
  }, [mounted, wikisMap, search, sort, noteCountByWiki]);

  const totalItems = filteredWikis.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startOffset = (safePage - 1) * PER_PAGE;
  const paginatedWikis = filteredWikis.slice(
    startOffset,
    startOffset + PER_PAGE,
  );
  const startIndex = totalItems === 0 ? 0 : startOffset + 1;
  const endIndex = Math.min(startOffset + PER_PAGE, totalItems);

  const handleOpenCreate = () => {
    setEditingWiki(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (wiki: WikiBook) => {
    setEditingWiki(wiki);
    setModalOpen(true);
  };

  const handleSubmitModal = (input: WikiBookInput) => {
    if (editingWiki) {
      updateWiki(editingWiki.id, input);
      toast.success(`Wiki "${input.title}" atualizada!`);
    } else {
      const created = createWiki(input);
      toast.success(`Wiki "${created.title}" criada!`);
    }
  };

  const handleDeleteWiki = (wiki: WikiBook) => {
    const count = noteCountByWiki[wiki.id] ?? 0;
    const message =
      count > 0
        ? `Excluir a wiki "${wiki.title}" e todas as suas ${count} notas? Esta ação não pode ser desfeita.`
        : `Excluir a wiki "${wiki.title}"?`;
    if (!window.confirm(message)) return;
    deleteWiki(wiki.id);
    toast.success(`Wiki "${wiki.title}" excluída.`);
  };

  return (
    <div className="space-y-5 pt-2 pb-12 max-w-6xl mx-auto">
      {/* Barra superior padronizada */}
      <header className="sticky top-2 z-10 page-header-bar p-2.5 flex flex-col gap-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-52">
            <SidebarTrigger
              variant="outline"
              size="lg"
              className="p-4 shrink-0"
            />
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar wikis de campanha..."
                className="pl-8 pr-8 bg-background/90"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Select
              value={sort}
              onValueChange={(val) => {
                setSort(val as WikiBookSort);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-40 sm:w-44 h-9 bg-background/90 text-xs sm:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="updated_desc">Mais recentes</SelectItem>
                <SelectItem value="title_asc">Nome (A-Z)</SelectItem>
                <SelectItem value="title_desc">Nome (Z-A)</SelectItem>
                <SelectItem value="notes_desc">Mais notas</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              onClick={handleOpenCreate}
              className="gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nova Wiki</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Cabeçalho introdutório */}
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <BookMarked className="h-6 w-6 text-primary" />
            Wikis de Campanha
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize campanhas, aventuras e notas interligadas em livros
            separados.
          </p>
        </div>
        {mounted && totalItems > 0 && (
          <Badge variant="secondary" className="tabular-nums text-xs">
            {totalItems} {totalItems === 1 ? "wiki" : "wikis"}
          </Badge>
        )}
      </div>

      {/* Lista de Wikis */}
      {!mounted ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["s1", "s2", "s3"].map((key) => (
            <div
              key={key}
              className="h-52 rounded-xl border bg-muted/50 animate-pulse"
            />
          ))}
        </div>
      ) : totalItems === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-primary">
              <BookMarked className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="font-semibold text-base">
                {search.trim()
                  ? "Nenhuma wiki encontrada"
                  : "Nenhuma wiki criada ainda"}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {search.trim()
                  ? "Tente buscar por outro termo ou limpe o filtro."
                  : "Crie seu primeiro livro de campanha para registrar NPCs, locais, facções, sessões e lore com links entre notas."}
              </p>
            </div>
            {!search.trim() && (
              <Button
                type="button"
                onClick={handleOpenCreate}
                className="gap-1.5 cursor-pointer mt-1"
              >
                <Plus className="h-4 w-4" />
                Criar primeira Wiki
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedWikis.map((wiki) => {
              const noteCount = noteCountByWiki[wiki.id] ?? 0;
              const coverSrc = wiki.coverImage
                ? resolveThumbnailSrc(wiki.coverImage)
                : null;
              const updatedLabel = new Date(wiki.updatedAt).toLocaleDateString(
                "pt-BR",
              );

              return (
                <Card
                  key={wiki.id}
                  className="group overflow-hidden p-0 flex flex-col justify-between transition-all hover:border-amber-500/50 hover:shadow-md"
                >
                  <Link href={getWikiUrl(wiki.id)} className="block flex-1">
                    <div className="relative h-36 w-full overflow-hidden border-b bg-gradient-to-br from-amber-500/15 via-muted to-card">
                      {coverSrc ? (
                        // biome-ignore lint/performance/noImgElement: Capa aceita URLs arbitrárias
                        <img
                          src={coverSrc}
                          alt={wiki.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-amber-600/40 dark:text-amber-400/35">
                          <BookMarked className="h-12 w-12" />
                        </div>
                      )}
                      <div className="absolute bottom-2 right-2">
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-background/85 backdrop-blur-xs text-[11px] tabular-nums"
                        >
                          <FileText className="h-3 w-3 text-primary" />
                          {noteCount} {noteCount === 1 ? "nota" : "notas"}
                        </Badge>
                      </div>
                    </div>

                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-base flex items-center justify-between gap-2 group-hover:text-primary transition-colors">
                        <span className="truncate">{wiki.title}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </CardTitle>
                      <CardDescription className="text-xs line-clamp-2 min-h-8">
                        {wiki.description || "Sem descrição definida."}
                      </CardDescription>
                    </CardHeader>
                  </Link>

                  <div className="flex items-center justify-between border-t px-4 py-2 text-[11px] text-muted-foreground bg-muted/20">
                    <span>Atualizado em {updatedLabel}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleOpenEdit(wiki)}
                        title="Editar wiki"
                        aria-label={`Editar ${wiki.title}`}
                        className="h-7 w-7 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteWiki(wiki)}
                        title="Excluir wiki"
                        aria-label={`Excluir ${wiki.title}`}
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

      <WikiBookModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        initialWiki={editingWiki}
        onSubmit={handleSubmitModal}
      />
    </div>
  );
}
