"use client";

import { BookOpen, ExternalLink, FileText, Tag } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Badge } from "@/components/ui/badge";
import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import { useWikiStore } from "../data/wiki-store";
import {
  extractMarkdownExcerpt,
  WIKI_NOTE_CATEGORY_LABELS,
} from "../domain/types";

interface WikiNoteLinkProps {
  wikiId: string;
  noteId: string;
  href: string;
  children: ReactNode;
}

export function WikiNoteLink({
  wikiId,
  noteId,
  href,
  children,
}: WikiNoteLinkProps) {
  const note = useWikiStore((state) => state.notes[noteId]);
  const wiki = useWikiStore((state) => state.wikis[wikiId]);
  const triggerRef = useRef<HTMLAnchorElement | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: "top" | "bottom";
  } | null>(null);

  const clearCloseTimer = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const cardWidth = 320;
    const estimatedHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight
        ? "top"
        : "bottom";

    const clampedLeft = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - cardWidth - 12),
    );
    const top = placement === "bottom" ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left: clampedLeft, placement });
  };

  const handleOpen = () => {
    clearCloseTimer();
    updatePosition();
    setIsOpen(true);
  };

  const handleScheduleClose = () => {
    clearCloseTimer();
    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 140);
  };

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
        closeTimeoutRef.current = null;
      }
    };
  }, []);

  const isMissing = !note || note.wikiId !== wikiId;
  const thumbSrc = note?.image ? resolveThumbnailSrc(note.image) : null;
  const excerpt = note ? extractMarkdownExcerpt(note.content, 180) : "";

  return (
    <>
      <Link
        ref={triggerRef}
        href={href}
        onMouseEnter={handleOpen}
        onMouseLeave={handleScheduleClose}
        onFocus={handleOpen}
        onBlur={handleScheduleClose}
        className={
          isMissing
            ? "inline-flex items-center gap-1 rounded-md border border-dashed border-destructive/40 bg-destructive/5 px-1.5 py-0.5 text-[0.92em] font-medium text-destructive/80 no-underline align-baseline"
            : "inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[0.92em] font-semibold text-amber-800 dark:text-amber-300 no-underline transition-colors hover:border-amber-500/60 hover:bg-amber-500/20 align-baseline"
        }
      >
        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{children}</span>
      </Link>

      {isOpen &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={handleScheduleClose}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: 320,
              transform:
                coords.placement === "top" ? "translateY(-100%)" : undefined,
              zIndex: 70,
            }}
            className="rounded-xl border border-amber-500/35 bg-popover text-popover-foreground shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150"
          >
            {isMissing ? (
              <div className="p-3 space-y-1 text-xs">
                <p className="font-semibold text-destructive">
                  Nota referenciada não encontrada
                </p>
                <p className="text-muted-foreground">
                  Esta nota pode ter sido excluída ou movida de outra wiki.
                </p>
              </div>
            ) : (
              <div>
                {thumbSrc && (
                  <div className="relative h-28 w-full overflow-hidden border-b bg-muted">
                    {/* biome-ignore lint/performance/noImgElement: Preview aceita URLs externas arbitrárias de campanha */}
                    <img
                      src={thumbSrc}
                      alt={note.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm leading-snug truncate">
                        {note.title}
                      </p>
                      {wiki && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                          <BookOpen className="h-3 w-3 shrink-0" />
                          {wiki.title}
                        </p>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {WIKI_NOTE_CATEGORY_LABELS[note.category]}
                    </Badge>
                  </div>

                  {excerpt ? (
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                      {excerpt}
                    </p>
                  ) : (
                    <p className="text-xs italic text-muted-foreground">
                      Sem conteúdo escrito ainda.
                    </p>
                  )}

                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <Tag className="h-3 w-3 text-muted-foreground shrink-0" />
                      {note.tags.slice(0, 4).map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          #{tag}
                        </Badge>
                      ))}
                      {note.tags.length > 4 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{note.tags.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-1 border-t pt-1.5 text-[11px] font-medium text-primary">
                    <span>Clique para abrir a nota</span>
                    <ExternalLink className="h-3 w-3" />
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
