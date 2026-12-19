import { WikiNoteNewContent } from "@/modules/wiki/ui/wiki-note-new-content";

interface WikiNoteNewPageProps {
  params: Promise<{ wikiId: string }>;
}

export default async function WikiNoteNewPage({
  params,
}: WikiNoteNewPageProps) {
  const { wikiId } = await params;
  return <WikiNoteNewContent wikiId={decodeURIComponent(wikiId)} />;
}
