"use client";

import { GripVertical, X } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import type { CharacterAbility } from "../../types";

interface AbilityItemProps {
  data: CharacterAbility;
  iconSrc: string;
  isDeleteMode: boolean;
  onSelect: (ability: CharacterAbility) => void;
  onDelete: (id: string) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

export function AbilityItem({
  data,
  iconSrc,
  isDeleteMode,
  onSelect,
  onDelete,
  onDragStart,
  onDrop,
  onDragEnd,
}: AbilityItemProps) {
  const title = data.title.trim();
  const description = data.description.trim();
  const origin = data.origin.trim();

  return (
    <div id={data.id} className="flex items-center gap-1.5 min-w-0 w-full">
      {isDeleteMode ? (
        <button
          type="button"
          aria-label={`Excluir ${title || "habilidade"}`}
          className="w-7 h-7 shrink-0 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 cursor-pointer"
          onClick={() => onDelete(data.id)}
        >
          <X size={14} />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Mover habilidade"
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
        title={title || "Clique para ver detalhes"}
        className="flex-1 min-w-0 overflow-hidden flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer"
      >
        <Image
          src={iconSrc}
          alt={title || "Habilidade"}
          width={28}
          height={28}
          unoptimized={iconSrc.startsWith("http://")}
          className="h-7 w-7 shrink-0 rounded border object-cover bg-accent/40"
        />
        <div className="flex-1 min-w-0 overflow-hidden">
          <p className="truncate text-sm font-medium leading-tight">
            {title || "Sem título"}
          </p>
          {description && (
            <p className="truncate text-xs text-muted-foreground leading-tight mt-0.5">
              {description}
            </p>
          )}
        </div>
        {origin && (
          <Badge
            variant="secondary"
            className="shrink-0 text-xs font-medium capitalize"
          >
            {origin}
          </Badge>
        )}
      </button>
    </div>
  );
}
