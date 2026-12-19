"use client";

import { Save, Tag, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { IconPickerButton } from "@/components/icon-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import type { WikiNoteInput } from "../data/wiki-store";
import {
  normalizeWikiTags,
  parseWikiTagsInput,
  WIKI_NOTE_CATEGORIES,
  WIKI_NOTE_CATEGORY_LABELS,
  type WikiNote,
  type WikiNoteCategory,
} from "../domain/types";
import { WikiMarkdownEditor } from "./wiki-markdown-editor";

interface WikiNoteFormProps {
  wikiId: string;
  wikiNotes: WikiNote[];
  initialNote?: WikiNote;
  submitLabel?: string;
  onSubmit: (input: WikiNoteInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function WikiNoteForm({
  wikiId,
  wikiNotes,
  initialNote,
  submitLabel = "Salvar nota",
  onSubmit,
  onCancel,
  onDelete,
}: WikiNoteFormProps) {
  const [title, setTitle] = useState(initialNote?.title ?? "");
  const [category, setCategory] = useState<WikiNoteCategory>(
    initialNote?.category ?? "lore",
  );
  const [image, setImage] = useState(initialNote?.image ?? "");
  const [tagsInput, setTagsInput] = useState(
    (initialNote?.tags ?? []).join(", "),
  );
  const [content, setContent] = useState(initialNote?.content ?? "");

  const currentTags = useMemo(() => parseWikiTagsInput(tagsInput), [tagsInput]);

  const suggestedTags = useMemo(() => {
    const allTags = new Set<string>();
    for (const note of wikiNotes) {
      for (const tag of note.tags) {
        allTags.add(tag);
      }
    }
    return Array.from(allTags)
      .filter((t) => !currentTags.includes(t))
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .slice(0, 12);
  }, [wikiNotes, currentTags]);

  const previewSrc = image.trim() ? resolveThumbnailSrc(image.trim()) : null;

  const handleAddSuggestedTag = (tag: string) => {
    const next = normalizeWikiTags([...currentTags, tag]);
    setTagsInput(next.join(", "));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;

    onSubmit({
      title: title.trim(),
      category,
      image: image.trim(),
      tags: parseWikiTagsInput(tagsInput),
      content,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Metadados principais */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="wiki-note-title">
            Título da nota <span className="text-destructive">*</span>
          </Label>
          <Input
            id="wiki-note-title"
            autoFocus={!initialNote}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Barão Aldric de Montfort"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wiki-note-category">Categoria</Label>
          <Select
            value={category}
            onValueChange={(val) => setCategory(val as WikiNoteCategory)}
          >
            <SelectTrigger id="wiki-note-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WIKI_NOTE_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {WIKI_NOTE_CATEGORY_LABELS[cat]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Imagem e Tags */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="wiki-note-image">Imagem (URL ou ícone)</Label>
          <div className="flex items-center gap-2">
            <Input
              id="wiki-note-image"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://... ou escolha um ícone"
            />
            <IconPickerButton
              value={image}
              onSelect={setImage}
              modalTitle="Escolher imagem da nota"
            />
          </div>
          {previewSrc && (
            <div className="mt-2 flex items-center gap-3 rounded-lg border bg-muted/30 p-2">
              {/* biome-ignore lint/performance/noImgElement: Suporta URLs externas arbitrárias */}
              <img
                src={previewSrc}
                alt={title || "Prévia"}
                className="h-14 w-14 rounded-md border object-cover bg-muted shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">Prévia da imagem</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {image}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setImage("")}
                title="Remover imagem"
                className="cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wiki-note-tags" className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-muted-foreground" />
            Tags (separadas por vírgula)
          </Label>
          <Input
            id="wiki-note-tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="ex.: nobreza, aliado, capital"
          />

          {currentTags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {currentTags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-[11px]">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          {suggestedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-1">
              <span className="text-[11px] text-muted-foreground mr-1">
                Existentes:
              </span>
              {suggestedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddSuggestedTag(tag)}
                  className="rounded-full border border-dashed px-2 py-0.5 text-[10px] text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors cursor-pointer"
                >
                  + #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Editor Markdown com gatilho @ */}
      <WikiMarkdownEditor
        wikiId={wikiId}
        currentNoteId={initialNote?.id}
        wikiNotes={wikiNotes}
        value={content}
        onChange={setContent}
      />

      {/* Ações */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <div>
          {onDelete && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onDelete}
              className="gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Excluir nota
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={!title.trim()}
            className="gap-1.5 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
