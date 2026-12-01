"use client";

import {
  Check,
  Folder,
  FolderOpen,
  Images,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  buildNewIconPath,
  formatIconFileName,
  getCategoryLabel,
  getSubcategoryLabel,
  type NewIconsCatalog,
} from "@/lib/new-icons";
import { cn } from "@/lib/utils";

const PAGE_BATCH_SIZE = 160;
const ALL_KEY = "__all__";

let cachedCatalog: NewIconsCatalog | null = null;
let inflightCatalogPromise: Promise<NewIconsCatalog> | null = null;

async function fetchNewIconsCatalog(): Promise<NewIconsCatalog> {
  if (cachedCatalog) return cachedCatalog;
  if (!inflightCatalogPromise) {
    inflightCatalogPromise = fetch("/api/new-icons")
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Erro ao carregar ícones (${res.status})`);
        }
        const data = (await res.json()) as NewIconsCatalog;
        cachedCatalog = data;
        return data;
      })
      .finally(() => {
        inflightCatalogPromise = null;
      });
  }
  return inflightCatalogPromise;
}

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extractCategoryFromPath(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/new-icons/")) return null;
  const rest = trimmed.slice("/new-icons/".length);
  const firstSlash = rest.indexOf("/");
  if (firstSlash === -1) return "";
  return rest.slice(0, firstSlash);
}

interface GalleryIconItem {
  path: string;
  file: string;
  displayName: string;
  category: string;
  subcategory: string;
}

interface GalleryGroup {
  key: string;
  category: string;
  subcategory: string;
  title: string;
  folderPath: string;
  totalInGroup: number;
  items: GalleryIconItem[];
}

export interface IconGalleryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value?: string;
  onSelect: (iconPath: string) => void;
  title?: string;
}

export function IconGalleryModal({
  open,
  onOpenChange,
  value,
  onSelect,
  title = "Galeria de Ícones",
}: IconGalleryModalProps) {
  const [catalog, setCatalog] = useState<NewIconsCatalog | null>(cachedCatalog);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_KEY);
  const [selectedSubcategory, setSelectedSubcategory] =
    useState<string>(ALL_KEY);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH_SIZE);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const hasInitializedForOpenRef = useRef(false);

  const loadCatalog = useCallback(async () => {
    if (cachedCatalog) {
      setCatalog(cachedCatalog);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNewIconsCatalog();
      setCatalog(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar a galeria de ícones.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadCatalog();
    } else {
      hasInitializedForOpenRef.current = false;
    }
  }, [open, loadCatalog]);

  useEffect(() => {
    if (!open || !catalog || hasInitializedForOpenRef.current) return;
    hasInitializedForOpenRef.current = true;

    const initialCat = extractCategoryFromPath(value);
    if (
      initialCat !== null &&
      catalog.categories.some((cat) => cat.name === initialCat)
    ) {
      setSelectedCategory(initialCat);
    } else {
      setSelectedCategory(ALL_KEY);
    }
    setSelectedSubcategory(ALL_KEY);
    setSearchQuery("");
    setVisibleLimit(PAGE_BATCH_SIZE);
  }, [open, catalog, value]);

  const activeCategoryObj = useMemo(() => {
    if (!catalog || selectedCategory === ALL_KEY) return null;
    return (
      catalog.categories.find((cat) => cat.name === selectedCategory) ?? null
    );
  }, [catalog, selectedCategory]);

  const normalizedQuery = useMemo(
    () => normalizeSearch(searchQuery.trim()),
    [searchQuery],
  );

  const { groups, totalMatchingCount } = useMemo(() => {
    if (!catalog) {
      return { groups: [] as GalleryGroup[], totalMatchingCount: 0 };
    }

    const tokens = normalizedQuery ? normalizedQuery.split(/\s+/) : [];
    const targetCategories =
      selectedCategory === ALL_KEY
        ? catalog.categories
        : catalog.categories.filter((cat) => cat.name === selectedCategory);

    const nextGroups: GalleryGroup[] = [];
    let total = 0;

    for (const cat of targetCategories) {
      const catLabel = getCategoryLabel(cat.name);
      const targetSubcategories =
        selectedCategory !== ALL_KEY && selectedSubcategory !== ALL_KEY
          ? cat.subcategories.filter((sub) => sub.name === selectedSubcategory)
          : cat.subcategories;

      for (const sub of targetSubcategories) {
        const subLabel = getSubcategoryLabel(sub.name, cat.name);
        const folderHaystack = normalizeSearch(
          `${cat.name} ${catLabel} ${sub.name} ${subLabel}`,
        );

        const matchedItems: GalleryIconItem[] = [];
        for (const file of sub.files) {
          const displayName = formatIconFileName(file);
          if (tokens.length > 0) {
            const fullHaystack = `${folderHaystack} ${normalizeSearch(displayName)} ${normalizeSearch(file)}`;
            const allTokensMatch = tokens.every((token) =>
              fullHaystack.includes(token),
            );
            if (!allTokensMatch) continue;
          }

          matchedItems.push({
            path: buildNewIconPath(cat.name, sub.name, file),
            file,
            displayName,
            category: cat.name,
            subcategory: sub.name,
          });
        }

        if (matchedItems.length > 0) {
          total += matchedItems.length;
          const folderPath = [cat.name, sub.name].filter(Boolean).join("/");
          const groupTitle = sub.name ? `${catLabel} / ${subLabel}` : catLabel;

          nextGroups.push({
            key: `${cat.name}::${sub.name}`,
            category: cat.name,
            subcategory: sub.name,
            title: groupTitle,
            folderPath,
            totalInGroup: matchedItems.length,
            items: matchedItems,
          });
        }
      }
    }

    return { groups: nextGroups, totalMatchingCount: total };
  }, [catalog, selectedCategory, selectedSubcategory, normalizedQuery]);

  const { visibleGroups, renderedCount } = useMemo(() => {
    const sliced: GalleryGroup[] = [];
    let count = 0;

    for (const group of groups) {
      const remaining = visibleLimit - count;
      if (remaining <= 0) break;

      if (group.items.length <= remaining) {
        sliced.push(group);
        count += group.items.length;
      } else {
        sliced.push({
          ...group,
          items: group.items.slice(0, remaining),
        });
        count += remaining;
        break;
      }
    }

    return { visibleGroups: sliced, renderedCount: count };
  }, [groups, visibleLimit]);

  const hasMore = renderedCount < totalMatchingCount;

  const resetScrollAndBatch = useCallback(() => {
    setVisibleLimit(PAGE_BATCH_SIZE);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, []);

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setSelectedSubcategory(ALL_KEY);
    resetScrollAndBatch();
  };

  const handleSelectSubcategory = (subcategoryName: string) => {
    setSelectedSubcategory(subcategoryName);
    resetScrollAndBatch();
  };

  const handleSearchChange = (nextValue: string) => {
    setSearchQuery(nextValue);
    resetScrollAndBatch();
  };

  useEffect(() => {
    if (!open || !hasMore) return;
    const sentinel = loadMoreRef.current;
    const root = scrollContainerRef.current;
    if (!sentinel || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE);
        }
      },
      { root, rootMargin: "320px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, hasMore]);

  const normalizedValue = value?.trim() ?? "";
  const footerPreviewSrc =
    normalizedValue.startsWith("/") ||
    normalizedValue.startsWith("http://") ||
    normalizedValue.startsWith("https://")
      ? normalizedValue
      : null;

  const handleChooseIcon = (iconPath: string) => {
    onSelect(iconPath);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[85vh] max-h-[85vh] w-full max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="shrink-0 border-b px-5 py-4">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Images className="h-5 w-5 text-primary" />
            <DialogTitle>{title}</DialogTitle>
            {catalog && (
              <Badge variant="secondary" className="text-xs font-normal">
                {catalog.totalCount.toLocaleString("pt-BR")} ícones
              </Badge>
            )}
          </div>
          <DialogDescription>
            Navegue pelas categorias de pastas em <code>/new-icons</code> ou
            busque pelo nome do ícone.
          </DialogDescription>

          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Buscar por nome do ícone ou pasta (ex: sword, potion, shield, magia...)"
              className="pr-9 pl-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin" />
            <p className="text-sm">Carregando galeria de ícones...</p>
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                cachedCatalog = null;
                void loadCatalog();
              }}
            >
              Tentar novamente
            </Button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
            {/* Mobile category tabs */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b bg-muted/20 px-4 py-2.5 md:hidden">
              <Button
                type="button"
                size="sm"
                variant={selectedCategory === ALL_KEY ? "default" : "outline"}
                onClick={() => handleSelectCategory(ALL_KEY)}
                className="h-8 shrink-0 gap-1.5 text-xs"
              >
                Todas
                <span className="opacity-75">({catalog?.totalCount ?? 0})</span>
              </Button>
              {catalog?.categories.map((cat) => {
                const active = selectedCategory === cat.name;
                return (
                  <Button
                    key={cat.name || "__root__"}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => handleSelectCategory(cat.name)}
                    className="h-8 shrink-0 gap-1.5 text-xs"
                  >
                    {getCategoryLabel(cat.name)}
                    <span className="opacity-75">({cat.count})</span>
                  </Button>
                );
              })}
            </div>

            {/* Desktop category sidebar */}
            <aside className="hidden w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r bg-muted/20 p-2 md:flex">
              <button
                type="button"
                onClick={() => handleSelectCategory(ALL_KEY)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                  selectedCategory === ALL_KEY
                    ? "bg-primary text-primary-foreground font-medium"
                    : "hover:bg-accent hover:text-accent-foreground",
                )}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  {selectedCategory === ALL_KEY ? (
                    <FolderOpen className="h-4 w-4 shrink-0" />
                  ) : (
                    <Folder className="h-4 w-4 shrink-0 opacity-70" />
                  )}
                  <span className="truncate">Todas as pastas</span>
                </span>
                <span
                  className={cn(
                    "ml-2 shrink-0 text-xs",
                    selectedCategory === ALL_KEY
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {catalog?.totalCount ?? 0}
                </span>
              </button>

              <div className="my-1 border-t" />

              {catalog?.categories.map((cat) => {
                const active = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name || "__root__"}
                    type="button"
                    onClick={() => handleSelectCategory(cat.name)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                      active
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {active ? (
                        <FolderOpen className="h-4 w-4 shrink-0" />
                      ) : (
                        <Folder className="h-4 w-4 shrink-0 opacity-70" />
                      )}
                      <span className="truncate">
                        {getCategoryLabel(cat.name)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "ml-2 shrink-0 text-xs",
                        active
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </aside>

            {/* Right pane: subcategories + grid */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              {activeCategoryObj &&
                activeCategoryObj.subcategories.length > 1 && (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b bg-background px-4 py-2.5 max-h-28 overflow-y-auto">
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        selectedSubcategory === ALL_KEY ? "default" : "outline"
                      }
                      onClick={() => handleSelectSubcategory(ALL_KEY)}
                      className="h-7 px-2.5 text-xs"
                    >
                      Todas ({activeCategoryObj.count})
                    </Button>
                    {activeCategoryObj.subcategories.map((sub) => {
                      const active = selectedSubcategory === sub.name;
                      return (
                        <Button
                          key={sub.name || "__direct__"}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          onClick={() => handleSelectSubcategory(sub.name)}
                          className="h-7 px-2.5 text-xs"
                        >
                          {getSubcategoryLabel(
                            sub.name,
                            activeCategoryObj.name,
                          )}{" "}
                          <span className="opacity-75">
                            ({sub.files.length})
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                )}

              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto p-4"
              >
                {visibleGroups.length === 0 ? (
                  <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                    <Images className="h-8 w-8 opacity-40" />
                    <p className="text-sm font-medium">
                      Nenhum ícone encontrado
                    </p>
                    {searchQuery && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleSearchChange("")}
                      >
                        Limpar filtro de busca
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {visibleGroups.map((group) => (
                      <section key={group.key} className="space-y-2.5">
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-md border bg-background/95 px-3 py-1.5 backdrop-blur-xs">
                          <div className="flex min-w-0 items-center gap-2">
                            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <h3 className="truncate text-xs font-semibold sm:text-sm">
                              {group.title}
                            </h3>
                            {group.folderPath && (
                              <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:inline">
                                /{group.folderPath}
                              </span>
                            )}
                          </div>
                          <Badge
                            variant="secondary"
                            className="shrink-0 text-[11px] font-normal"
                          >
                            {group.totalInGroup}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-6 lg:grid-cols-8">
                          {group.items.map((item) => {
                            const isSelected = normalizedValue === item.path;
                            return (
                              <button
                                key={item.path}
                                type="button"
                                onClick={() => handleChooseIcon(item.path)}
                                title={`${item.displayName}\n${item.path}`}
                                className={cn(
                                  "group relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border bg-card p-1.5 transition-all hover:border-primary/70 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isSelected &&
                                    "border-primary bg-primary/10 ring-2 ring-primary/40",
                                )}
                              >
                                <div className="relative aspect-square w-full overflow-hidden rounded bg-muted/40 p-1">
                                  {/* biome-ignore lint/performance/noImgElement: Galeria estática com milhares de ícones .webp locais com lazy loading nativo */}
                                  <img
                                    src={item.path}
                                    alt={item.displayName}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                                  />
                                  {isSelected && (
                                    <span className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                                      <Check className="h-2.5 w-2.5" />
                                    </span>
                                  )}
                                </div>
                                <span className="w-full truncate text-center text-[10px] leading-tight text-muted-foreground group-hover:text-foreground">
                                  {item.displayName}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}

                    {hasMore && (
                      <div
                        ref={loadMoreRef}
                        className="flex justify-center pt-2 pb-4"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)
                          }
                        >
                          Carregar mais ícones (
                          {(totalMatchingCount - renderedCount).toLocaleString(
                            "pt-BR",
                          )}{" "}
                          restantes)
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex min-w-0 items-center gap-2">
            {normalizedValue ? (
              <>
                {footerPreviewSrc && (
                  // biome-ignore lint/performance/noImgElement: Pré-visualização do ícone atualmente selecionado
                  <img
                    src={footerPreviewSrc}
                    alt="Selecionado"
                    className="h-6 w-6 shrink-0 rounded border bg-background object-contain p-0.5"
                  />
                )}
                <span className="truncate font-mono text-[11px]">
                  {normalizedValue}
                </span>
              </>
            ) : (
              <span>
                Exibindo {renderedCount.toLocaleString("pt-BR")} de{" "}
                {totalMatchingCount.toLocaleString("pt-BR")} ícones
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
