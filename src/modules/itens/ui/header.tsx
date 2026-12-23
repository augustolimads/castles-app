"use client";

import {
  RotateCcw,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useConfig } from "@/hooks/use-config";
import type { ListEntity } from "@/modules/compendium-v2/domain/types";
import {
  CART_KITS_UPDATED_EVENT,
  getSavedCartKits,
} from "@/modules/itens/kits";
import { CartButton } from "@/modules/itens/ui/cart-button";
import { CartDrawer } from "@/modules/itens/ui/cart-drawer";
import { useCart } from "@/modules/itens/use-cart";

const categories = [
  { id: "alojamento", label: "Alojamentos" },
  { id: "arma", label: "Armas" },
  { id: "armadura", label: "Armaduras" },
  { id: "distancia", label: "Armas de projétil" },
  { id: "elmo", label: "Elmos" },
  { id: "equipamento", label: "Equipamentos" },
  { id: "escudo", label: "Escudos" },
  { id: "estabulo", label: "Estábulos" },
  { id: "municao", label: "Munição" },
  { id: "provisoes", label: "Provisões" },
  { id: "roupas", label: "Roupas" },
  { id: "tesouro", label: "Tesouros" },
  { id: "transporte", label: "Transporte" },
];

const sortOptions = [
  { id: "name_asc", label: "Nome (A-Z)" },
  { id: "name_desc", label: "Nome (Z-A)" },
  { id: "gold_asc", label: "Valor (Menor)" },
  { id: "gold_desc", label: "Valor (Maior)" },
  { id: "ev_asc", label: "EV (Menor)" },
  { id: "ev_desc", label: "EV (Maior)" },
];

const MULTIPLIER_PRESETS = [0.5, 0.75, 1, 1.5, 2];

function parseMultiplierInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/x$/i, "").replace(",", ".");
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

function formatMultiplierLabel(value: number): string {
  const clean = Number(value.toFixed(4));
  return `${clean}x`;
}

interface HeaderProps {
  activeView: "items" | "kits";
  onSetView: (view: "items" | "kits") => void;
  lists?: ListEntity[];
}

export function Header({ activeView, onSetView, lists = [] }: HeaderProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { priceMultiplier, setPriceMultiplier } = useCart();
  const defaultShopListTag = useConfig((state) => state.defaultShopListTag);
  const setDefaultShopListTag = useConfig(
    (state) => state.setDefaultShopListTag,
  );
  const appliedDefaultListRef = useRef(false);

  const currentCategory = searchParams.get("category") || "";
  const currentListTag = searchParams.get("list") || "";
  const currentSearch = searchParams.get("search") || "";
  const currentSort = searchParams.get("sort") || "";

  // Ao entrar na Loja sem parâmetro ?list= na URL, restaura a lista padrão salva
  useEffect(() => {
    if (appliedDefaultListRef.current) return;
    if (currentListTag) {
      appliedDefaultListRef.current = true;
      return;
    }
    if (!defaultShopListTag) return;
    if (
      lists.length > 0 &&
      !lists.some((l) => l.listTag === defaultShopListTag)
    ) {
      return;
    }
    appliedDefaultListRef.current = true;
    const params = new URLSearchParams(searchParams.toString());
    params.set("list", defaultShopListTag);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [
    currentListTag,
    defaultShopListTag,
    lists,
    pathname,
    router,
    searchParams,
  ]);

  // Estado local para o input de busca (para debounce)
  const [searchInputValue, setSearchInputValue] = useState(currentSearch);
  const [kitsCount, setKitsCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [multiplierInput, setMultiplierInput] = useState(() =>
    formatMultiplierLabel(priceMultiplier),
  );
  const [previousCategory, setPreviousCategory] = useState<string>(
    currentCategory !== "kits" ? currentCategory : "",
  );

  // Sincronizar o input local com os searchParams quando eles mudam externamente
  useEffect(() => {
    setSearchInputValue(currentSearch);
  }, [currentSearch]);

  // Sincronizar o input do multiplicador quando o menu abre ou o valor muda externamente
  useEffect(() => {
    setMultiplierInput(formatMultiplierLabel(priceMultiplier));
  }, [priceMultiplier]);

  const updateSearchParams = useCallback(
    (updates: {
      category?: string;
      list?: string;
      search?: string;
      sort?: string;
    }) => {
      const params = new URLSearchParams(searchParams.toString());

      // Atualizar category
      if (updates.category !== undefined) {
        if (updates.category === "" || updates.category === "all") {
          params.delete("category");
        } else {
          params.set("category", updates.category);
        }
      }

      // Atualizar list (filtro por lista do Compendium)
      if (updates.list !== undefined) {
        if (updates.list === "" || updates.list === "all") {
          params.delete("list");
        } else {
          params.set("list", updates.list);
        }
      }

      // Atualizar search
      if (updates.search !== undefined) {
        if (updates.search === "") {
          params.delete("search");
        } else {
          params.set("search", updates.search);
        }
      }

      // Atualizar sort
      if (updates.sort !== undefined) {
        if (updates.sort === "" || updates.sort === "default") {
          params.delete("sort");
        } else {
          params.set("sort", updates.sort);
        }
      }

      // Reset page quando filtros mudam
      params.delete("page");

      const query = params.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      router.push(url, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  // Debounce da busca
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchInputValue !== currentSearch) {
        if (searchInputValue.trim() !== "") {
          updateSearchParams({
            search: searchInputValue,
            category: "all",
            sort: "",
          });
          setPreviousCategory("");
          if (activeView !== "items") {
            onSetView("items");
          }
        } else {
          updateSearchParams({ search: searchInputValue });
        }
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [
    searchInputValue,
    currentSearch,
    updateSearchParams,
    activeView,
    onSetView,
  ]);

  const handleCategorySelect = useCallback(
    (categoryId: string) => {
      if (categoryId === "kits") {
        const realCategory =
          currentCategory !== "kits" ? currentCategory : previousCategory;
        setPreviousCategory(realCategory);
        updateSearchParams({ category: "kits" });
        onSetView("kits");
        return;
      }

      if (categoryId === "all") {
        setPreviousCategory("");
      } else {
        setPreviousCategory(categoryId);
      }

      updateSearchParams({ category: categoryId });
      if (activeView !== "items") {
        onSetView("items");
      }
    },
    [
      activeView,
      currentCategory,
      onSetView,
      previousCategory,
      updateSearchParams,
    ],
  );

  const handleSearchChange = useCallback((search: string) => {
    setSearchInputValue(search);
  }, []);

  const handleSortSelect = useCallback(
    (sortId: string) => {
      updateSearchParams({ sort: sortId === "default" ? "" : sortId });
    },
    [updateSearchParams],
  );

  const handleListSelect = useCallback(
    (listTag: string) => {
      appliedDefaultListRef.current = true;
      setDefaultShopListTag(listTag === "all" ? "" : listTag);
      updateSearchParams({
        list: listTag,
        category: listTag === "all" ? undefined : "all",
      });
      if (activeView !== "items") {
        onSetView("items");
      }
    },
    [activeView, onSetView, setDefaultShopListTag, updateSearchParams],
  );

  const handleMultiplierChange = (raw: string) => {
    setMultiplierInput(raw);
    const parsed = parseMultiplierInput(raw);
    if (parsed !== null) {
      setPriceMultiplier(parsed);
    }
  };

  const handleMultiplierBlur = () => {
    const parsed = parseMultiplierInput(multiplierInput);
    if (parsed !== null) {
      setPriceMultiplier(parsed);
      setMultiplierInput(formatMultiplierLabel(parsed));
    } else {
      setPriceMultiplier(1);
      setMultiplierInput("1x");
    }
  };

  const handleSelectPreset = (preset: number) => {
    setPriceMultiplier(preset);
    setMultiplierInput(formatMultiplierLabel(preset));
  };

  const handleClearAllFilters = useCallback(() => {
    appliedDefaultListRef.current = true;
    setDefaultShopListTag("");
    setSearchInputValue("");
    setPriceMultiplier(1);
    setMultiplierInput("1x");
    setPreviousCategory("");
    updateSearchParams({ category: "all", list: "all", search: "", sort: "" });
    if (activeView !== "items") {
      onSetView("items");
    }
  }, [
    activeView,
    onSetView,
    setDefaultShopListTag,
    setPriceMultiplier,
    updateSearchParams,
  ]);

  const handleToggleKits = useCallback(() => {
    if (activeView !== "kits") {
      const realCategory =
        currentCategory !== "kits" ? currentCategory : previousCategory;
      setPreviousCategory(realCategory);
      updateSearchParams({ category: "kits" });
      onSetView("kits");
    } else {
      updateSearchParams({ category: previousCategory || "all" });
      onSetView("items");
    }
  }, [
    activeView,
    currentCategory,
    previousCategory,
    updateSearchParams,
    onSetView,
  ]);

  useEffect(() => {
    setKitsCount(getSavedCartKits().length);

    const reload = () => setKitsCount(getSavedCartKits().length);

    window.addEventListener(CART_KITS_UPDATED_EVENT, reload);
    window.addEventListener("storage", reload);

    return () => {
      window.removeEventListener(CART_KITS_UPDATED_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  const activeFiltersCount = [
    currentCategory && currentCategory !== "all" && currentCategory !== "kits",
    Boolean(currentListTag),
    Boolean(currentSort),
  ].filter(Boolean).length;

  const hasCustomMultiplier = priceMultiplier !== 1;
  const hasAnythingToClear =
    activeFiltersCount > 0 ||
    Boolean(currentSearch) ||
    hasCustomMultiplier ||
    activeView === "kits";

  return (
    <header className="sticky top-2 left-0 right-0 z-10 page-header-bar py-2 px-2 flex flex-col gap-2 w-full min-w-0">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="h-9 w-9 p-0 sm:h-10 sm:w-auto sm:p-4 shrink-0"
          />

          <div className="relative flex-1 min-w-0 max-w-md">
            <Search
              className="absolute top-2.5 left-2.5 pointer-events-none text-muted-foreground"
              size={16}
            />
            <Input
              name="search"
              className="h-9 w-full pl-8 pr-7 text-xs sm:text-sm bg-background/90"
              placeholder="Pesquisar item..."
              value={searchInputValue}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            {searchInputValue && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => handleSearchChange("")}
                className="absolute top-2.5 right-2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setMenuOpen(true)}
            className="relative h-9 px-2.5 sm:px-3 gap-1.5 cursor-pointer"
            title="Abrir filtros e multiplicador de preços"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Filtros</span>
            {activeFiltersCount > 0 && (
              <Badge
                variant="secondary"
                className="h-5 min-w-5 px-1 text-[10px] justify-center"
              >
                {activeFiltersCount}
              </Badge>
            )}
            {hasCustomMultiplier && (
              <Badge
                variant="outline"
                className="hidden sm:inline-flex h-5 px-1.5 text-[11px] font-mono border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              >
                {formatMultiplierLabel(priceMultiplier)}
              </Badge>
            )}
          </Button>

          <div className="relative hidden md:flex">
            <Button
              type="button"
              variant={activeView === "kits" ? "default" : "outline"}
              size="sm"
              onClick={handleToggleKits}
              className="h-9 px-3.5 cursor-pointer"
            >
              {activeView === "kits" ? "← Voltar" : "Kits"}
            </Button>
            {activeView !== "kits" && kitsCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs pointer-events-none"
              >
                {kitsCount}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5 xl:hidden">
            <CartDrawer>
              <Button
                variant="outline"
                title="Carrinho de compras"
                className="cursor-pointer h-9 px-2.5 sm:px-3"
              >
                <ShoppingBasket className="h-4 w-4" />
              </Button>
            </CartDrawer>
            <CartButton />
          </div>
        </div>
      </div>

      {(hasCustomMultiplier || activeView === "kits") && (
        <div className="flex sm:hidden items-center justify-between gap-2 text-[11px] px-1">
          {activeView === "kits" ? (
            <button
              type="button"
              onClick={handleToggleKits}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              ← Voltar para vitrine de itens
            </button>
          ) : (
            <span />
          )}
          {hasCustomMultiplier && (
            <Badge
              variant="outline"
              className="h-5 px-1.5 text-[10px] font-mono border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            >
              Preços {formatMultiplierLabel(priceMultiplier)}
            </Badge>
          )}
        </div>
      )}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Filtros e Preços</DialogTitle>
            <DialogDescription>
              Filtre a vitrine de itens, ajuste a ordenação e configure o
              multiplicador de preços.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="market-filter-category">Categoria</Label>
              <Select
                value={currentCategory || "all"}
                onValueChange={handleCategorySelect}
              >
                <SelectTrigger id="market-filter-category" className="w-full">
                  <SelectValue placeholder="Todas as categorias" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  <SelectItem value="kits">
                    Kits salvos ({kitsCount})
                  </SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="market-filter-list">Listas do Compendium</Label>
              <Select
                value={currentListTag || "all"}
                onValueChange={handleListSelect}
              >
                <SelectTrigger id="market-filter-list" className="w-full">
                  <SelectValue placeholder="Todas (sem filtro de lista)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    Todas (sem filtro de lista)
                  </SelectItem>
                  {lists.map((list) => (
                    <SelectItem key={list.id} value={list.listTag}>
                      {list.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="market-filter-sort">Ordenação</Label>
              <Select
                value={currentSort || "default"}
                onValueChange={handleSortSelect}
              >
                <SelectTrigger id="market-filter-sort" className="w-full">
                  <SelectValue placeholder="Padrão" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Padrão</SelectItem>
                  {sortOptions.map((sortOption) => (
                    <SelectItem key={sortOption.id} value={sortOption.id}>
                      {sortOption.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="market-price-multiplier">
                  Multiplicador de preços
                </Label>
                {hasCustomMultiplier && (
                  <button
                    type="button"
                    onClick={() => handleSelectPreset(1)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Resetar (1x)
                  </button>
                )}
              </div>

              <Input
                id="market-price-multiplier"
                type="text"
                inputMode="decimal"
                value={multiplierInput}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => handleMultiplierChange(e.target.value)}
                onBlur={handleMultiplierBlur}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleMultiplierBlur();
                  }
                }}
                placeholder="1x"
                className="font-mono"
              />

              <div className="flex flex-wrap gap-1.5">
                {MULTIPLIER_PRESETS.map((preset) => {
                  const active = priceMultiplier === preset;
                  return (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() => handleSelectPreset(preset)}
                      className="h-7 px-2.5 font-mono text-xs cursor-pointer"
                    >
                      {preset}x
                    </Button>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground">
                Aceita números inteiros ou decimais (ex.: <code>0.5</code>,{" "}
                <code>1.5</code>, <code>2</code>). Aplica na vitrine e na
                sacola.
              </p>
            </div>
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleClearAllFilters}
              disabled={!hasAnythingToClear}
              className="cursor-pointer"
            >
              Limpar
            </Button>
            <Button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="cursor-pointer"
            >
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
