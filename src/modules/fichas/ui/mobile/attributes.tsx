"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useConfig } from "@/hooks/use-config";
import { cn, formatAttributeModifier } from "@/lib/utils";
import { handleInputChange } from "@/modules/fichas/appChanges";
import { updateEncumbraceRating } from "@/modules/fichas/attributeLogic";
import {
  saveCharacter,
  useCharacterStore,
} from "@/modules/fichas/stores/character";

type AttributeType = "primary" | "secondary" | "tertiary";

type AttributeKey = "str" | "dex" | "con" | "int" | "wis" | "cha";

type AttributeProps = {
  label: string;
  attributeKey: AttributeKey;
  type: AttributeType;
  value?: number;
  isEditing: boolean;
  onStartEdit: (key: AttributeKey) => void;
  onFinishEdit: () => void;
  onValueChange: (key: AttributeKey, value: string) => void;
  onToggleType: (key: AttributeKey) => void;
};

function Attribute({
  label,
  attributeKey,
  type,
  value,
  isEditing,
  onStartEdit,
  onFinishEdit,
  onValueChange,
  onToggleType,
}: AttributeProps) {
  const isPrimary = type === "primary";
  const isSecondary = type === "secondary";

  const typeDescription = isPrimary
    ? "Primário (ND 12)"
    : isSecondary
      ? "Secundário (ND 15)"
      : "Normal (ND 18)";

  return (
    <div
      className={cn(
        "relative rounded-lg border text-sm flex flex-col items-center overflow-hidden transition-colors text-card-foreground",
        isPrimary &&
          "border-primary bg-primary/10 shadow-[0_0_8px_rgba(245,158,11,0.18)]",
        isSecondary && "border-amber-500/45 bg-card",
        !isPrimary && !isSecondary && "border-border bg-card",
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center gap-0.5 pt-0.5 text-[11px] leading-tight tracking-wide",
          isPrimary && "font-bold text-amber-700 dark:text-amber-300",
          isSecondary && "font-semibold text-foreground/90",
          !isPrimary && !isSecondary && "font-medium text-muted-foreground",
        )}
      >
        <span>{label}</span>
        {isPrimary && (
          <Star
            className="h-2.5 w-2.5 fill-current shrink-0"
            aria-hidden="true"
          />
        )}
        {isSecondary && (
          <Star
            className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400 shrink-0"
            aria-hidden="true"
          />
        )}
      </span>

      {isEditing ? (
        <Input
          id={`attr-${attributeKey}`}
          type="number"
          min={0}
          max={20}
          value={value}
          autoFocus
          className="h-8 border-none bg-transparent text-center font-bold text-xl shadow-none focus-visible:ring-0 px-1"
          onFocus={(event) => event.target.select()}
          onBlur={onFinishEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              onFinishEdit();
            }
          }}
          onChange={(event) => onValueChange(attributeKey, event.target.value)}
        />
      ) : (
        <button
          type="button"
          className="font-bold text-xl leading-none py-1 px-2 cursor-pointer tabular-nums"
          onClick={() => onStartEdit(attributeKey)}
          title={`Editar ${label}`}
        >
          {value}
        </button>
      )}

      <button
        type="button"
        title={`${label}: ${typeDescription} — clique para alternar`}
        aria-label={`${label}: ${typeDescription} — alternar tipo`}
        className={cn(
          "w-full text-center text-xs font-bold py-0.5 transition-colors cursor-pointer tabular-nums",
          isPrimary && "bg-primary text-primary-foreground hover:bg-primary/90",
          isSecondary &&
            "bg-secondary text-secondary-foreground hover:bg-secondary/80 border-t border-amber-500/25",
          !isPrimary &&
            !isSecondary &&
            "bg-muted text-foreground/80 hover:bg-accent hover:text-accent-foreground border-t border-border/60",
        )}
        onClick={() => onToggleType(attributeKey)}
      >
        {formatAttributeModifier(value ?? 0)}
      </button>
    </div>
  );
}

function Attributes() {
  const [editingAttribute, setEditingAttribute] = useState<AttributeKey | null>(
    null,
  );
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const { enableSecondaryAttributes } = useConfig();

  const fields: Array<{
    key: AttributeKey;
    label: string;
    shortLabel: string;
  }> = [
    { key: "str", label: "Força", shortLabel: "FOR" },
    { key: "dex", label: "Destreza", shortLabel: "DES" },
    { key: "con", label: "Constituição", shortLabel: "CON" },
    { key: "int", label: "Inteligência", shortLabel: "INT" },
    { key: "wis", label: "Sabedoria", shortLabel: "SAB" },
    { key: "cha", label: "Carisma", shortLabel: "CAR" },
  ];

  const updateAttribute = (
    key: AttributeKey,
    updates: { value?: number; type?: number },
  ) => {
    const currentAttribute = character.attr[key];

    handleInputChange();
    updateCharacter({
      attr: {
        ...character.attr,
        [key]: {
          value: updates.value ?? currentAttribute.value,
          type: updates.type ?? currentAttribute.type,
        },
      },
    });
    updateEncumbraceRating();
    saveCharacter();
  };

  const handleValueChange = (key: AttributeKey, inputValue: string) => {
    const parsedValue = Number(inputValue);
    const safeValue = Math.min(
      20,
      Math.max(0, Number.isNaN(parsedValue) ? 0 : parsedValue),
    );

    updateAttribute(key, { value: safeValue });
  };

  const handleToggleType = (key: AttributeKey) => {
    const currentType = character.attr[key].type;
    const nextType = enableSecondaryAttributes
      ? currentType === 1
        ? 2
        : currentType === 2
          ? 3
          : 1
      : currentType === 1
        ? 3
        : 1;

    updateAttribute(key, { type: nextType });
  };

  return (
    <div className="grid grid-cols-6 gap-1">
      {fields.map((field) => (
        <Attribute
          key={field.key}
          label={field.shortLabel}
          attributeKey={field.key}
          value={character.attr[field.key].value}
          type={attributeTypeToLabel(
            character.attr[field.key].type,
            enableSecondaryAttributes,
          )}
          isEditing={editingAttribute === field.key}
          onStartEdit={setEditingAttribute}
          onFinishEdit={() => setEditingAttribute(null)}
          onValueChange={handleValueChange}
          onToggleType={handleToggleType}
        />
      ))}
    </div>
  );
}

function attributeTypeToLabel(
  type: number,
  enableSecondaryAttributes: boolean,
): AttributeType {
  if (type === 1) {
    return "primary";
  }

  if (enableSecondaryAttributes && type === 2) {
    return "secondary";
  }

  return "tertiary";
}

export default Attributes;
