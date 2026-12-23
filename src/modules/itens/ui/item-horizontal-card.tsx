import { CircleDollarSignIcon, ShoppingBasket, WeightIcon } from "lucide-react";
import Image from "next/image";
import { useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ItemClassification } from "@/modules/fichas/types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "@/modules/fichas/ui/shared/item-quality-visuals";
import {
  applyPriceMultiplier,
  formatGoldAmount,
  useCart,
} from "@/modules/itens/use-cart";

type ItemHorizontalCardProps = {
  item: {
    id: string;
    type: string;
    name: string;
    effect: string;
    gold?: number | undefined;
    ev?: number | null | undefined;
    obs: string;
    tags: string;
    proficience: string[];
    icon: string;
    image: string;
    thumbnail?: string;
    isModified?: boolean;
    classification?: ItemClassification;
  };
};

export function ItemHorizontalCard({ item }: ItemHorizontalCardProps) {
  const { addItem, priceMultiplier } = useCart();

  const handleAddToCart = useCallback(() => {
    addItem(item);
  }, [addItem, item]);

  const baseGold = item.gold ?? 0;
  const hasModifiedPrice = priceMultiplier !== 1 && baseGold > 0;
  const modifiedGold = applyPriceMultiplier(baseGold, priceMultiplier);
  const priceAccentClass =
    priceMultiplier < 1
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-amber-600 dark:text-amber-400";

  const imageSrc =
    item.thumbnail &&
    (item.thumbnail.startsWith("/") || item.thumbnail.startsWith("http"))
      ? item.thumbnail
      : `/icons/${item.icon || "torch"}.webp`;

  return (
    <Card className="p-2.5 sm:p-3 overflow-hidden min-w-0">
      <div className="gap-3 flex flex-row min-w-0">
        <div className="rounded-lg shrink-0">
          {item.classification ? (
            <ItemQualityThumbnail
              src={imageSrc}
              alt={item.name}
              classification={item.classification}
              size="lg"
              className="h-[52px] w-[52px] sm:h-[60px] sm:w-[60px]"
            />
          ) : (
            <Image
              src={imageSrc}
              alt={item.name}
              width={60}
              height={60}
              className="rounded-lg object-cover h-[52px] w-[52px] sm:h-[60px] sm:w-[60px]"
            />
          )}
        </div>
        <div className="pt-0 flex flex-col gap-1.5 flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <h3 className="text-sm sm:text-base md:text-lg font-extrabold leading-tight break-words">
                {item.name}
              </h3>
              <ItemQualityBadge classification={item.classification} />
              {item.isModified && (
                <Badge variant="outline" className="text-[10px]">
                  (modificado)
                </Badge>
              )}
            </div>
            {item.effect && item.effect !== "" && (
              <Badge
                variant="secondary"
                className="w-fit max-w-full whitespace-normal text-left h-auto py-0.5 leading-snug shrink sm:shrink-0"
              >
                <span className="text-[11px] sm:text-xs font-semibold break-words">
                  {item.effect}
                </span>
              </Badge>
            )}
          </div>
          {item.obs && (
            <p className="text-xs text-muted-foreground break-words leading-relaxed">
              {item.obs}
            </p>
          )}
        </div>
      </div>
      <div
        id="item-horizontal-footer"
        className="flex gap-2 mt-2.5 pt-2 border-t border-border/50 justify-between items-center min-w-0"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <CircleDollarSignIcon
              size={16}
              className="shrink-0 text-amber-500"
            />
            {hasModifiedPrice ? (
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-xs text-muted-foreground line-through tabular-nums">
                  {formatGoldAmount(baseGold)} PO
                </span>
                <span
                  className={`font-semibold text-sm tabular-nums ${priceAccentClass}`}
                >
                  {formatGoldAmount(modifiedGold)} PO
                </span>
              </div>
            ) : (
              <span className="font-semibold text-sm tabular-nums">
                {formatGoldAmount(baseGold)} PO
              </span>
            )}
          </div>
          {item.ev !== null && item.ev !== undefined && (
            <Badge variant="outline" className="gap-1">
              <WeightIcon size={14} />
              <span className="text-[11px]">EV</span>
              <span className="text-xs font-semibold">{item.ev}</span>
            </Badge>
          )}
        </div>
        <div className="flex gap-1 shrink-0 md:w-1/2">
          <Button
            size="sm"
            className="h-8 px-3 sm:flex-1 cursor-pointer gap-1.5"
            onClick={handleAddToCart}
            aria-label={`Adicionar ${item.name} ao carrinho`}
          >
            <ShoppingBasket className="h-4 w-4" />
            <span className="text-xs hidden sm:inline">Adicionar</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
