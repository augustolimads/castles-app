"use client";

import { GripVertical, X } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { useItemsStore } from "../../stores/inventory";
import type { IItem } from "../../types";

interface ItemProps {
  data: IItem;
  iconSrc: string;
  onSelect: (item: IItem) => void;
  onDelete: (id: string) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

function Item({
  data,
  iconSrc,
  onSelect,
  onDelete,
  onDragStart,
  onDrop,
  onDragEnd,
}: ItemProps) {
  const itemsStore = useItemsStore();

  return (
    <div id={data.id} className="flex items-center gap-1.5">
      {itemsStore.isDeleteMode ? (
        <button
          type="button"
          aria-label={`Excluir ${data.name || "item"}`}
          className="w-7 h-7 shrink-0 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 cursor-pointer"
          onClick={() => onDelete(data.id)}
        >
          <X size={14} />
        </button>
      ) : (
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
      )}

      <button
        type="button"
        onClick={() => onSelect(data)}
        title={data.name || "Clique para ver detalhes"}
        className="flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer"
      >
        <Image
          src={iconSrc}
          alt={data.name || "Item"}
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 rounded border object-cover bg-accent/40"
        />
        <Badge
          variant="secondary"
          className="shrink-0 text-xs font-semibold tabular-nums min-w-8 justify-center"
        >
          {data.qtd}x
        </Badge>
        <span className="flex-1 truncate text-sm font-medium">
          {data.name || "Sem nome"}
        </span>
      </button>
    </div>
  );
}

export default Item;
