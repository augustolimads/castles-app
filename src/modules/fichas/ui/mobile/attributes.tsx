"use client";

import { Dices, Minus, Plus, Shield, Star } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfig } from "@/hooks/use-config";
import { cn, formatAttributeModifier } from "@/lib/utils";
import { handleInputChange } from "@/modules/fichas/appChanges";
import {
  setAttributeMod,
  updateEncumbraceRating,
} from "@/modules/fichas/attributeLogic";
import {
  saveCharacter,
  useCharacterStore,
} from "@/modules/fichas/stores/character";
import { buildD20Formula, setRollDice } from "@/modules/fichas/stores/rollDice";

type AttributeType = "primary" | "secondary" | "tertiary";
type AttributeKey = "str" | "dex" | "con" | "int" | "wis" | "cha";

interface AttributeMeta {
  key: AttributeKey;
  label: string;
  shortLabel: string;
  savingThrows: string;
}

const ATTRIBUTE_FIELDS: readonly AttributeMeta[] = [
  {
    key: "str",
    label: "Força",
    shortLabel: "FOR",
    savingThrows: "Paralisia, Constrição",
  },
  {
    key: "dex",
    label: "Destreza",
    shortLabel: "DES",
    savingThrows: "Arma de Sopro, Armadilhas",
  },
  {
    key: "con",
    label: "Constituição",
    shortLabel: "CON",
    savingThrows: "Doenças, Dreno de Energia, Veneno",
  },
  {
    key: "int",
    label: "Inteligência",
    shortLabel: "INT",
    savingThrows: "Magia Arcana, Ilusões",
  },
  {
    key: "wis",
    label: "Sabedoria",
    shortLabel: "SAB",
    savingThrows:
      "Confusão, Ataques Visuais, Magia Divina, Petrificação, Polimorfia",
  },
  {
    key: "cha",
    label: "Carisma",
    shortLabel: "CAR",
    savingThrows: "Ataques Mortais, Encantamento, Medo",
  },
] as const;

function attributeTypeToLabel(
  type: number,
  enableSecondaryAttributes: boolean,
): AttributeType {
  if (type === 1) return "primary";
  if (enableSecondaryAttributes && type === 2) return "secondary";
  return "tertiary";
}

function getBaseDifficulty(typeLabel: AttributeType): number {
  if (typeLabel === "primary") return 12;
  if (typeLabel === "secondary") return 15;
  return 18;
}

function getTypeName(typeLabel: AttributeType): string {
  if (typeLabel === "primary") return "Primário";
  if (typeLabel === "secondary") return "Secundário";
  return "Normal";
}

function Attributes() {
  const [selectedKey, setSelectedKey] = useState<AttributeKey | null>(null);
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const { enableSecondaryAttributes } = useConfig();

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

  const handleValueChange = (key: AttributeKey, nextRaw: number) => {
    const safeValue = Math.min(
      20,
      Math.max(0, Number.isNaN(nextRaw) ? 0 : nextRaw),
    );
    updateAttribute(key, { value: safeValue });
  };

  const selectedMeta = selectedKey
    ? (ATTRIBUTE_FIELDS.find((f) => f.key === selectedKey) ?? null)
    : null;
  const selectedAttr = selectedKey ? character.attr[selectedKey] : null;
  const selectedTypeLabel = selectedAttr
    ? attributeTypeToLabel(selectedAttr.type, enableSecondaryAttributes)
    : "tertiary";
  const selectedDb = getBaseDifficulty(selectedTypeLabel);
  const selectedModNum = selectedAttr
    ? Number.parseInt(setAttributeMod(selectedAttr.value), 10)
    : 0;
  const charLevel = Math.max(1, Number(character.info.level) || 1);
  const totalCheckBonus = charLevel + selectedModNum;

  const handleRollWithLevel = () => {
    if (!selectedMeta) return;
    setRollDice(
      buildD20Formula(totalCheckBonus),
      `Teste / JP de ${selectedMeta.label} (DB ${selectedDb})`,
    );
    setSelectedKey(null);
  };

  const handleRollSimple = () => {
    if (!selectedMeta) return;
    setRollDice(
      buildD20Formula(selectedModNum),
      `Teste simples de ${selectedMeta.label} (DB ${selectedDb})`,
    );
    setSelectedKey(null);
  };

  return (
    <>
      <div className="grid grid-cols-6 gap-1">
        {ATTRIBUTE_FIELDS.map((field) => {
          const attr = character.attr[field.key];
          const typeLabel = attributeTypeToLabel(
            attr.type,
            enableSecondaryAttributes,
          );
          const isPrimary = typeLabel === "primary";
          const isSecondary = typeLabel === "secondary";
          const db = getBaseDifficulty(typeLabel);

          return (
            <button
              key={field.key}
              type="button"
              onClick={() => setSelectedKey(field.key)}
              title={`${field.label} ${attr.value} (${getTypeName(typeLabel)} · DB ${db}) · JP: ${field.savingThrows}`}
              aria-label={`Abrir ${field.label}: ${attr.value} (${getTypeName(typeLabel)})`}
              className={cn(
                "relative rounded-lg border text-sm flex flex-col items-center overflow-hidden transition-all text-card-foreground cursor-pointer hover:brightness-105 active:scale-[0.98]",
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
                  !isPrimary &&
                    !isSecondary &&
                    "font-medium text-muted-foreground",
                )}
              >
                <span>{field.shortLabel}</span>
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

              <span className="font-bold text-xl leading-none py-1 px-2 tabular-nums">
                {attr.value}
              </span>

              <span
                className={cn(
                  "w-full text-center text-xs font-bold py-0.5 tabular-nums",
                  isPrimary && "bg-primary text-primary-foreground",
                  isSecondary &&
                    "bg-secondary text-secondary-foreground border-t border-amber-500/25",
                  !isPrimary &&
                    !isSecondary &&
                    "bg-muted text-foreground/80 border-t border-border/60",
                )}
              >
                {formatAttributeModifier(attr.value ?? 0)}
              </span>
            </button>
          );
        })}
      </div>

      <Dialog
        open={Boolean(selectedMeta && selectedAttr)}
        onOpenChange={(open) => {
          if (!open) setSelectedKey(null);
        }}
      >
        {selectedMeta && selectedAttr && (
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between gap-2 pr-6">
                <span>
                  {selectedMeta.label}{" "}
                  <span className="text-muted-foreground font-normal text-sm">
                    ({selectedMeta.shortLabel})
                  </span>
                </span>
                <Badge
                  variant={
                    selectedTypeLabel === "primary" ? "default" : "secondary"
                  }
                  className="text-xs font-mono"
                >
                  {getTypeName(selectedTypeLabel)} · DB {selectedDb}
                </Badge>
              </DialogTitle>
              <DialogDescription>
                Modificador atual:{" "}
                <strong className="text-foreground font-mono">
                  {formatAttributeModifier(selectedAttr.value)}
                </strong>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Jogadas de Proteção cobertas */}
              <div className="rounded-lg border bg-muted/30 px-3 py-2.5 space-y-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  Jogadas de Proteção
                </p>
                <p className="text-xs font-medium text-foreground">
                  {selectedMeta.savingThrows}
                </p>
              </div>

              {/* Editar valor */}
              <div className="space-y-1.5">
                <Label htmlFor="attr-modal-value" className="text-xs">
                  Valor do atributo
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      handleValueChange(
                        selectedMeta.key,
                        selectedAttr.value - 1,
                      )
                    }
                    className="h-9 w-9 cursor-pointer"
                    aria-label={`Diminuir ${selectedMeta.label}`}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="attr-modal-value"
                    type="number"
                    min={0}
                    max={20}
                    value={selectedAttr.value}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) =>
                      handleValueChange(
                        selectedMeta.key,
                        Number(e.target.value),
                      )
                    }
                    className="h-9 text-center text-lg font-bold tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      handleValueChange(
                        selectedMeta.key,
                        selectedAttr.value + 1,
                      )
                    }
                    className="h-9 w-9 cursor-pointer"
                    aria-label={`Aumentar ${selectedMeta.label}`}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Categoria (Primário / Secundário / Normal) */}
              <div className="space-y-1.5">
                <Label className="text-xs">Tipo de atributo</Label>
                <div
                  className={cn(
                    "grid gap-1.5",
                    enableSecondaryAttributes ? "grid-cols-3" : "grid-cols-2",
                  )}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedAttr.type === 1 ? "default" : "outline"}
                    onClick={() =>
                      updateAttribute(selectedMeta.key, { type: 1 })
                    }
                    className="text-xs cursor-pointer gap-1"
                  >
                    <Star className="h-3 w-3 fill-current" />
                    Primário (12)
                  </Button>
                  {enableSecondaryAttributes && (
                    <Button
                      type="button"
                      size="sm"
                      variant={selectedAttr.type === 2 ? "default" : "outline"}
                      onClick={() =>
                        updateAttribute(selectedMeta.key, { type: 2 })
                      }
                      className="text-xs cursor-pointer"
                    >
                      Secundário (15)
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      selectedAttr.type !== 1 &&
                      (!enableSecondaryAttributes || selectedAttr.type !== 2)
                        ? "default"
                        : "outline"
                    }
                    onClick={() =>
                      updateAttribute(selectedMeta.key, { type: 3 })
                    }
                    className="text-xs cursor-pointer"
                  >
                    Normal (18)
                  </Button>
                </div>
              </div>

              {/* Rolagem rápida */}
              <div className="grid grid-cols-1 gap-2 pt-1 border-t">
                <Button
                  type="button"
                  onClick={handleRollWithLevel}
                  className="w-full gap-1.5 cursor-pointer"
                >
                  <Dices className="h-4 w-4" />
                  Rolar Teste / JP ({buildD20Formula(totalCheckBonus)})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRollSimple}
                  className="w-full gap-1.5 cursor-pointer text-xs"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Teste sem nível ({buildD20Formula(selectedModNum)})
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedKey(null)}
                className="cursor-pointer"
              >
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export default Attributes;
