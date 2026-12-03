import { TableDetailContent } from "@/modules/tabelas/ui/table-detail-content";

interface TabelaDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TabelaDetailPage({
  params,
}: TabelaDetailPageProps) {
  const { id } = await params;
  return <TableDetailContent id={id} />;
}
