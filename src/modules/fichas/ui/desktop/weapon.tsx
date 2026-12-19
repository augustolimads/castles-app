"use client";

import { GripVertical, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getItemQualityCardVisuals } from "../../item-quality";
import { useWeaponsStore } from "../../stores/inventory";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";
import type { IWeapon } from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";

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
  const qualityCard = getItemQualityCardVisuals(data.classification);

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

      <div
        style={qualityCard.style}
        className={cn(
          "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition",
          qualityCard.className,
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(data)}
          title={data.name || "Clique para ver detalhes"}
          className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
        >
          <ItemQualityThumbnail
            src={iconSrc}
            alt={data.name || "Arma"}
            classification={data.classification}
          />
          <div className="flex-1 min-w-0 flex items-center gap-1.5">
            <span className="truncate text-sm font-medium">
              {data.name || "Sem nome"}
            </span>
            <ItemQualityBadge classification={data.classification} />
          </div>
        </button>
        <button
          type="button"
          onClick={() =>
            setRollDice(
              buildD20Formula(data.bth),
              `${data.name || "Arma"} (Ataque)`,
            )
          }
          title={`Rolar ataque (${buildD20Formula(data.bth)})`}
          className="cursor-pointer shrink-0"
        >
          <Badge
            variant="outline"
            className="text-xs tabular-nums min-w-9 justify-center hover:bg-primary hover:text-primary-foreground transition"
          >
            {formatBth(data.bth)}
          </Badge>
        </button>
        <button
          type="button"
          disabled={!data.dmg?.trim()}
          onClick={() => {
            const dmgFormula = data.dmg?.trim();
            if (dmgFormula) {
              setRollDice(dmgFormula, `${data.name || "Arma"} (Dano)`);
            }
          }}
          title={
            data.dmg?.trim()
              ? `Rolar dano (${data.dmg.trim()})`
              : "Sem fórmula de dano"
          }
          className="cursor-pointer shrink-0 disabled:cursor-default"
        >
          <Badge
            variant="secondary"
            className="text-xs font-semibold tabular-nums whitespace-nowrap min-w-11 justify-center hover:bg-primary hover:text-primary-foreground transition"
          >
            {data.dmg?.trim() || "-"}
          </Badge>
        </button>
      </div>
    </div>
  );
}

export default Weapon;
