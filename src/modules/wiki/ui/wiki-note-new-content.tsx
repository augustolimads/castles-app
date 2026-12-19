"use client";

import { ArrowLeft, BookMarked, FilePlus2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useWikiStore } from "../data/wiki-store";
import { getWikiNoteUrl, getWikiUrl } from "../domain/types";
import { WikiNoteForm } from "./wiki-note-form";

interface WikiNoteNewContentProps {
  wikiId: string;
}

export function WikiNoteNewContent({ wikiId }: WikiNoteNewContentProps) {
  const router = useRouter();
  const wiki = useWikiStore((state) => state.wikis[wikiId]);
  const notesMap = useWikiStore((state) => state.notes);
  const createNote = useWikiStore((state) => state.createNote);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const wikiNotes = useMemo(
    () =>
      mounted ? Object.values(notesMap).filter((n) => n.wikiId === wikiId) : [],
    [mounted, notesMap, wikiId],
  );

  if (!mounted) {
    return (
      <div className="p-4 text-sm text-muted-foreground">Carregando...</div>
    );
  }

  if (!wiki) {
    return (
      <div className="pt-6 max-w-2xl mx-auto text-center">
        <Card>
          <CardContent className="py-12 space-y-4">
            <BookMarked className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="font-semibold">Wiki não encontrada</p>
            <Button asChild className="cursor-pointer">
              <Link href="/wiki">Voltar para Wikis</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2 pb-12 max-w-5xl mx-auto">
      <header className="page-header-bar p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />
          <Button
            asChild
            variant="outline"
            size="icon"
            title={`Voltar para ${wiki.title}`}
            className="shrink-0 cursor-pointer"
          >
            <Link href={getWikiUrl(wiki.id)}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2 truncate">
              <FilePlus2 className="h-5 w-5 text-primary shrink-0" />
              Nova nota em {wiki.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              Escreva em Markdown e digite @ para vincular outras notas desta
              campanha.
            </p>
          </div>
        </div>
      </header>

      <Card className="p-4 sm:p-6">
        <WikiNoteForm
          wikiId={wiki.id}
          wikiNotes={wikiNotes}
          submitLabel="Criar nota"
          onCancel={() => router.push(getWikiUrl(wiki.id))}
          onSubmit={(input) => {
            const created = createNote(wiki.id, input);
            if (!created) {
              toast.error("Não foi possível criar a nota.");
              return;
            }
            toast.success(`Nota "${created.title}" criada!`);
            router.push(getWikiNoteUrl(wiki.id, created.id));
          }}
        />
      </Card>
    </div>
  );
}
