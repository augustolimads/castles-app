"use client";

import { GripVertical, X } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { useWeaponsStore } from "../../stores/inventory";
import type { IWeapon } from "../../types";

interface WeaponProps {
  data: IWeapon;
  iconSrc: string;
  onSelect: (weapon: IWeapon) => void;
  deleteWeapon: (id: string) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

function formatBth(raw: string | number | undefined): string {
  const str = String(raw ?? "").trim();
  if (!str) return "-";
  if (str.startsWith("+") || str.startsWith("-")) return str;
  const num = Number(str);
  if (!Number.isNaN(num) && num > 0) return `+${num}`;
  return str;
}

function Weapon({
  data,
  iconSrc,
  onSelect,
  deleteWeapon,
  onDragStart,
  onDrop,
  onDragEnd,
}: WeaponProps) {
  const weapons = useWeaponsStore();

  return (
    <div id={data.id} className="flex items-center gap-1.5">
      {weapons.isDeleteMode ? (
        <button
          type="button"
          aria-label={`Excluir ${data.name || "arma"}`}
          className="w-7 h-7 shrink-0 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 cursor-pointer"
          onClick={() => deleteWeapon(data.id)}
        >
          <X size={14} />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Mover arma"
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
          alt={data.name || "Arma"}
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 rounded border object-cover bg-accent/40"
        />
        <span className="flex-1 truncate text-sm font-medium">
          {data.name || "Sem nome"}
        </span>
        <Badge
          variant="outline"
          className="shrink-0 text-xs tabular-nums min-w-9 justify-center"
        >
          {formatBth(data.bth)}
        </Badge>
        <Badge
          variant="secondary"
          className="shrink-0 text-xs font-semibold tabular-nums whitespace-nowrap min-w-11 justify-center"
        >
          {data.dmg?.trim() || "-"}
        </Badge>
      </button>
    </div>
  );
}

export default Weapon;
