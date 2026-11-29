"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/modules/auth/use-auth";
import { useCompendiumStore } from "../data/compendium-store";
import { useIsAdmin } from "../data/use-compendium-catalog";
import {
  type CompendiumCategory,
  type CompendiumUpsertInput,
  isCompendiumCategory,
} from "../domain/types";
import { CompendiumForm } from "./compendium-form";
import { CompendiumSyncBadge } from "./compendium-sync-badge";

function CompendiumNewInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, initialized } = useAuth();
  const { isAdmin } = useIsAdmin();
  const [error, setError] = useState<string | null>(null);

  const ensureSyncedForUser = useCompendiumStore(
    (state) => state.ensureSyncedForUser,
  );
  const createEntry = useCompendiumStore((state) => state.createEntry);

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  const initialCategoryParam = searchParams.get("category") ?? "";
  const defaultCategory: CompendiumCategory = isCompendiumCategory(
    initialCategoryParam,
  )
    ? initialCategoryParam
    : "regras";

  const handleCreate = async (value: CompendiumUpsertInput) => {
    setError(null);
    try {
      const created = createEntry(value, { isAdmin });
      toast.success("Item criado localmente — sincronizando em segundo plano.");
      router.push(`/compendium/${created.id}`);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Erro inesperado";
      setError(message);
    }
  };

  return (
    <div className="space-y-4">
      <header className="rounded-lg border bg-secondary p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <SidebarTrigger variant="outline" size="lg" className="p-4" />
            <div>
              <h1 className="text-xl font-semibold">Novo item do compendium</h1>
              <p className="text-sm text-muted-foreground">
                Escolha a categoria, preencha os campos específicos e salve.
              </p>
            </div>
          </div>
          <CompendiumSyncBadge />
        </div>
      </header>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-lg border bg-card p-4">
        <CompendiumForm
          initialCategory={defaultCategory}
          isAdmin={isAdmin}
          submitLabel="Salvar"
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
