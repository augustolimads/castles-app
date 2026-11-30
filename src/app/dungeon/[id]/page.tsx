import { DungeonEditor } from "@/modules/dungeon/ui/dungeon-editor";

interface DungeonDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function DungeonDetailPage({
  params,
}: DungeonDetailPageProps) {
  const { id } = await params;
  return <DungeonEditor id={id} />;
}
