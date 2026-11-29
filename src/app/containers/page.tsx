"use client";

import { ContainersContent } from "@/modules/containers/ui/containers-content";
import { useItems } from "@/modules/itens/use-items";

function ContainersPage() {
  const { items, loading } = useItems();

  if (loading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Carregando itens do compendium...
      </div>
    );
  }

  return (
    <div>
      <ContainersContent items={items} />
    </div>
  );
}

export default ContainersPage;
