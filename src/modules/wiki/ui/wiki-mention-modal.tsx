"use client";

import { AtSign, FileText, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import {
  extractMarkdownExcerpt,
  WIKI_NOTE_CATEGORY_LABELS,
  type WikiNote,
} from "../domain/types";

interface WikiMentionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: WikiNote[];
  excludeNoteId?: string;
  onSelectNote: (note: WikiNote) => void;
}

export function WikiMentionModal({
  open,
  onOpenChange,
  notes,
  excludeNoteId,
  onSelectNote,
}: WikiMentionModalProps) {
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const filteredNotes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return notes
      .filter((note) => note.id !== excludeNoteId)
      .filter((note) => {
        if (!term) return true;
        return (
          note.title.toLowerCase().includes(term) ||
          WIKI_NOTE_CATEGORY_LABELS[note.category]
            .toLowerCase()
            .includes(term) ||
          note.tags.some((t) => t.toLowerCase().includes(term))
        );
      })
      .sort((a, b) =>
        a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
      );
  }, [notes, excludeNoteId, search]);

  useEffect(() => {
    if (open) {
      setSearch("");
      setHighlightedIndex(0);
    }
  }, [open]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredNotes.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredNotes.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex(
        (prev) => (prev - 1 + filteredNotes.length) % filteredNotes.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filteredNotes[highlightedIndex];
      if (target) {
        onSelectNote(target);
        onOpenChange(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AtSign className="h-5 w-5 text-primary" />
            Referenciar nota da Wiki
          </DialogTitle>
          <DialogDescription>
            Escolha uma nota desta campanha para inserir um link com preview
            automático.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            autoFocus
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setHighlightedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar por título, categoria ou tag..."
            className="pl-9"
          />
        </div>

        <div className="flex-1 overflow-y-auto min-h-48 max-h-80 space-y-1.5 pr-1">
          {filteredNotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-muted-foreground gap-2">
              <FileText className="h-6 w-6 opacity-50" />
              <p>
                {notes.filter((n) => n.id !== excludeNoteId).length === 0
                  ? "Ainda não há outras notas nesta wiki para referenciar."
                  : "Nenhuma nota encontrada com esse filtro."}
              </p>
            </div>
          ) : (
            filteredNotes.map((note, idx) => {
              const thumbSrc = note.image
                ? resolveThumbnailSrc(note.image)
                : null;
              const excerpt = extractMarkdownExcerpt(note.content, 90);
              const isHighlighted = idx === highlightedIndex;

              return (
                <button
                  key={note.id}
                  type="button"
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    onSelectNote(note);
                    onOpenChange(false);
                  }}
                  className={cn(
                    "w-full flex items-start gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer",
                    isHighlighted
                      ? "border-amber-500/50 bg-accent/70"
                      : "bg-card/70 hover:bg-accent/50",
                  )}
                >
                  {thumbSrc ? (
                    // biome-ignore lint/performance/noImgElement: Imagens de nota podem usar URLs arbitrárias
                    <img
                      src={thumbSrc}
                      alt={note.title}
                      className="h-10 w-10 rounded-md border object-cover shrink-0 bg-muted"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-md border bg-muted/60 flex items-center justify-center shrink-0 text-muted-foreground">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">
                        {note.title}
                      </span>
                      <Badge
                        variant="secondary"
                        className="text-[10px] shrink-0"
                      >
                        {WIKI_NOTE_CATEGORY_LABELS[note.category]}
                      </Badge>
                    </div>
                    {excerpt && (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {excerpt}
                      </p>
                    )}
                    {note.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {note.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] text-muted-foreground"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
