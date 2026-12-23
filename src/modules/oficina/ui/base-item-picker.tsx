"use client";

import { BookOpen, Package, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatGoldSummary } from "@/modules/fichas/inventory-utils";
import {
  extractACFromEffect,
  extractDamageFromEffect,
} from "@/modules/fichas/item-icon";
import type { Item } from "@/modules/itens/use-items";
import { useItems } from "@/modules/itens/use-items";
import {
  getDestinationSummary,
  type OwnedItemOption,
  type WorkshopDestination,
} from "../data/workshop-apply";

export interface SelectedBaseItem {
  name: string;
  gold: number;
  ev: number;
  itemType: string;
  category: "weapon" | "armor" | "other";
  description: string;
  icon: string;
  attackBonus?: number;
  customDamage?: string;
  customArmorClass?: number;
  usesCurrent?: number;
  usesMax?: number;
  ownedItemId?: string | null;
}

interface BaseItemPickerProps {
  value: SelectedBaseItem;
  onChange: (next: SelectedBaseItem) => void;
  destination: WorkshopDestination | null;
  label?: string;
  filterTypes?: string[];
}

export function inferWorkshopCategory(
  itemType: string,
): "weapon" | "armor" | "other" {
  const norm = itemType.trim().toLowerCase();
  if (norm === "arma" || norm === "distancia" || norm === "distância") {
    return "weapon";
  }
  if (norm === "armadura" || norm === "escudo" || norm === "elmo") {
    return "armor";
  }
  return "other";
}

export function BaseItemPicker({
  value,
  onChange,
  destination,
  label = "Item base",
  filterTypes,
}: BaseItemPickerProps) {
  const { items: catalogItems } = useItems();
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<"owned" | "compendium">("owned");
  const [search, setSearch] = useState("");

  const ownedSummary = useMemo(
    () => getDestinationSummary(destination),
    [destination],
  );

  const filteredOwned = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedSummary.items.filter((item) => {
      if (
        filterTypes &&
        filterTypes.length > 0 &&
        !filterTypes.includes(item.itemType.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [ownedSummary.items, filterTypes, search]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogItems
      .filter((item) => {
        if (
          filterTypes &&
          filterTypes.length > 0 &&
          !filterTypes.includes((item.type || "").toLowerCase())
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.effect || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [catalogItems, filterTypes, search]);

  const selectOwnedItem = (item: OwnedItemOption) => {
    onChange({
      name: item.name,
      gold: item.gold,
      ev: item.ev,
      itemType: item.itemType,
      category: inferWorkshopCategory(item.itemType),
      description: item.description,
      icon: item.icon,
      attackBonus: item.attackBonus,
      customDamage: item.customDamage,
      customArmorClass: item.customArmorClass,
      usesCurrent: item.usesCurrent,
      usesMax: item.usesMax,
      ownedItemId: item.itemId,
    });
    setModalOpen(false);
  };

  const selectCatalogItem = (item: Item) => {
    const dmg = extractDamageFromEffect(item.effect);
    const ac = extractACFromEffect(item.effect);
    onChange({
      name: item.name,
      gold: Number(item.gold || 0),
      ev: Number(item.ev || 0),
      itemType: item.type || "equipamento",
      category: inferWorkshopCategory(item.type || "equipamento"),
      description: item.effect || item.obs || "",
      icon: item.image || item.icon || "",
      customDamage: dmg || undefined,
      customArmorClass: ac > 0 ? ac : undefined,
      ownedItemId: null,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          {value.ownedItemId && (
            <Badge
              variant="secondary"
              className="gap-1 text-[11px] bg-primary/15 text-primary border-primary/30"
            >
              Item existente (atualiza no lugar)
              <button
                type="button"
                onClick={() => onChange({ ...value, ownedItemId: null })}
                title="Desvincular para criar como item novo"
                className="ml-0.5 hover:text-destructive cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setTab(ownedSummary.items.length > 0 ? "owned" : "compendium");
            setModalOpen(true);
          }}
          className="h-7 gap-1.5 text-xs cursor-pointer max-w-full"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Compendium / Inventário</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5 space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">Nome do item</Label>
          <Input
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder="Ex.: Espada Longa"
            className="h-8 text-xs w-full"
          />
        </div>

        <div className="sm:col-span-3 space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">Categoria</Label>
          <Select
            value={value.category}
            onValueChange={(cat) =>
              onChange({
                ...value,
                category: cat as "weapon" | "armor" | "other",
                itemType:
                  cat === "weapon"
                    ? "arma"
                    : cat === "armor"
                      ? "armadura"
                      : "equipamento",
              })
            }
          >
            <SelectTrigger className="h-8 text-xs w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="weapon">Arma</SelectItem>
              <SelectItem value="armor">Armadura / Escudo</SelectItem>
              <SelectItem value="other">Outro Equipamento</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-2 space-y-1">
          <Label className="text-xs text-muted-foreground">
            Preço base (PO)
          </Label>
          <Input
            type="number"
            min={0}
            step="any"
            value={value.gold}
            onChange={(e) =>
              onChange({
                ...value,
                gold: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <Label className="text-xs text-muted-foreground">EV base</Label>
          <Input
            type="number"
            min={0}
            step="any"
            value={value.ev}
            onChange={(e) =>
              onChange({
                ...value,
                ev: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="h-8 text-xs font-mono"
          />
        </div>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Selecionar Item Base</DialogTitle>
            <DialogDescription>
              Escolha um item do inventário do destino para melhorar no lugar,
              ou busque um item no Compendium.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as "owned" | "compendium")}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="owned" className="gap-1.5 cursor-pointer">
                <Package className="h-3.5 w-3.5" />
                Do Destino ({ownedSummary.items.length})
              </TabsTrigger>
              <TabsTrigger
                value="compendium"
                className="gap-1.5 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Compendium ({catalogItems.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar item por nome..."
            className="h-9 text-xs"
            autoFocus
          />

          <div className="flex-1 overflow-y-auto max-h-80 space-y-1.5 pr-1">
            {tab === "owned" ? (
              filteredOwned.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  {destination
                    ? `Nenhum item encontrado em "${ownedSummary.label || "destino"}".`
                    : "Selecione uma ficha ou bagagem de destino primeiro."}
                </p>
              ) : (
                filteredOwned.map((item) => (
                  <button
                    key={item.itemId}
                    type="button"
                    onClick={() => selectOwnedItem(item)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {item.description || item.itemType}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                      <Badge variant="outline">EV {item.ev}</Badge>
                      <Badge variant="secondary">
                        {formatGoldSummary(item.gold)} PO
                      </Badge>
                    </div>
                  </button>
                ))
              )
            ) : filteredCatalog.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Nenhum item encontrado no Compendium.
              </p>
            ) : (
              filteredCatalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectCatalogItem(item)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs hover:border-primary/50 hover:bg-accent/50 transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{item.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {item.effect || item.obs || item.type}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                    <Badge variant="outline">EV {item.ev ?? 0}</Badge>
                    <Badge variant="secondary">
                      {formatGoldSummary(item.gold || 0)} PO
                    </Badge>
                  </div>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
