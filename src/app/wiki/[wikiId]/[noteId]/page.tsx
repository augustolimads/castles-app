import { Suspense } from "react";
import { WikiNoteDetailContent } from "@/modules/wiki/ui/wiki-note-detail-content";

interface WikiNoteDetailPageProps {
  params: Promise<{ wikiId: string; noteId: string }>;
}

export default async function WikiNoteDetailPage({
  params,
}: WikiNoteDetailPageProps) {
  const { wikiId, noteId } = await params;

  return (
    <Suspense
      fallback={
        <div className="p-4 text-sm text-muted-foreground">
          Carregando nota...
        </div>
      }
    >
      <WikiNoteDetailContent
        wikiId={decodeURIComponent(wikiId)}
        noteId={decodeURIComponent(noteId)}
      />
    </Suspense>
  );
}
