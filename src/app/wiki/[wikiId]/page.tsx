import { Suspense } from "react";
import { WikiNotesListContent } from "@/modules/wiki/ui/wiki-notes-list-content";

interface WikiDetailPageProps {
  params: Promise<{ wikiId: string }>;
}

export default async function WikiDetailPage({ params }: WikiDetailPageProps) {
  const { wikiId } = await params;

  return (
    <Suspense
      fallback={
        <div className="p-4 text-sm text-muted-foreground">
          Carregando notas da wiki...
        </div>
      }
    >
      <WikiNotesListContent wikiId={decodeURIComponent(wikiId)} />
    </Suspense>
  );
}
