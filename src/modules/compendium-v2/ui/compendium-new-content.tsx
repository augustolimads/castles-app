"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "../data/client-fetch";
import { useIsAdmin } from "../data/use-compendium-catalog";
import {
  type CompendiumCategory,
  type CompendiumEntity,
  type CompendiumUpsertInput,
  isCompendiumCategory,
} from "../domain/types";
import { CompendiumForm } from "./compendium-form";

function CompendiumNewInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdmin } = useIsAdmin();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialCategoryParam = searchParams.get("category") ?? "";
  const defaultCategory: CompendiumCategory = isCompendiumCategory(
    initialCategoryParam,
  )
    ? initialCategoryParam
    : "regras";

  const handleCreate = async (value: CompendiumUpsertInput) => {
    setSaving(true);
    setError(null);

    try {
      const response = await fetchCompendiumApi("/api/compendium-v2", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(value),
      });

      const payload = await parseCompendiumResponse<CompendiumEntity>(
        response,
        "Falha ao criar item",
      );

      if (!payload.id) {
        throw new Error("Falha ao criar item");
      }

      router.push(`/compendium/${payload.id}`);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Erro inesperado";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="rounded-lg border bg-secondary p-4">
        <div className="flex items-start gap-3">
          <SidebarTrigger variant="outline" size="lg" className="p-4" />
          <div>
            <h1 className="text-xl font-semibold">Novo item do compendium</h1>
            <p className="text-sm text-muted-foreground">
              Escolha a categoria, preencha os campos específicos e salve.
            </p>
          </div>
        </div>
      </header>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-lg border bg-card p-4">
        <CompendiumForm
          initialCategory={defaultCategory}
          isAdmin={isAdmin}
          submitLabel={saving ? "Salvando..." : "Salvar"}
          loading={saving}
          onCancel={() => router.push("/compendium")}
          onSubmit={handleCreate}
        />
      </div>
    </div>
  );
}

export function CompendiumNewContent() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">Carregando...</div>
      }
    >
      <CompendiumNewInner />
    </Suspense>
  );
}
