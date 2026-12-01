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
import type { Item as CatalogItem } from "@/modules/itens/use-items";
import { resolveSheetEntryIcon } from "../../item-icon";
import type { IEquipment, IItem, IWeapon } from "../../types";

export type SheetDetailTarget =
  | { kind: "equipment"; entry: IEquipment; isNew?: boolean }
  | { kind: "weapon"; entry: IWeapon; isNew?: boolean }
  | { kind: "item"; entry: IItem; isNew?: boolean };

interface SheetEntryDetailModalProps {
  target: SheetDetailTarget | null;
  catalogItems: CatalogItem[];
  onOpenChange: (open: boolean) => void;
  onSaveEquipment?: (updated: IEquipment, isNew?: boolean) => void;
  onSaveWeapon?: (updated: IWeapon, isNew?: boolean) => void;
  onSaveItem?: (updated: IItem, isNew?: boolean) => void;
  onDelete?: (kind: SheetDetailTarget["kind"], id: string) => void;
}

function parseNumberOr(value: string, fallback = 0): number {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function parseOptionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function SheetEntryDetailModal({
  target,
  catalogItems,
  onOpenChange,
  onSaveEquipment,
  onSaveWeapon,
  onSaveItem,
  onDelete,
}: SheetEntryDetailModalProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [description, setDescription] = useState("");
  const [ev, setEv] = useState("0");
  const [ac, setAc] = useState("0");
  const [bth, setBth] = useState("");
  const [dmg, setDmg] = useState("");
  const [qtd, setQtd] = useState("1");
  const [itemBa, setItemBa] = useState("");
  const [itemDmg, setItemDmg] = useState("");
  const [itemAc, setItemAc] = useState("");

  useEffect(() => {
    if (!target) return;

    setName(target.entry.name ?? "");
    setIcon(target.entry.icon ?? "");
    setDescription(target.entry.description ?? "");
    setEv(String(target.entry.ev ?? 0));

    if (target.kind === "equipment") {
      setAc(String(target.entry.ac ?? 0));
    } else if (target.kind === "weapon") {
      setBth(String(target.entry.bth ?? ""));
      setDmg(target.entry.dmg ?? "");
    } else {
      setQtd(String(target.entry.qtd ?? 1));
      setItemBa(
        target.entry.attackBonus !== undefined &&
          target.entry.attackBonus !== null
          ? String(target.entry.attackBonus)
          : "",
      );
      setItemDmg(target.entry.customDamage ?? "");
      setItemAc(
        target.entry.customArmorClass !== undefined &&
          target.entry.customArmorClass !== null
          ? String(target.entry.customArmorClass)
          : "",
      );
    }
  }, [target]);

  if (!target) {
    return null;
  }

  const previewSrc = resolveSheetEntryIcon(
    { name, icon },
    catalogItems,
    target.kind,
  );

  const modalTitle =
    target.kind === "equipment"
      ? target.isNew
        ? "Novo Equipamento"
        : "Detalhes do Equipamento"
      : target.kind === "weapon"
        ? target.isNew
          ? "Nova Arma"
          : "Detalhes da Arma"
        : target.isNew
          ? "Novo Item"
          : "Detalhes do Item";

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;

    const trimmedName = name.trim();
    const trimmedIcon = icon.trim();
    const trimmedDesc = description.trim();
    const parsedEv = parseNumberOr(ev, 0);

    if (target.kind === "equipment") {
      onSaveEquipment?.(
        {
          ...target.entry,
          name: trimmedName,
          ac: parseNumberOr(ac, 0),
          ev: parsedEv,
          icon: trimmedIcon,
          description: trimmedDesc,
        },
        target.isNew,
      );
    } else if (target.kind === "weapon") {
      onSaveWeapon?.(
        {
          ...target.entry,
          name: trimmedName,
          bth: bth.trim(),
          dmg: dmg.trim(),
          ev: parsedEv,
          icon: trimmedIcon,
          description: trimmedDesc,
        },
        target.isNew,
      );
    } else {
      onSaveItem?.(
        {
          ...target.entry,
          name: trimmedName,
          qtd: Math.max(1, parseNumberOr(qtd, 1)),
          ev: parsedEv,
          icon: trimmedIcon,
          description: trimmedDesc,
          attackBonus: parseOptionalNumber(itemBa),
          customDamage: itemDmg.trim() || undefined,
          customArmorClass: parseOptionalNumber(itemAc),
        },
        target.isNew,
      );
    }

    onOpenChange(false);
  }

  function handleDelete() {
    if (!target || target.isNew) return;
    onDelete?.(target.kind, target.entry.id);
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
                alt={name || modalTitle}
                width={56}
                height={56}
                className="h-14 w-14 object-cover"
              />
            </div>
            <div className="min-w-0 text-left">
              <DialogTitle className="truncate">
                {name.trim() || modalTitle}
              </DialogTitle>
              <DialogDescription>{modalTitle}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Nome e Quantidade (para Itens) */}
          {target.kind === "item" ? (
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-3 space-y-1.5">
                <Label htmlFor="detail-name">Nome</Label>
                <Input
                  id="detail-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome do item"
                  autoFocus={target.isNew}
                />
              </div>
              <div className="col-span-1 space-y-1.5">
                <Label htmlFor="detail-qtd">Qtd</Label>
                <Input
                  id="detail-qtd"
                  type="number"
                  min={1}
                  value={qtd}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setQtd(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="detail-name">Nome</Label>
              <Input
                id="detail-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  target.kind === "equipment"
                    ? "Nome do equipamento"
                    : "Nome da arma"
                }
                autoFocus={target.isNew}
              />
            </div>
          )}

          {/* Campos específicos por tipo */}
          {target.kind === "equipment" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="detail-ac">CA</Label>
                <Input
                  id="detail-ac"
                  type="number"
                  value={ac}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setAc(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-ev">EV</Label>
                <Input
                  id="detail-ev"
                  type="number"
                  step="any"
                  value={ev}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setEv(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
          )}

          {target.kind === "weapon" && (
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="detail-bth">BA</Label>
                <Input
                  id="detail-bth"
                  value={bth}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setBth(e.target.value)}
                  placeholder="+0"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-dmg">Dano</Label>
                <Input
                  id="detail-dmg"
                  value={dmg}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setDmg(e.target.value)}
                  placeholder="1d8"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-ev">EV</Label>
                <Input
                  id="detail-ev"
                  type="number"
                  step="any"
                  value={ev}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setEv(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
          )}

          {target.kind === "item" && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="detail-ev">EV</Label>
                <Input
                  id="detail-ev"
                  type="number"
                  step="any"
                  value={ev}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setEv(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-item-ba">BA</Label>
                <Input
                  id="detail-item-ba"
                  type="number"
                  value={itemBa}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setItemBa(e.target.value)}
                  placeholder="-"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-item-dmg">Dano</Label>
                <Input
                  id="detail-item-dmg"
                  value={itemDmg}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setItemDmg(e.target.value)}
                  placeholder="ex: 1d6"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-item-ac">CA</Label>
                <Input
                  id="detail-item-ac"
                  type="number"
                  value={itemAc}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setItemAc(e.target.value)}
                  placeholder="-"
                />
              </div>
            </div>
          )}

          {/* Imagem */}
          <div className="space-y-1.5">
            <Label htmlFor="detail-icon">Imagem (ícone ou URL)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="detail-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="/new-icons/weapons/daggers/dagger-black.webp ou https://..."
              />
              <IconPickerButton
                value={icon}
                onSelect={(iconPath) => setIcon(iconPath)}
                modalTitle="Escolher ícone"
              />
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <Label htmlFor="detail-description">Descrição</Label>
            <Textarea
              id="detail-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Efeitos, propriedades ou observações..."
              className="min-h-20"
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
                Salvar
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
