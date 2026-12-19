"use client";

import {
  AtSign,
  Bold,
  Code,
  Columns2,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  PencilLine,
  Quote,
  Table,
} from "lucide-react";
import { useRef, useState } from "react";
import { RichMarkdown } from "@/components/rich-markdown";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { buildWikiNoteMarkdownLink, type WikiNote } from "../domain/types";
import { WikiMentionModal } from "./wiki-mention-modal";

type EditorMode = "write" | "split" | "preview";

interface WikiMarkdownEditorProps {
  wikiId: string;
  currentNoteId?: string;
  wikiNotes: WikiNote[];
  value: string;
  onChange: (value: string) => void;
}

const TABLE_SNIPPET = `\n| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Valor A | Valor B |\n`;

export function WikiMarkdownEditor({
  wikiId,
  currentNoteId,
  wikiNotes,
  value,
  onChange,
}: WikiMarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<EditorMode>("split");
  const [isMentionOpen, setIsMentionOpen] = useState(false);
  const mentionAnchorRef = useRef<{ start: number; end: number } | null>(null);

  const restoreCursor = (pos: number) => {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.selectionStart = pos;
      textarea.selectionEnd = pos;
    });
  };

  const applyWrap = (prefix: string, suffix: string, placeholder = "texto") => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.slice(start, end) || placeholder;
    const inserted = `${prefix}${selected}${suffix}`;
    const nextValue =
      textarea.value.slice(0, start) + inserted + textarea.value.slice(end);

    onChange(nextValue);
    restoreCursor(start + inserted.length);
  };

  const applyLinePrefix = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = textarea.value.slice(0, start);
    const lineStart = before.lastIndexOf("\n") + 1;
    const selectedBlock = textarea.value.slice(lineStart, end) || "item";
    const transformed = selectedBlock
      .split("\n")
      .map((line) => `${prefix}${line}`)
      .join("\n");

    const nextValue =
      textarea.value.slice(0, lineStart) +
      transformed +
      textarea.value.slice(end);
    onChange(nextValue);
    restoreCursor(lineStart + transformed.length);
  };

  const insertSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextValue =
      textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    onChange(nextValue);
    restoreCursor(start + snippet.length);
  };

  const openMentionFromButton = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      mentionAnchorRef.current = {
        start: textarea.selectionStart,
        end: textarea.selectionEnd,
      };
    } else {
      mentionAnchorRef.current = { start: value.length, end: value.length };
    }
    setIsMentionOpen(true);
  };

  const handleTextareaChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    const nextVal = event.target.value;
    const cursorPos = event.target.selectionStart;
    onChange(nextVal);

    // Gatilho automático ao digitar "@" no início da linha ou após espaço/pontuação
    if (
      nextVal.length === value.length + 1 &&
      cursorPos > 0 &&
      nextVal[cursorPos - 1] === "@"
    ) {
      const charBefore = cursorPos >= 2 ? nextVal[cursorPos - 2] : "";
      if (!charBefore || /[\s([{-]/.test(charBefore)) {
        mentionAnchorRef.current = { start: cursorPos - 1, end: cursorPos };
        setIsMentionOpen(true);
      }
    }
  };

  const handleSelectMention = (note: WikiNote) => {
    const linkMarkdown = buildWikiNoteMarkdownLink(wikiId, note);
    const anchor = mentionAnchorRef.current ?? {
      start: value.length,
      end: value.length,
    };

    const safeStart = Math.max(0, Math.min(anchor.start, value.length));
    const safeEnd = Math.max(safeStart, Math.min(anchor.end, value.length));
    const nextValue =
      value.slice(0, safeStart) + linkMarkdown + value.slice(safeEnd);

    onChange(nextValue);
    mentionAnchorRef.current = null;
    restoreCursor(safeStart + linkMarkdown.length);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <Label>Conteúdo (Markdown)</Label>
          <p className="text-[11px] text-muted-foreground">
            Digite{" "}
            <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
              @
            </kbd>{" "}
            para referenciar rapidamente outra nota desta wiki.
          </p>
        </div>

        {/* Alternador de visualização */}
        <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
              mode === "write"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <PencilLine className="h-3.5 w-3.5" />
            Escrever
          </button>
          <button
            type="button"
            onClick={() => setMode("split")}
            className={cn(
              "hidden lg:inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
              mode === "split"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Lado a lado
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
              mode === "preview"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            Visualizar
          </button>
        </div>
      </div>

      {/* Barra de formatação */}
      {mode !== "preview" && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("# ")}
            title="Título 1"
            className="cursor-pointer"
          >
            <Heading1 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("## ")}
            title="Título 2"
            className="cursor-pointer"
          >
            <Heading2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("### ")}
            title="Título 3"
            className="cursor-pointer"
          >
            <Heading3 className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-5 w-px bg-border" />

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyWrap("**", "**", "negrito")}
            title="Negrito"
            className="cursor-pointer"
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyWrap("*", "*", "itálico")}
            title="Itálico"
            className="cursor-pointer"
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyWrap("`", "`", "código")}
            title="Código inline"
            className="cursor-pointer"
          >
            <Code className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-5 w-px bg-border" />

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("- ")}
            title="Lista com marcadores"
            className="cursor-pointer"
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("1. ")}
            title="Lista numerada"
            className="cursor-pointer"
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyLinePrefix("> ")}
            title="Citação"
            className="cursor-pointer"
          >
            <Quote className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => applyWrap("[", "](https://)", "texto do link")}
            title="Link externo"
            className="cursor-pointer"
          >
            <LinkIcon className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => insertSnippet(TABLE_SNIPPET)}
            title="Inserir tabela"
            className="cursor-pointer"
          >
            <Table className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-5 w-px bg-border" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openMentionFromButton}
            className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
          >
            <AtSign className="h-3.5 w-3.5" />
            Referenciar nota
          </Button>
        </div>
      )}

      {/* Área de edição / preview */}
      <div
        className={cn(
          "grid gap-4",
          mode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1",
        )}
      >
        {mode !== "preview" && (
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={handleTextareaChange}
            placeholder={
              "# Resumo\n\nEscreva suas notas de campanha em Markdown...\n\nDica: digite @ para vincular outra nota desta wiki!"
            }
            className="min-h-96 font-mono text-sm leading-relaxed resize-y bg-background/90"
          />
        )}

        {(mode === "preview" || mode === "split") && (
          <div
            className={cn(
              "min-h-96 rounded-lg border bg-card/80 p-4 overflow-y-auto",
              mode === "split" && "hidden lg:block",
            )}
          >
            {value.trim() ? (
              <RichMarkdown content={value} />
            ) : (
              <p className="text-sm italic text-muted-foreground">
                A pré-visualização da nota aparecerá aqui...
              </p>
            )}
          </div>
        )}
      </div>

      <WikiMentionModal
        open={isMentionOpen}
        onOpenChange={setIsMentionOpen}
        notes={wikiNotes}
        excludeNoteId={currentNoteId}
        onSelectNote={handleSelectMention}
      />
    </div>
  );
}
