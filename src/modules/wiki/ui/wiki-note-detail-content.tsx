"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Check,
  Copy,
  FileText,
  Link2,
  Pencil,
  Tag,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { RichMarkdown } from "@/components/rich-markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import { getBacklinksForWikiNote, useWikiStore } from "../data/wiki-store";
import {
  buildWikiNoteMarkdownLink,
  extractMarkdownExcerpt,
  getWikiNoteUrl,
  getWikiUrl,
  WIKI_NOTE_CATEGORY_LABELS,
} from "../domain/types";
import { WikiNoteForm } from "./wiki-note-form";

interface WikiNoteDetailContentProps {
  wikiId: string;
  noteId: string;
}

export function WikiNoteDetailContent({
  wikiId,
  noteId,
}: WikiNoteDetailContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const startInEdit = searchParams.get("edit") === "1";

  const wiki = useWikiStore((state) => state.wikis[wikiId]);
  const notesMap = useWikiStore((state) => state.notes);
  const note = notesMap[noteId];
  const updateNote = useWikiStore((state) => state.updateNote);
  const deleteNote = useWikiStore((state) => state.deleteNote);

  const [mounted, setMounted] = useState(false);
  const [isEditing, setIsEditing] = useState(startInEdit);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setIsEditing(startInEdit);
  }, [startInEdit]);

  const wikiNotes = useMemo(
    () =>
      mounted ? Object.values(notesMap).filter((n) => n.wikiId === wikiId) : [],
    [mounted, notesMap, wikiId],
  );

  const backlinks = useMemo(
    () =>
      mounted && note ? getBacklinksForWikiNote(notesMap, wikiId, note.id) : [],
    [mounted, notesMap, wikiId, note],
  );

  const handleCopyReference = async () => {
    if (!note) return;
    const markdownLink = buildWikiNoteMarkdownLink(wikiId, note);
    try {
      await navigator.clipboard.writeText(markdownLink);
      setCopied(true);
      toast.success("Referência Markdown copiada!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Não foi possível copiar a referência.");
    }
  };

  const handleDelete = () => {
    if (!note) return;
    if (!window.confirm(`Excluir a nota "${note.title}"?`)) return;
    deleteNote(note.id);
    toast.success(`Nota "${note.title}" excluída.`);
    router.push(getWikiUrl(wikiId));
  };

  if (!mounted) {
    return (
      <div className="space-y-4 pt-2 max-w-5xl mx-auto">
        <div className="h-14 rounded-xl border bg-muted/50 animate-pulse" />
        <div className="h-72 rounded-xl border bg-muted/50 animate-pulse" />
      </div>
    );
  }

  if (!wiki || !note || note.wikiId !== wikiId) {
    return (
      <div className="pt-6 max-w-2xl mx-auto text-center">
        <Card>
          <CardContent className="py-12 space-y-4">
            <FileText className="h-10 w-10 text-muted-foreground mx-auto" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold">Nota não encontrada</h1>
              <p className="text-sm text-muted-foreground">
                Esta nota pode ter sido excluída ou o endereço está incorreto.
              </p>
            </div>
            <Button asChild className="cursor-pointer">
              <Link href={wiki ? getWikiUrl(wiki.id) : "/wiki"}>
                {wiki ? `Voltar para ${wiki.title}` : "Voltar para Wikis"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const thumbSrc = note.image ? resolveThumbnailSrc(note.image) : null;
  const updatedLabel = new Date(note.updatedAt).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  if (isEditing) {
    return (
      <div className="space-y-4 pt-2 pb-12 max-w-5xl mx-auto">
        <header className="page-header-bar p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SidebarTrigger
              variant="outline"
              size="lg"
              className="p-4 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold truncate">
                Editar nota
              </h1>
              <p className="text-xs text-muted-foreground truncate">
                {wiki.title} · {note.title}
              </p>
            </div>
          </div>
        </header>

        <Card className="p-4 sm:p-6">
          <WikiNoteForm
            wikiId={wiki.id}
            wikiNotes={wikiNotes}
            initialNote={note}
            submitLabel="Salvar alterações"
            onCancel={() => {
              setIsEditing(false);
              if (startInEdit) {
                router.replace(getWikiNoteUrl(wiki.id, note.id));
              }
            }}
            onDelete={handleDelete}
            onSubmit={(input) => {
              updateNote(note.id, input);
              toast.success("Nota atualizada!");
              setIsEditing(false);
              if (startInEdit) {
                router.replace(getWikiNoteUrl(wiki.id, note.id));
              }
            }}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-2 pb-14 max-w-5xl mx-auto">
      {/* Barra superior */}
      <header className="sticky top-2 z-10 page-header-bar p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />
          <Button
            asChild
            variant="outline"
            size="sm"
            className="gap-1.5 cursor-pointer shrink-0"
          >
            <Link href={getWikiUrl(wiki.id)}>
              <ArrowLeft className="h-4 w-4" />
              <span className="max-w-36 sm:max-w-56 truncate">
                {wiki.title}
              </span>
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyReference()}
            title="Copiar link Markdown para colar em outras notas"
            className="gap-1.5 cursor-pointer"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {copied ? "Copiado" : "Copiar link"}
            </span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setIsEditing(true)}
            className="gap-1.5 cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            <span>Editar</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={handleDelete}
            title="Excluir nota"
            aria-label="Excluir nota"
            className="text-destructive hover:text-destructive cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Cabeçalho da nota */}
      <Card className="overflow-hidden p-0">
        {thumbSrc && (
          <div className="relative max-h-72 w-full overflow-hidden border-b bg-muted flex items-center justify-center">
            {/* biome-ignore lint/performance/noImgElement: Imagem da nota suporta URLs arbitrárias */}
            <img
              src={thumbSrc}
              alt={note.title}
              className="max-h-72 w-full object-cover"
            />
          </div>
        )}

        <CardHeader className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Link
              href={getWikiUrl(wiki.id)}
              className="inline-flex items-center gap-1 hover:text-primary transition-colors"
            >
              <BookMarked className="h-3.5 w-3.5" />
              {wiki.title}
            </Link>
            <span>·</span>
            <Badge variant="secondary" className="text-[11px]">
              {WIKI_NOTE_CATEGORY_LABELS[note.category]}
            </Badge>
            <span>·</span>
            <span>Atualizado em {updatedLabel}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
            {note.title}
          </h1>

          {note.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Tag className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              {note.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`${getWikiUrl(wiki.id)}?tag=${encodeURIComponent(tag)}`}
                >
                  <Badge
                    variant="outline"
                    className="text-xs hover:border-amber-500/50 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    #{tag}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardHeader>

        <CardContent className="p-5 sm:p-6 pt-0 border-t">
          <div className="pt-5">
            {note.content.trim() ? (
              <RichMarkdown content={note.content} />
            ) : (
              <div className="text-center py-8 space-y-2">
                <p className="text-sm text-muted-foreground italic">
                  Esta nota ainda não possui conteúdo.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="gap-1.5 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Começar a escrever
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Backlinks (Referenciado por) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="h-4 w-4 text-primary" />
            Referenciado por
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {backlinks.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {backlinks.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma outra nota desta wiki referencia esta página ainda. Digite{" "}
              <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
                @
              </kbd>{" "}
              em outra nota para criar um vínculo.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {backlinks.map((refNote) => (
                <Link
                  key={refNote.id}
                  href={getWikiNoteUrl(wiki.id, refNote.id)}
                  className="group flex items-start justify-between gap-2 rounded-lg border bg-background/70 p-3 hover:border-amber-500/50 hover:bg-accent/50 transition-all"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                        {refNote.title}
                      </span>
                      <Badge
                        variant="secondary"
                        className="text-[10px] shrink-0"
                      >
                        {WIKI_NOTE_CATEGORY_LABELS[refNote.category]}
                      </Badge>
                    </div>
                    {refNote.content && (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {extractMarkdownExcerpt(refNote.content, 90)}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
