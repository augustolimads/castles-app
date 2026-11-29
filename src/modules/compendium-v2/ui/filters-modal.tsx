"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  COMPENDIUM_CATEGORIES,
  COMPENDIUM_CATEGORY_LABELS,
} from "../domain/types";

interface FiltersModalProps {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  category: string;
  tagsInput: string;
  scope: string;
  dmScreenOnly: boolean;
  onCategoryChange: (value: string) => void;
  onTagsInputChange: (value: string) => void;
  onScopeChange: (value: string) => void;
  onDmScreenOnlyChange: (value: boolean) => void;
  onApply: () => void;
  onClear: () => void;
}

export function FiltersModal({
  open,
  onOpenChange,
  category,
  tagsInput,
  scope,
  dmScreenOnly,
  onCategoryChange,
  onTagsInputChange,
  onScopeChange,
  onDmScreenOnlyChange,
  onApply,
  onClear,
}: FiltersModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Filtros</DialogTitle>
          <DialogDescription>
            Filtre por categoria, origem, Escudo do Mestre e tags separadas por
            vírgula.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="compendium-category">Categoria</Label>
            <Select value={category || "all"} onValueChange={onCategoryChange}>
              <SelectTrigger id="compendium-category">
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {COMPENDIUM_CATEGORIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {COMPENDIUM_CATEGORY_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="compendium-scope">Origem</Label>
            <Select value={scope || "all"} onValueChange={onScopeChange}>
              <SelectTrigger id="compendium-scope">
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Global + Meu conteúdo</SelectItem>
                <SelectItem value="global">Apenas Global (Admin)</SelectItem>
                <SelectItem value="user">
                  Apenas Meu conteúdo / Modificados
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="compendium-tags">Tags</Label>
            <Input
              id="compendium-tags"
              value={tagsInput}
              onChange={(event) => onTagsInputChange(event.target.value)}
              placeholder="ex: kit-explorador, combate, chefe"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id="compendium-dmscreen-filter"
              checked={dmScreenOnly}
              onCheckedChange={(checked) =>
                onDmScreenOnlyChange(checked === true)
              }
            />
            <Label
              htmlFor="compendium-dmscreen-filter"
              className="cursor-pointer font-normal"
            >
              Apenas itens exibidos no Escudo do Mestre
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClear} type="button">
            Limpar
          </Button>
          <Button type="button" onClick={onApply}>
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
