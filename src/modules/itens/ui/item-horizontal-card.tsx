import { CircleDollarSignIcon, ShoppingBasket, WeightIcon } from "lucide-react";
import Image from "next/image";
import { useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getItemQualityCardVisuals } from "@/modules/fichas/item-quality";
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

  const qualityCard = getItemQualityCardVisuals(item.classification);

  return (
    <Card
      style={qualityCard.style}
      className={cn("p-2", qualityCard.className)}
    >
      <div className="gap-4 flex flex-row">
        <div className="rounded-lg shrink-0">
          {qualityCard.hasQuality ? (
            <ItemQualityThumbnail
              src={imageSrc}
              alt={item.name}
              classification={item.classification}
              size="lg"
              className="h-[60px] w-[60px]"
            />
          ) : (
            <Image
              src={imageSrc}
              alt={item.name}
              width={60}
              height={60}
              className="rounded-lg object-cover h-[60px] w-[60px]"
            />
          )}
        </div>
        <div className="pt-0 flex flex-col gap-2 flex-1">
          <div className="flex justify-between items-start gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="md:text-lg font-extrabold">{item.name}</h3>
              <ItemQualityBadge classification={item.classification} />
              {item.isModified && (
                <Badge variant="outline" className="text-[10px]">
                  (modificado)
                </Badge>
              )}
            </div>
            <div className="flex gap-1">
              {item.effect && item.effect !== "" && (
                <Badge variant="secondary">
                  <p className="text-xs font-semibold">{item.effect}</p>
                </Badge>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs">{item.obs}</p>
          </div>
        </div>
      </div>
      <div
        id="item-horizontal-footer"
        className="flex gap-2 mt-2 justify-between items-center"
      >
        <div className="flex flex-wrap items-center gap-2">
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
            <Badge variant="outline">
              <div className="flex gap-1">
                <WeightIcon size={16} />
                <span className="text-xs">EV</span>
              </div>
              <p className="text-xs font-semibold">{item.ev}</p>
            </Badge>
          )}
        </div>
        <div className="flex gap-1 md:w-1/2">
          <Button
            className="sm:flex-1 cursor-pointer"
            onClick={handleAddToCart}
          >
            <ShoppingBasket />
            <span className="text-xs hidden md:inline">Adicionar</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
