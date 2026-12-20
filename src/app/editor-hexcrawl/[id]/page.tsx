import { HexcrawlEditor } from "@/modules/hexcrawl/ui/hexcrawl-editor";

interface HexcrawlDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function HexcrawlDetailPage({
  params,
}: HexcrawlDetailPageProps) {
  const { id } = await params;
  return <HexcrawlEditor mapId={decodeURIComponent(id)} />;
}
