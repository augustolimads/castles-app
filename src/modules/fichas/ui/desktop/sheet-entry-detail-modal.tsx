"use client";

import { ArrowRightLeft, Hand, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { IconPickerButton } from "@/components/icon-picker";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Item as CatalogItem } from "@/modules/itens/use-items";
import { inferEquipSlot } from "../../inventory-utils";
import { resolveSheetEntryIcon } from "../../item-icon";
import {
  fromQualitySelectValue,
  getItemQualityMeta,
  ITEM_QUALITY_OPTIONS,
  normalizeItemClassification,
  toQualitySelectValue,
} from "../../item-quality";
import type {
  CombatEquipSlot,
  IEquipment,
  IItem,
  ItemClassification,
  IWeapon,
} from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";
import {
  ItemTransferModal,
  type TransferSource,
} from "../shared/item-transfer-modal";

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
  onToggleEquip?: (updated: IItem) => void;
  onDelete?: (kind: SheetDetailTarget["kind"], id: string) => void;
  allowEquip?: boolean;
  showGoldField?: boolean;
  transferSource?: TransferSource;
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
  onToggleEquip,
  onDelete,
  allowEquip = true,
  showGoldField = false,
  transferSource,
}: SheetEntryDetailModalProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [description, setDescription] = useState("");
  const [ev, setEv] = useState("0");
  const [ac, setAc] = useState("0");
  const [bth, setBth] = useState("");
  const [dmg, setDmg] = useState("");
  const [qtd, setQtd] = useState("1");
  const [gold, setGold] = useState("0");
  const [itemBa, setItemBa] = useState("");
  const [itemDmg, setItemDmg] = useState("");
  const [itemAc, setItemAc] = useState("");
  const [itemCapacity, setItemCapacity] = useState("");
  const [itemUsesCurrent, setItemUsesCurrent] = useState("");
  const [itemUsesMax, setItemUsesMax] = useState("");
  const [equipped, setEquipped] = useState(false);
  const [equipSlot, setEquipSlot] = useState<CombatEquipSlot>("equipment");
  const [classification, setClassification] = useState<
    ItemClassification | undefined
  >(undefined);
  const [isTransferOpen, setIsTransferOpen] = useState(false);

  useEffect(() => {
    if (!target) return;

    setIsTransferOpen(false);
    setName(target.entry.name ?? "");
    setIcon(target.entry.icon ?? "");
    setDescription(target.entry.description ?? "");
    setEv(String(target.entry.ev ?? 0));
    setClassification(normalizeItemClassification(target.entry.classification));

    if (target.kind === "equipment") {
      setAc(String(target.entry.ac ?? 0));
    } else if (target.kind === "weapon") {
      setBth(String(target.entry.bth ?? ""));
      setDmg(target.entry.dmg ?? "");
    } else {
      setQtd(String(target.entry.qtd ?? 1));
      setGold(
        target.entry.gold !== undefined && target.entry.gold !== null
          ? String(target.entry.gold)
          : "0",
      );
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
      setItemCapacity(
        target.entry.capacity !== undefined && target.entry.capacity !== null
          ? String(target.entry.capacity)
          : "",
      );
      setItemUsesMax(
        target.entry.usesMax !== undefined && target.entry.usesMax !== null
          ? String(target.entry.usesMax)
          : "",
      );
      setItemUsesCurrent(
        target.entry.usesCurrent !== undefined &&
          target.entry.usesCurrent !== null
          ? String(target.entry.usesCurrent)
          : target.entry.usesMax !== undefined && target.entry.usesMax !== null
            ? String(target.entry.usesMax)
            : "",
      );
      setEquipped(Boolean(target.entry.equipped));
      setEquipSlot(inferEquipSlot(target.entry));
    }
  }, [target]);

  if (!target) {
    return null;
  }

  const previewSrc = resolveSheetEntryIcon(
    { name, icon },
    catalogItems,
    target.kind === "item" ? equipSlot : target.kind,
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

  function buildUpdatedItem(overrideEquipped?: boolean): IItem {
    if (!target || target.kind !== "item") {
      throw new Error("Target is not an item");
    }
    const nextEquipped =
      overrideEquipped !== undefined ? overrideEquipped : equipped;
    const rawUsesMax = parseOptionalNumber(itemUsesMax);
    const parsedUsesMax =
      rawUsesMax !== undefined && rawUsesMax > 0
        ? Math.floor(rawUsesMax)
        : undefined;
    const rawUsesCurrent = parseOptionalNumber(itemUsesCurrent);
    const parsedUsesCurrent =
      parsedUsesMax !== undefined
        ? Math.max(
            0,
            Math.min(
              parsedUsesMax,
              Math.floor(
                rawUsesCurrent !== undefined ? rawUsesCurrent : parsedUsesMax,
              ),
            ),
          )
        : undefined;

    return {
      ...target.entry,
      name: name.trim(),
      qtd: Math.max(1, parseNumberOr(qtd, 1)),
      ev: parseNumberOr(ev, 0),
      icon: icon.trim(),
      description: description.trim(),
      attackBonus: parseOptionalNumber(itemBa),
      customDamage: itemDmg.trim() || undefined,
      customArmorClass: parseOptionalNumber(itemAc),
      capacity: parseOptionalNumber(itemCapacity),
      usesMax: parsedUsesMax,
      usesCurrent: parsedUsesCurrent,
      classification,
      equipped: allowEquip ? nextEquipped : false,
      equipSlot,
      ...(showGoldField ? { gold: Math.max(0, parseNumberOr(gold, 0)) } : {}),
    };
  }

  function handleToggleEquipClick() {
    if (!target || target.kind !== "item") return;
    const nextEquipped = !equipped;
    setEquipped(nextEquipped);

    if (!target.isNew && onToggleEquip) {
      onToggleEquip(buildUpdatedItem(nextEquipped));
    }
  }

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
          classification,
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
          classification,
        },
        target.isNew,
      );
    } else {
      onSaveItem?.(buildUpdatedItem(), target.isNew);
    }

    onOpenChange(false);
  }

  function handleDelete() {
    if (!target || target.isNew) return;
    onDelete?.(target.kind, target.entry.id);
    onOpenChange(false);
  }

  const showItemActionsBar =
    target.kind === "item" &&
    (allowEquip || (!target.isNew && Boolean(transferSource)));

  const selectedQualityMeta = getItemQualityMeta(classification);

  return (
    <>
      <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <ItemQualityThumbnail
                src={previewSrc}
                alt={name || modalTitle}
                classification={classification}
                size="lg"
              />
              <div className="min-w-0 flex-1 text-left space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <DialogTitle className="truncate">
                    {name.trim() || modalTitle}
                  </DialogTitle>
                  <ItemQualityBadge classification={classification} />
                  {target.kind === "item" && allowEquip && equipped && (
                    <Badge
                      variant="default"
                      className="h-5 gap-1 px-1.5 text-[10px] shrink-0"
                    >
                      <Hand className="h-3 w-3" />
                      Equipado
                    </Badge>
                  )}
                </div>
                <DialogDescription>{modalTitle}</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {showItemActionsBar && target.kind === "item" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2">
              {allowEquip && (
                <Button
                  type="button"
                  size="sm"
                  variant={equipped ? "secondary" : "default"}
                  onClick={handleToggleEquipClick}
                  className="flex-1 gap-1.5 cursor-pointer"
                >
                  <Hand className="h-4 w-4" />
                  {equipped ? "Desequipar" : "Equipar"}
                </Button>
              )}

              {!target.isNew && transferSource && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsTransferOpen(true)}
                  className="flex-1 gap-1.5 cursor-pointer"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Transferir
                </Button>
              )}
            </div>
          )}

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

            {/* Qualidade / Material Especial */}
            <div className="space-y-1.5">
              <Label htmlFor="detail-quality">Qualidade / Material</Label>
              <Select
                value={toQualitySelectValue(classification)}
                onValueChange={(value) =>
                  setClassification(fromQualitySelectValue(value))
                }
              >
                <SelectTrigger id="detail-quality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="comum">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full border border-border bg-muted" />
                      Comum
                    </span>
                  </SelectItem>
                  {ITEM_QUALITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={cn(
                            "h-2.5 w-2.5 rounded-full shrink-0",
                            option.swatchClass,
                          )}
                        />
                        {option.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedQualityMeta && (
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {selectedQualityMeta.ruleHint}
                </p>
              )}
            </div>

            {/* Categoria em Combate (Equipamento vs Arma) + Preço PO (se container) */}
            {target.kind === "item" && (allowEquip || showGoldField) && (
              <div
                className={
                  allowEquip && showGoldField
                    ? "grid grid-cols-2 gap-3"
                    : "grid grid-cols-1 gap-3"
                }
              >
                {allowEquip && (
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-equip-slot">
                      Seção quando equipado
                    </Label>
                    <Select
                      value={equipSlot}
                      onValueChange={(value) =>
                        setEquipSlot(value as CombatEquipSlot)
                      }
                    >
                      <SelectTrigger id="detail-equip-slot">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="equipment">
                          Equipamentos (armadura, escudo, acessório)
                        </SelectItem>
                        <SelectItem value="weapon">
                          Armas (ataque e dano)
                        </SelectItem>
                        <SelectItem value="consumable">
                          Consumíveis (munições, cargas, tochas)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {showGoldField && (
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-gold">Preço (PO)</Label>
                    <Input
                      id="detail-gold"
                      type="number"
                      step="any"
                      min={0}
                      value={gold}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setGold(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                )}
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
              <div className="space-y-3">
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

                <div className="space-y-1">
                  <Label htmlFor="detail-item-capacity">
                    Capacidade extra (EV)
                  </Label>
                  <Input
                    id="detail-item-capacity"
                    type="number"
                    step="any"
                    value={itemCapacity}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setItemCapacity(e.target.value)}
                    placeholder="ex: 6 (opcional)"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Aumenta o limite de carga (EV) do personagem apenas enquanto
                    este item estiver equipado.
                  </p>
                </div>

                {/* Usos (munições, cargas mágicas, tochas, etc.) */}
                <div className="rounded-lg border bg-muted/25 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      Usos / Cargas (opcional)
                    </span>
                    {parseOptionalNumber(itemUsesMax) !== undefined &&
                      (parseOptionalNumber(itemUsesMax) ?? 0) > 0 &&
                      (parseOptionalNumber(itemUsesCurrent) ?? 0) <
                        (parseOptionalNumber(itemUsesMax) ?? 0) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setItemUsesCurrent(itemUsesMax)}
                          className="h-6 px-2 text-[11px] gap-1 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Recarregar
                        </Button>
                      )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label
                        htmlFor="detail-item-uses-current"
                        className="text-xs"
                      >
                        Usos atuais
                      </Label>
                      <Input
                        id="detail-item-uses-current"
                        type="number"
                        min={0}
                        step={1}
                        value={itemUsesCurrent}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setItemUsesCurrent(e.target.value)}
                        placeholder="-"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="detail-item-uses-max" className="text-xs">
                        Usos máximos
                      </Label>
                      <Input
                        id="detail-item-uses-max"
                        type="number"
                        min={0}
                        step={1}
                        value={itemUsesMax}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const nextMax = e.target.value;
                          setItemUsesMax(nextMax);
                          if (
                            !itemUsesCurrent.trim() &&
                            nextMax.trim() &&
                            Number(nextMax) > 0
                          ) {
                            setItemUsesCurrent(nextMax);
                          }
                        }}
                        placeholder="ex: 20"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Quando equipado com usos máximos preenchido, exibe um
                    contador com botão &quot;-&quot; para gastar usos na ficha.
                  </p>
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

      {target.kind === "item" && !target.isNew && transferSource && (
        <ItemTransferModal
          open={isTransferOpen}
          onOpenChange={setIsTransferOpen}
          source={transferSource}
          item={{
            id: target.entry.id,
            name: name.trim() || target.entry.name,
            iconSrc: previewSrc,
            maxQuantity: Math.max(1, target.entry.qtd || 1),
            equipped,
          }}
          onTransferred={() => {
            onOpenChange(false);
          }}
        />
      )}
    </>
  );
}
