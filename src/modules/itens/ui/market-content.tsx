"use client";

import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/modules/auth/use-auth";
import type { StoreItem } from "@/modules/compendium-v2/data/adapters";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "@/modules/compendium-v2/data/client-fetch";
import { useCompendiumLists } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { CartSidebar } from "@/modules/itens/ui/cart-sidebar";
import { KitsGrid } from "@/modules/itens/ui/kits-grid";
import { CartProvider } from "@/modules/itens/use-cart";
import { Grid } from "./grid";
import { Header } from "./header";
import { TrashGrid } from "./trash-grid";

const SKELETON_KEYS = [
  "skeleton-1",
  "skeleton-2",
  "skeleton-3",
  "skeleton-4",
  "skeleton-5",
  "skeleton-6",
  "skeleton-7",
  "skeleton-8",
  "skeleton-9",
  "skeleton-10",
  "skeleton-11",
  "skeleton-12",
];

interface MarketContentProps {
  items?: StoreItem[];
}

function MarketSkeleton() {
  return (
    <div className="py-4 grid grid-cols lg:grid-cols-2 xl:grid-cols-3 gap-4">
      {SKELETON_KEYS.map((key) => (
        <div key={key} className="h-32 bg-muted rounded animate-pulse" />
      ))}
    </div>
  );
}

function MarketContentInner({ items: initialItems }: MarketContentProps) {
  const { user, initialized } = useAuth();
  const { lists } = useCompendiumLists();
  const [items, setItems] = useState<StoreItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"items" | "kits" | "trash">(
    "items",
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function loadItems() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchCompendiumApi("/api/items");
        const data = await parseCompendiumResponse<StoreItem[]>(
          res,
          "Falha ao carregar itens",
        );
        if (!cancelled) {
          setItems(data);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Erro ao carregar itens",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadItems();
    return () => {
      cancelled = true;
    };
  }, [initialized, user?.uid]);

  return (
    <CartProvider>
      <Header activeView={activeView} onSetView={setActiveView} lists={lists} />
      <div className="flex gap-6 min-h-screen">
        <div className="flex-1 min-w-0">
          {error && (
            <div className="py-4 text-sm text-destructive">{error}</div>
          )}
          {loading ? (
            <MarketSkeleton />
          ) : activeView === "kits" ? (
            <KitsGrid />
          ) : activeView === "trash" ? (
            <TrashGrid items={items} />
          ) : (
            <Grid items={items} itemsPerPage={20} />
          )}
        </div>
        <CartSidebar />
      </div>
    </CartProvider>
  );
}

export function MarketContent({ items }: MarketContentProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="sticky top-2 left-0 right-0 bg-secondary flex items-center justify-between py-2 px-2 border rounded-lg">
            <div className="w-4/12 h-9 bg-muted rounded animate-pulse" />
            <div className="flex items-center gap-4">
              <div className="w-24 h-9 bg-muted rounded animate-pulse" />
              <div className="w-24 h-9 bg-muted rounded animate-pulse" />
              <div className="w-10 h-9 bg-muted rounded animate-pulse" />
            </div>
          </div>
          <MarketSkeleton />
        </div>
      }
    >
      <MarketContentInner items={items} />
    </Suspense>
  );
}
