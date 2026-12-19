"use client";

import { GripVertical, X } from "lucide-react";
import Image from "next/image";
import type { ISpell } from "../../types";

interface SpellProps {
  data: ISpell;
  iconSrc: string;
  isDeleteMode: boolean;
  onSelect: (spell: ISpell) => void;
  onUpdateSlots: (id: string, slots: number) => void;
  onDelete: (id: string) => void;
  onDragStart: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
}

function getPreviewSummary(data: ISpell): string {
  const short = data.shortDescription?.trim();
  if (short) return short;
  const raw = data.description?.trim();
  if (!raw) return "";
  // Evita exibir cabeçalhos markdown de metadados como resumo se houver linha de texto
  const plain = raw
    .split("\n")
    .map((line) =>
      line
        .replace(/^[-#*>\s]+/, "")
        .replace(/\*\*/g, "")
        .trim(),
    )
    .find((line) => line && !line.startsWith("Classes:"));
  return plain ?? "";
}

function Spell({
  data,
  iconSrc,
  isDeleteMode,
  onSelect,
  onUpdateSlots,
  onDelete,
  onDragStart,
  onDrop,
  onDragEnd,
}: SpellProps) {
  const name = data.name.trim();
  const summary = getPreviewSummary(data);

  return (
    <div id={data.id} className="flex items-center gap-1.5 min-w-0 w-full">
      {isDeleteMode ? (
        <button
          type="button"
          aria-label={`Excluir ${name || "feitiço"}`}
          className="w-7 h-7 shrink-0 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 cursor-pointer"
          onClick={() => onDelete(data.id)}
        >
          <X size={14} />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Mover feitiço"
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

      {/* Input de Espaço mantido fora do modal à esquerda do card */}
      <input
        type="number"
        min={0}
        aria-label={`Espaços de ${name || "feitiço"}`}
        title="Espaços preparados"
        value={data.slots ?? 0}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          onUpdateSlots(
            data.id,
            Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
          );
        }}
        className="w-12 h-9 shrink-0 rounded-md border bg-background/80 px-1 text-center font-mono text-sm tabular-nums focus:outline-none focus:ring-1 focus:ring-primary"
      />

      <button
        type="button"
        onClick={() => onSelect(data)}
        title={name || "Clique para ver detalhes"}
        className="flex-1 min-w-0 overflow-hidden flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer"
      >
        <Image
          src={iconSrc}
          alt={name || "Feitiço"}
          width={28}
          height={28}
          unoptimized={iconSrc.startsWith("http://")}
          className="h-7 w-7 shrink-0 rounded border object-cover bg-accent/40"
        />
        <div className="flex-1 min-w-0 overflow-hidden">
          <p className="truncate text-sm font-medium leading-tight">
            {name || "Sem nome"}
          </p>
          {summary && (
            <p className="truncate text-xs text-muted-foreground leading-tight mt-0.5">
              {summary}
            </p>
          )}
        </div>
      </button>
    </div>
  );
}

export default Spell;
