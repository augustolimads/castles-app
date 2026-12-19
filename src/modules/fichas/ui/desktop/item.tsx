"use client";

import { GripVertical, Hand } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
  const isEquipped = Boolean(data.equipped);

  return (
    <div id={data.id} className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Mover item"
        draggable
        onDragStart={() => onDragStart(data.id)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          onDrop(data.id);
        }}
        onDragEnd={onDragEnd}
        className="w-6 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/70 hover:text-foreground"
      >
        <GripVertical size={14} />
      </button>

      <button
        type="button"
        onClick={() => onSelect(data)}
        title={data.name || "Clique para ver detalhes"}
        className={cn(
          "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer",
          isEquipped && "border-primary/45 bg-primary/5 hover:bg-primary/10",
        )}
      >
        <ItemQualityThumbnail
          src={iconSrc}
          alt={data.name || "Item"}
          classification={data.classification}
        />
        <Badge
          variant="secondary"
          className="shrink-0 text-xs font-semibold tabular-nums min-w-8 justify-center"
        >
          {data.qtd}x
        </Badge>
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">
            {data.name || "Sem nome"}
          </span>
          <ItemQualityBadge classification={data.classification} />
        </div>
        {isEquipped && (
          <span
            title="Item equipado"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
          >
            <Hand className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Item equipado</span>
          </span>
        )}
      </button>
    </div>
  );
}

export default Item;
