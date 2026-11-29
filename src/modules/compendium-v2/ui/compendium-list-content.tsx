"use client";

import { Coins, ListFilter, Scale, Shield, Tag } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { formatNumber } from "@/lib/utils";
import { useAuth } from "@/modules/auth/use-auth";
import {
  fetchCompendiumApi,
  parseCompendiumResponse,
} from "../data/client-fetch";
import type { CompendiumListSort } from "../data/repository";
import {
  COMPENDIUM_CATEGORIES,
  COMPENDIUM_CATEGORY_LABELS,
  type CompendiumListItem,
  type CompendiumListResponse,
  type ListEntity,
  parseTagsInput,
} from "../domain/types";
import { CompendiumTable } from "./compendium-table";
import { FiltersModal } from "./filters-modal";
import { Header } from "./header";

export function CompendiumListContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user, initialized } = useAuth();

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [items, setItems] = useState<CompendiumListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageInfo, setPageInfo] = useState({
    page: 1,
    perPage: 50,
    total: 0,
    totalPages: 1,
  });

  const page = Number.parseInt(searchParams.get("page") ?? "1", 10) || 1;
  const search = searchParams.get("search") ?? "";
  const category = searchParams.get("category") ?? "";
  const tags = searchParams.get("tags") ?? "";
  const scope = searchParams.get("scope") ?? "";
  const dmScreenOnly = searchParams.get("dmScreen") === "true";
  const sort =
    (searchParams.get("sort") as CompendiumListSort | null) ?? "name_asc";

  const [pendingCategory, setPendingCategory] = useState(category || "all");
  const [pendingTagsInput, setPendingTagsInput] = useState(tags);
  const [pendingScope, setPendingScope] = useState(scope || "all");
  const [pendingDmScreen, setPendingDmScreen] = useState(dmScreenOnly);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("perPage", "50");

    if (search.trim()) params.set("search", search.trim());
    if (category.trim()) params.set("category", category.trim());
    if (tags.trim()) params.set("tags", tags.trim());
    if (scope === "global" || scope === "user") params.set("scope", scope);
    if (dmScreenOnly) params.set("dmScreen", "true");
    if (sort !== "name_asc") params.set("sort", sort);

    return params.toString();
  }, [page, search, category, sort, tags, scope, dmScreenOnly]);

  const updateSearchParams = useCallback(
    (updates: {
      search?: string;
      category?: string;
      tags?: string;
      scope?: string;
      dmScreen?: boolean;
      sort?: CompendiumListSort;
      page?: number;
    }) => {
      const params = new URLSearchParams(searchParams.toString());

      if (updates.search !== undefined) {
        if (updates.search.trim()) params.set("search", updates.search.trim());
        else params.delete("search");
      }

      if (updates.category !== undefined) {
        if (updates.category.trim())
          params.set("category", updates.category.trim());
        else params.delete("category");
      }

      if (updates.tags !== undefined) {
        if (updates.tags.trim()) params.set("tags", updates.tags.trim());
        else params.delete("tags");
      }

      if (updates.scope !== undefined) {
        if (updates.scope === "global" || updates.scope === "user") {
          params.set("scope", updates.scope);
        } else {
          params.delete("scope");
        }
      }

      if (updates.dmScreen !== undefined) {
        if (updates.dmScreen) params.set("dmScreen", "true");
        else params.delete("dmScreen");
      }

      if (updates.page !== undefined) {
        if (updates.page <= 1) params.delete("page");
        else params.set("page", String(updates.page));
      }

      if (updates.sort !== undefined) {
        if (updates.sort === "name_asc") params.delete("sort");
        else params.set("sort", updates.sort);
      }

      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    setPendingCategory(category || "all");
    setPendingTagsInput(tags);
    setPendingScope(scope || "all");
    setPendingDmScreen(dmScreenOnly);
  }, [category, tags, scope, dmScreenOnly]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Recarregar quando o usuário loga/desloga
  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetchCompendiumApi(
          `/api/compendium-v2?${queryString}`,
        );
        const payload = await parseCompendiumResponse<CompendiumListResponse>(
          response,
          "Falha ao carregar compendium",
        );

        if (!cancelled) {
          setItems(payload.items);
          setPageInfo({
            page: payload.page,
            perPage: payload.perPage,
            total: payload.total,
            totalPages: payload.totalPages,
          });
        }
      } catch (cause) {
        if (!cancelled) {
          const message =
            cause instanceof Error ? cause.message : "Falha inesperada";
          setError(message);
          setItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [queryString, initialized, user?.uid]);

  const handleApplyFilters = () => {
    updateSearchParams({
      category: pendingCategory === "all" ? "" : pendingCategory,
      tags: parseTagsInput(pendingTagsInput).join(","),
      scope: pendingScope === "all" ? "" : pendingScope,
      dmScreen: pendingDmScreen,
      page: 1,
    });
    setIsFiltersOpen(false);
  };

  const handleClearFilters = () => {
    setPendingCategory("all");
    setPendingTagsInput("");
    setPendingScope("all");
    setPendingDmScreen(false);
    updateSearchParams({
      category: "",
      tags: "",
      scope: "",
      dmScreen: false,
      page: 1,
    });
    setIsFiltersOpen(false);
  };

  const startIndex =
    pageInfo.total === 0 ? 0 : (pageInfo.page - 1) * pageInfo.perPage + 1;
  const endIndex = Math.min(pageInfo.page * pageInfo.perPage, pageInfo.total);

  const isListsView = category === "listas";

  return (
    <div className="space-y-4">
      <Header
        search={search}
        onSearchChange={(value) =>
          updateSearchParams({ search: value, page: 1 })
        }
        onOpenFilters={() => setIsFiltersOpen(true)}
        onCreate={() =>
          router.push(
            category
              ? `/compendium/new?category=${encodeURIComponent(category)}`
              : "/compendium/new",
          )
        }
        canCreate={Boolean(user)}
      />

      {/* Abas rápidas de categorias */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={category === "" ? "default" : "outline"}
          onClick={() => updateSearchParams({ category: "", page: 1 })}
        >
          Todas
        </Button>
        {COMPENDIUM_CATEGORIES.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={category === cat ? "default" : "outline"}
            onClick={() => updateSearchParams({ category: cat, page: 1 })}
          >
            {COMPENDIUM_CATEGORY_LABELS[cat]}
          </Button>
        ))}
      </div>

      {!user && initialized && (
        <div className="rounded-lg border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          Visualizando catálogo global. Faça login para criar seus próprios
          itens ou modificar itens existentes.
        </div>
      )}

      <FiltersModal
        open={isFiltersOpen}
        onOpenChange={setIsFiltersOpen}
        category={pendingCategory}
        tagsInput={pendingTagsInput}
        scope={pendingScope}
        dmScreenOnly={pendingDmScreen}
        onCategoryChange={setPendingCategory}
        onTagsInputChange={setPendingTagsInput}
        onScopeChange={setPendingScope}
        onDmScreenOnlyChange={setPendingDmScreen}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
      />

      {loading && (
        <div className="text-sm text-muted-foreground">
          Carregando compendium...
        </div>
      )}
      {error && <div className="text-sm text-destructive">{error}</div>}

      {!loading && !error && (
        <>
          {isListsView ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items
                .filter(
                  (
                    item,
                  ): item is ListEntity & {
                    listStats?: CompendiumListItem["listStats"];
                  } => item.category === "listas",
                )
                .map((list) => {
                  const stats = list.listStats ?? {
                    totalEv: 0,
                    totalGold: 0,
                    totalItems: 0,
                  };
                  return (
                    <Card
                      key={list.id}
                      className="cursor-pointer transition hover:border-primary/60 hover:shadow-sm"
                      onClick={() => router.push(`/compendium/${list.id}`)}
                    >
                      <CardHeader className="pb-3 bg-accent/40 border-b">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <CardTitle className="text-lg flex flex-wrap items-center gap-2">
                              <ListFilter className="h-4 w-4 text-primary" />
                              <span>{list.name}</span>
                              {list.isModified && (
                                <Badge variant="secondary" className="text-xs">
                                  (modificado)
                                </Badge>
                              )}
                              {list.dmScreen && (
                                <Badge variant="outline" className="text-xs">
                                  <Shield className="h-3 w-3 mr-1" />
                                  Escudo
                                </Badge>
                              )}
                            </CardTitle>
                            {list.shortDescription && (
                              <CardDescription>
                                {list.shortDescription}
                              </CardDescription>
                            )}
                          </div>
                          <Badge variant="outline" className="gap-1 shrink-0">
                            <Tag className="h-3 w-3" />
                            {list.listTag}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <div className="flex flex-wrap gap-4 text-sm">
                          <div className="flex items-center gap-1">
                            <Scale className="w-4 h-4 text-muted-foreground" />
                            <span className="font-medium">
                              {formatNumber(stats.totalEv)}
                            </span>
                            <span className="text-muted-foreground">EV</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Coins className="w-4 h-4 text-yellow-600" />
                            <span className="font-medium">
                              {formatNumber(stats.totalGold)}
                            </span>
                            <span className="text-muted-foreground">PO</span>
                          </div>
                          <div className="text-muted-foreground">
                            {stats.totalItems}{" "}
                            {stats.totalItems === 1 ? "item" : "itens"}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          ) : (
            <CompendiumTable
              items={items}
              canEdit={Boolean(user)}
              onOpenItem={(id) => router.push(`/compendium/${id}`)}
              onEditItem={(id) => router.push(`/compendium/${id}?edit=1`)}
              sort={sort}
              onSortChange={(nextSort) =>
                updateSearchParams({ sort: nextSort, page: 1 })
              }
            />
          )}

          {items.length === 0 && (
            <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Nenhum registro encontrado.
            </div>
          )}

          {pageInfo.totalPages > 1 && (
            <Pagination
              currentPage={pageInfo.page}
              totalPages={pageInfo.totalPages}
              totalItems={pageInfo.total}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={(nextPage) =>
                updateSearchParams({ page: nextPage })
              }
              onNext={() => updateSearchParams({ page: pageInfo.page + 1 })}
              onPrevious={() => updateSearchParams({ page: pageInfo.page - 1 })}
              hasNextPage={pageInfo.page < pageInfo.totalPages}
              hasPreviousPage={pageInfo.page > 1}
            />
          )}
        </>
      )}
    </div>
  );
}
