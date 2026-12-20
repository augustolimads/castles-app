"use client";

import { BookOpen, Eye, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconPickerButton } from "@/components/icon-picker";
import { RichMarkdown } from "@/components/rich-markdown";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  type SpellEntity,
  slugify,
} from "@/modules/compendium-v2/domain/types";
import { resolveSpellIcon } from "../../item-icon";
import type { ISpell } from "../../types";

export interface SpellDetailTarget {
  entry: ISpell;
  isNew?: boolean;
}

const LEGACY_GNOME_INNATE_ONLY_REGEX =
  /^(\*?Feitiço inato de Gnomo[^.\n]*\.?\*?)$/i;

interface SpellDetailModalProps {
  target: SpellDetailTarget | null;
  catalogSpells: Pick<
    SpellEntity,
    "id" | "name" | "thumbnail" | "shortDescription" | "completeDescription"
  >[];
  onOpenChange: (open: boolean) => void;
  onSave: (updated: ISpell, isNew?: boolean) => void;
  onDelete?: (id: string) => void;
}

export function SpellDetailModal({
  target,
  catalogSpells,
  onOpenChange,
  onSave,
  onDelete,
}: SpellDetailModalProps) {
  const [activeTab, setActiveTab] = useState<"view" | "edit">("view");
  const [name, setName] = useState("");
  const [level, setLevel] = useState("0");
  const [slots, setSlots] = useState("0");
  const [icon, setIcon] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");

  const matchedCatalogSpell = useMemo(() => {
    if (!target || target.isNew) return undefined;
    if (target.entry.sourceSpellId) {
      const byId = catalogSpells.find(
        (sp) => sp.id === target.entry.sourceSpellId,
      );
      if (byId) return byId;
    }
    const targetSlug = slugify(target.entry.name ?? "");
    if (!targetSlug) return undefined;
    return catalogSpells.find((sp) => slugify(sp.name) === targetSlug);
  }, [target, catalogSpells]);

  useEffect(() => {
    if (!target) return;
    setActiveTab(target.isNew ? "edit" : "view");
    setName(target.entry.name ?? "");
    setLevel(String(target.entry.level ?? 0));
    setSlots(String(target.entry.slots ?? 0));
    setIcon(target.entry.icon ?? "");

    const rawShort = target.entry.shortDescription?.trim() ?? "";
    const rawDesc = target.entry.description?.trim() ?? "";
    const catalogShort = matchedCatalogSpell?.shortDescription?.trim() ?? "";
    const catalogDesc =
      matchedCatalogSpell?.completeDescription?.trim() || catalogShort;

    setShortDescription(rawShort || catalogShort);

    if (!rawDesc && catalogDesc) {
      setDescription(catalogDesc);
    } else if (
      rawDesc &&
      catalogDesc &&
      LEGACY_GNOME_INNATE_ONLY_REGEX.test(rawDesc)
    ) {
      setDescription(`${rawDesc}\n\n${catalogDesc}`);
    } else {
      setDescription(target.entry.description ?? "");
    }
  }, [target, matchedCatalogSpell]);

  if (!target) {
    return null;
  }

  const previewSrc = resolveSpellIcon(
    { name, icon, sourceSpellId: target.entry.sourceSpellId },
    catalogSpells,
  );
  const modalTitle = target.isNew ? "Novo Feitiço" : "Detalhes do Feitiço";
  const parsedLevel = Math.max(0, Math.min(9, Number.parseInt(level, 10) || 0));
  const parsedSlots = Math.max(0, Number.parseInt(slots, 10) || 0);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;

    onSave(
      {
        ...target.entry,
        name: name.trim(),
        level: parsedLevel,
        slots: parsedSlots,
        icon: icon.trim(),
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        ...(matchedCatalogSpell && !target.entry.sourceSpellId
          ? { sourceSpellId: matchedCatalogSpell.id }
          : {}),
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 rounded-lg border bg-accent/50 overflow-hidden flex items-center justify-center">
              <Image
                src={previewSrc}
                alt={name || modalTitle}
                width={56}
                height={56}
                unoptimized={previewSrc.startsWith("http://")}
                className="h-14 w-14 object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 text-left space-y-1">
              <DialogTitle className="truncate">
                {name.trim() || modalTitle}
              </DialogTitle>
              <DialogDescription asChild>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge variant="secondary" className="text-[11px]">
                    Nv. {parsedLevel}
                  </Badge>
                  <Badge variant="outline" className="text-[11px] tabular-nums">
                    Slots: {parsedSlots}
                  </Badge>
                  {matchedCatalogSpell && (
                    <Link
                      href={`/compendium/${matchedCatalogSpell.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
                    >
                      <BookOpen className="h-3 w-3" />
                      Compendium
                    </Link>
                  )}
                </div>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "view" | "edit")}
          className="space-y-4"
        >
          {!target.isNew && (
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="view" className="gap-1.5 cursor-pointer">
                <Eye className="h-3.5 w-3.5" />
                Visualizar
              </TabsTrigger>
              <TabsTrigger value="edit" className="gap-1.5 cursor-pointer">
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </TabsTrigger>
            </TabsList>
          )}

          {/* ABA VISUALIZAR */}
          <TabsContent value="view" className="space-y-3 mt-0">
            {shortDescription.trim() && (
              <p className="text-sm italic text-muted-foreground border-l-2 border-primary/40 pl-3">
                {shortDescription.trim()}
              </p>
            )}

            {description.trim() ? (
              <div className="rounded-lg border bg-muted/20 px-4 py-3 text-sm leading-relaxed max-h-[50vh] overflow-y-auto">
                <RichMarkdown content={description} variant="compact" />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6 rounded-lg border border-dashed">
                Nenhuma descrição cadastrada para este feitiço. Clique em{" "}
                <strong>Editar</strong> para adicionar detalhes.
              </p>
            )}

            <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between">
              {onDelete ? (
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
                  onClick={() => setActiveTab("edit")}
                  className="gap-1.5 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="cursor-pointer"
                >
                  Fechar
                </Button>
              </div>
            </DialogFooter>
          </TabsContent>

          {/* ABA EDITAR */}
          <TabsContent value="edit" className="mt-0">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="spell-detail-name">Nome</Label>
                <Input
                  id="spell-detail-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome do feitiço"
                  autoFocus={target.isNew}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="spell-detail-level">Nv. (0 a 9)</Label>
                  <Input
                    id="spell-detail-level"
                    type="number"
                    min={0}
                    max={9}
                    value={level}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setLevel(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="spell-detail-slots">Slots</Label>
                  <Input
                    id="spell-detail-slots"
                    type="number"
                    min={0}
                    value={slots}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setSlots(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="spell-detail-icon">Imagem (ícone ou URL)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="spell-detail-icon"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="/new-icons/magic/... ou https://..."
                  />
                  <IconPickerButton
                    value={icon}
                    onSelect={(iconPath) => setIcon(iconPath)}
                    modalTitle="Escolher ícone do feitiço"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="spell-detail-short">Resumo curto</Label>
                <Input
                  id="spell-detail-short"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="Resumo exibido abaixo do nome na ficha..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="spell-detail-description">
                  Descrição completa (Markdown)
                </Label>
                <Textarea
                  id="spell-detail-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Alcance, duração, componentes e efeitos completos do feitiço..."
                  className="min-h-36 font-mono text-xs"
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
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
