"use client";

import { ArrowLeft, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRollTablesStore } from "../data/roll-tables-store";
import { RollTableBuilder } from "./roll-table-builder";

interface TableDetailContentProps {
  id: string;
}

export function TableDetailContent({ id }: TableDetailContentProps) {
  const router = useRouter();
  const table = useRollTablesStore((state) => state.tables[id]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="mx-auto max-w-5xl pt-6">
        <div className="h-96 rounded-xl border bg-muted/40 animate-pulse" />
      </div>
    );
  }

  if (!table) {
    return (
      <div className="mx-auto max-w-xl pt-10">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-3">
            <Table2 className="h-10 w-10 text-muted-foreground/50" />
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">Tabela não encontrada</h1>
              <p className="text-sm text-muted-foreground">
                Esta tabela pode ter sido removida ou o endereço é inválido.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => router.push("/tabelas")}
              className="gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar para Tabelas
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <RollTableBuilder key={table.id} mode="edit" initialTable={table} />;
}
