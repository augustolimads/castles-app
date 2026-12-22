"use client";

import { GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getItemUsesState } from "../../inventory-utils";
import type { IItem } from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";

interface ItemProps {
  data: IItem;
  iconSrc: string;
  onSelect: (item: IItem) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

function Item({
  data,
  iconSrc,
  onSelect,
  onDragStart,
  onDrop,
  onDragEnd,
}: ItemProps) {
  const uses = getItemUsesState(data);
  const hasCapacity =
    data.capacity !== undefined &&
    data.capacity !== null &&
    Number(data.capacity) !== 0;
  const totalEv = Number(
    (Number(data.ev || 0) * Number(data.qtd || 1)).toFixed(2),
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Wrapper de drag-and-drop de item do inventário
    <div
      id={data.id}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", data.id);
        onDragStart(data.id);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDrop(data.id);
      }}
      onDragEnd={onDragEnd}
      className="flex items-center gap-1 min-w-0"
    >
      <div
        aria-hidden="true"
        className="w-4 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground"
      >
        <GripVertical size={13} />
      </div>

      <button
        type="button"
        onClick={() => onSelect(data)}
        title={
          data.name
            ? `${data.name} — clique para detalhes ou arraste para Equipados`
            : "Clique para ver detalhes"
        }
        className="flex-1 min-w-0 flex items-center gap-2 rounded-lg border bg-background/70 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer"
      >
        <ItemQualityThumbnail
          src={iconSrc}
          alt={data.name || "Item"}
          classification={data.classification}
        />
        <Badge
          variant="secondary"
          className="shrink-0 text-[11px] font-semibold tabular-nums min-w-6 justify-center px-1.5"
        >
          {data.qtd}x
        </Badge>
        <div className="flex-1 min-w-0 flex items-center gap-1">
          <span className="truncate text-xs sm:text-sm font-medium">
            {data.name || "Sem nome"}
          </span>
          <ItemQualityBadge classification={data.classification} />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {uses && (
            <Badge
              variant="outline"
              title="Usos restantes / máximos"
              className={cn(
                "text-[10px] px-1.5 py-0 tabular-nums",
                uses.current <= 0
                  ? "border-destructive/45 bg-destructive/10 text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {uses.current}/{uses.max}
            </Badge>
          )}
          {hasCapacity && (
            <Badge
              variant="outline"
              title="Capacidade extra de carga quando equipado"
              className="text-[10px] px-1.5 py-0 tabular-nums text-muted-foreground"
            >
              {Number(data.capacity) > 0 ? `+${data.capacity}` : data.capacity}{" "}
              cap
            </Badge>
          )}
          {totalEv > 0 && (
            <span className="text-[11px] text-muted-foreground tabular-nums hidden sm:inline px-0.5">
              {totalEv} EV
            </span>
          )}
        </div>
      </button>
    </div>
  );
}

export default Item;
