"use client";

import { Coins, GripVertical, Minus, Plus, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatNumber } from "@/lib/utils";
import { getItemQualityCardVisuals } from "@/modules/fichas/item-quality";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "@/modules/fichas/ui/shared/item-quality-visuals";
import type { ContainerItem as ContainerItemType } from "../use-containers";

interface ContainerItemProps {
  item: ContainerItemType;
  iconSrc: string;
  containerId: string;
  onSelect: () => void;
  onUpdateQuantity: (quantity: number) => void;
}

export function ContainerItem({
  item,
  iconSrc,
  containerId,
  onSelect,
  onUpdateQuantity,
}: ContainerItemProps) {
  const handleDragStart = (e: React.DragEvent) => {
    e.stopPropagation(); // Impede que o evento propague para o container pai
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({ fromContainerId: containerId, itemId: item.id }),
    );
    e.dataTransfer.effectAllowed = "move";
  };

  const totalWeight = (item.ev || 0) * item.quantity;
  const totalPrice = (item.gold || 0) * item.quantity;
  const qualityCard = getItemQualityCardVisuals(item.classification);

  return (
    // biome-ignore lint: draggable item
    <div
      draggable
      onDragStart={handleDragStart}
      style={qualityCard.style}
      className={cn(
        "bg-accent/30 hover:bg-accent/50 rounded p-2 border border-border/50 transition-colors",
        qualityCard.className,
      )}
    >
      <div className="flex items-start gap-2">
        <div className="cursor-grab active:cursor-grabbing mt-1 shrink-0 text-muted-foreground">
          <GripVertical className="w-4 h-4" />
        </div>

        <button
          type="button"
          onClick={onSelect}
          className="flex-1 min-w-0 flex items-start gap-2 text-left cursor-pointer"
          title="Clique para ver detalhes, editar ou transferir"
        >
          <ItemQualityThumbnail
            src={iconSrc}
            alt={item.name || "Item"}
            classification={item.classification}
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium text-sm truncate hover:text-primary transition-colors">
                {item.name}
              </span>
              <ItemQualityBadge classification={item.classification} />
            </div>
            <div className="items-center gap-3 text-xs text-muted-foreground mt-0.5 flex flex-wrap">
              {item.type && <span className="capitalize">{item.type}</span>}
              {item.ev !== null && item.ev !== undefined && (
                <span className="flex items-center gap-1">
                  <Scale className="w-3 h-3" />
                  {formatNumber(totalWeight)} EV
                </span>
              )}
              <span className="flex items-center gap-1">
                <Coins className="w-3 h-3 text-yellow-600" />
                {formatNumber(totalPrice)} PO
              </span>
            </div>
            {item.effect && (
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {item.effect}
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onUpdateQuantity(item.quantity - 1)}
            className="h-6 w-6 p-0 cursor-pointer"
            aria-label="Diminuir quantidade"
          >
            <Minus className="w-3 h-3" />
          </Button>

          <span className="text-sm font-medium w-7 text-center tabular-nums">
            {item.quantity}
          </span>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onUpdateQuantity(item.quantity + 1)}
            className="h-6 w-6 p-0 cursor-pointer"
            aria-label="Aumentar quantidade"
          >
            <Plus className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
