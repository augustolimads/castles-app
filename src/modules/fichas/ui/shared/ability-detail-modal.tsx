"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { IconPickerButton } from "@/components/icon-picker";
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
import { Textarea } from "@/components/ui/textarea";
import type { AbilityEntity } from "@/modules/compendium-v2/domain/types";
import { resolveAbilityIcon } from "../../item-icon";
import type { CharacterAbility } from "../../types";

export interface AbilityDetailTarget {
  entry: CharacterAbility;
  isNew?: boolean;
}

interface AbilityDetailModalProps {
  target: AbilityDetailTarget | null;
  catalogAbilities: Pick<AbilityEntity, "name" | "thumbnail">[];
  onOpenChange: (open: boolean) => void;
  onSave: (updated: CharacterAbility, isNew?: boolean) => void;
  onDelete?: (id: string) => void;
}

export function AbilityDetailModal({
  target,
  catalogAbilities,
  onOpenChange,
  onSave,
  onDelete,
}: AbilityDetailModalProps) {
  const [title, setTitle] = useState("");
  const [origin, setOrigin] = useState("");
  const [icon, setIcon] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!target) return;
    setTitle(target.entry.title ?? "");
    setOrigin(target.entry.origin ?? "");
    setIcon(target.entry.icon ?? "");
    setDescription(target.entry.description ?? "");
  }, [target]);

  if (!target) {
    return null;
  }

  const previewSrc = resolveAbilityIcon({ title, icon }, catalogAbilities);
  const modalTitle = target.isNew
    ? "Nova Habilidade"
    : "Detalhes da Habilidade";

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;

    onSave(
      {
        ...target.entry,
        title: title.trim(),
        origin: origin.trim(),
        icon: icon.trim(),
        description: description.trim(),
      },
      target.isNew,
    );
    onOpenChange(false);
  }

  function handleDelete() {
    if (!target || target.isNew) return;
    onDelete?.(target.entry.id);
    onOpenChange(false);
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 rounded-lg border bg-accent/50 overflow-hidden flex items-center justify-center">
              <Image
                src={previewSrc}
                alt={title || modalTitle}
                width={56}
                height={56}
                unoptimized={previewSrc.startsWith("http://")}
                className="h-14 w-14 object-cover"
              />
            </div>
            <div className="min-w-0 text-left">
              <DialogTitle className="truncate">
                {title.trim() || modalTitle}
              </DialogTitle>
              <DialogDescription>{modalTitle}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ability-detail-title">Título</Label>
            <Input
              id="ability-detail-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nome da habilidade"
              autoFocus={target.isNew}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ability-detail-origin">Origem</Label>
            <Input
              id="ability-detail-origin"
              list="ability-origin-suggestions"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Ex: raça, classe, manual"
            />
            <datalist id="ability-origin-suggestions">
              <option value="raça" />
              <option value="classe" />
              <option value="manual" />
            </datalist>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ability-detail-icon">Imagem (ícone ou URL)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="ability-detail-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="/new-icons/skills/... ou https://..."
              />
              <IconPickerButton
                value={icon}
                onSelect={(iconPath) => setIcon(iconPath)}
                modalTitle="Escolher ícone da habilidade"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ability-detail-description">Descrição</Label>
            <Textarea
              id="ability-detail-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva os efeitos, regras ou usos da habilidade..."
              className="min-h-32"
            />
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between">
            {!target.isNew && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                className="cursor-pointer"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Excluir
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button type="submit" className="cursor-pointer">
                {target.isNew ? "Adicionar" : "Salvar"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
