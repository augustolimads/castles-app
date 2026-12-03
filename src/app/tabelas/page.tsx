import { Suspense } from "react";
import { TablesListContent } from "@/modules/tabelas/ui/tables-list-content";

export default function TabelasPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-4 space-y-4">
          <div className="h-14 rounded-lg border bg-muted/40 animate-pulse" />
          <div className="h-64 rounded-lg border bg-muted/40 animate-pulse" />
        </div>
      }
    >
      <TablesListContent />
    </Suspense>
  );
}
