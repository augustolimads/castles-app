"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import {
  fromQualitySelectValue,
  getItemQualityMeta,
  ITEM_QUALITY_OPTIONS,
  toQualitySelectValue,
} from "@/modules/fichas/item-quality";
import type { ItemClassification } from "@/modules/fichas/types";
import type { Item } from "@/modules/itens/use-items";

interface CustomItemModalProps {
  containerId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddItem: (containerId: string, item: Item, quantity: number) => void;
}

export function CustomItemModal({
  containerId,
  open,
  onOpenChange,
  onAddItem,
}: CustomItemModalProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [gold, setGold] = useState("");
  const [ev, setEv] = useState("");
  const [effect, setEffect] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [classification, setClassification] = useState<
    ItemClassification | undefined
  >(undefined);

  const resetForm = () => {
    setName("");
    setType("");
    setGold("");
    setEv("");
    setEffect("");
    setQuantity("1");
    setClassification(undefined);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !type.trim()) {
      alert("Nome e tipo são obrigatórios");
      return;
    }

    const customItem: Item = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
      name: name.trim(),
      type: type.trim(),
      gold: Number.parseFloat(gold) || 0,
      ev: ev.trim() ? Number.parseFloat(ev) : null,
      effect: effect.trim(),
      obs: "",
      proficience: [],
      icon: "",
      tags: "customizado",
      image: "",
      ...(classification ? { classification } : {}),
    };

    const itemQuantity = Number.parseInt(quantity, 10) || 1;
    onAddItem(containerId, customItem, itemQuantity);
    resetForm();
    onOpenChange(false);
  };

  const selectedQualityMeta = getItemQualityMeta(classification);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Criar Item Customizado</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">
              Nome <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder="Ex: Espada Mágica"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">
                Tipo <span className="text-destructive">*</span>
              </Label>
              <Input
                id="type"
                placeholder="Ex: Arma, Armadura, Poção, etc"
                value={type}
                onChange={(e) => setType(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="custom-item-quality">Qualidade / Material</Label>
              <Select
                value={toQualitySelectValue(classification)}
                onValueChange={(value) =>
                  setClassification(fromQualitySelectValue(value))
                }
              >
                <SelectTrigger id="custom-item-quality">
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
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${option.swatchClass}`}
                        />
                        {option.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedQualityMeta && (
            <p className="text-[11px] leading-snug text-muted-foreground -mt-2">
              {selectedQualityMeta.ruleHint}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="gold">Preço (PO)</Label>
              <Input
                id="gold"
                type="number"
                step="0.01"
                placeholder="0"
                value={gold}
                onChange={(e) => setGold(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ev">Peso (EV)</Label>
              <Input
                id="ev"
                type="number"
                step="0.01"
                placeholder="0"
                value={ev}
                onChange={(e) => setEv(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="effect">Descrição / Efeito</Label>
            <Textarea
              id="effect"
              placeholder="Descreva o item e seus efeitos..."
              value={effect}
              onChange={(e) => setEffect(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quantity">Quantidade</Label>
            <Input
              id="quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit">Adicionar Item</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
