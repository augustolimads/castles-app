"use client";

import { GripVertical, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getItemQualityCardVisuals } from "../../item-quality";
import { useEquipmentsStore } from "../../stores/inventory";
import type { IEquipment } from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";

interface EquipmentProps {
  data: IEquipment;
  iconSrc: string;
  onSelect: (equipment: IEquipment) => void;
  deleteEquipment: (id: string) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

function Equipment({
  data,
  iconSrc,
  onSelect,
  deleteEquipment,
  onDragStart,
  onDrop,
  onDragEnd,
}: EquipmentProps) {
  const equipments = useEquipmentsStore();
  const qualityCard = getItemQualityCardVisuals(data.classification);
  const acNumber = Number(data.ac ?? 0);
  const formattedAc = Number.isNaN(acNumber)
    ? String(data.ac ?? 0)
    : acNumber > 0
      ? `+${acNumber}`
      : String(acNumber);

  return (
    <div id={data.id} className="flex items-center gap-1.5">
      {equipments.isDeleteMode ? (
        <button
          type="button"
          aria-label={`Excluir ${data.name || "equipamento"}`}
          className="w-7 h-7 shrink-0 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 cursor-pointer"
          onClick={() => deleteEquipment(data.id)}
        >
          <X size={14} />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Mover equipamento"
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
        style={qualityCard.style}
        className={cn(
          "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer",
          qualityCard.className,
        )}
      >
        <ItemQualityThumbnail
          src={iconSrc}
          alt={data.name || "Equipamento"}
          classification={data.classification}
        />
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">
            {data.name || "Sem nome"}
          </span>
          <ItemQualityBadge classification={data.classification} />
        </div>
        <Badge
          variant="secondary"
          className="shrink-0 text-xs font-semibold tabular-nums"
        >
          {formattedAc}
        </Badge>
      </button>
    </div>
  );
}

export default Equipment;
