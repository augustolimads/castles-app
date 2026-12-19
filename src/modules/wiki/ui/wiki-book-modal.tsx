"use client";

import { BookMarked } from "lucide-react";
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
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import type { WikiBookInput } from "../data/wiki-store";
import type { WikiBook } from "../domain/types";

interface WikiBookModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialWiki?: WikiBook | null;
  onSubmit: (input: WikiBookInput) => void;
}

export function WikiBookModal({
  open,
  onOpenChange,
  initialWiki,
  onSubmit,
}: WikiBookModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(initialWiki?.title ?? "");
    setDescription(initialWiki?.description ?? "");
    setCoverImage(initialWiki?.coverImage ?? "");
  }, [open, initialWiki]);

  const previewSrc = coverImage.trim()
    ? resolveThumbnailSrc(coverImage.trim())
    : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      coverImage: coverImage.trim(),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-primary" />
            {initialWiki ? "Editar Wiki" : "Nova Wiki de Campanha"}
          </DialogTitle>
          <DialogDescription>
            Cada wiki funciona como um livro separado para organizar notas de
            uma campanha ou aventura.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="wiki-book-title">
              Título <span className="text-destructive">*</span>
            </Label>
            <Input
              id="wiki-book-title"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Crônicas de Aihrde"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wiki-book-description">Descrição curta</Label>
            <Textarea
              id="wiki-book-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo do cenário, campanha ou aventura..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wiki-book-cover">
              Imagem de capa (URL ou ícone)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="wiki-book-cover"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://... ou escolha um ícone"
              />
              <IconPickerButton
                value={coverImage}
                onSelect={setCoverImage}
                modalTitle="Escolher imagem de capa"
              />
            </div>

            {previewSrc && (
              <div className="mt-2 relative h-32 w-full overflow-hidden rounded-lg border bg-muted">
                {/* biome-ignore lint/performance/noImgElement: Capa suporta URLs externas arbitrárias */}
                <img
                  src={previewSrc}
                  alt={title || "Prévia da capa"}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!title.trim()}
              className="cursor-pointer"
            >
              {initialWiki ? "Salvar alterações" : "Criar Wiki"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
