"use client";

import { Table2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown, {
  type Components,
  defaultUrlTransform,
} from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { useRollTablesStore } from "@/modules/tabelas/data/roll-tables-store";
import {
  buildRollTableLinkIndex,
  isRollTableInternalHref,
  remarkRollTableLinks,
} from "@/modules/tabelas/domain/table-markdown-links";
import {
  isTaleSpireDeeplink,
  taleSpireMarkdownSanitizeSchema,
} from "@/modules/talespire";
import { parseWikiNoteHref } from "@/modules/wiki/domain/types";
import { WikiNoteLink } from "@/modules/wiki/ui/wiki-note-link";

export interface RichMarkdownProps {
  content: string;
  variant?: "default" | "compact";
}

function buildMarkdownComponents(variant: "default" | "compact"): Components {
  const isCompact = variant === "compact";

  return {
    a: ({ href, title, children, ...props }) => {
      const wikiRef = parseWikiNoteHref(href);
      if (href && wikiRef) {
        return (
          <WikiNoteLink
            wikiId={wikiRef.wikiId}
            noteId={wikiRef.noteId}
            href={href}
          >
            {children}
          </WikiNoteLink>
        );
      }

      if (href && isRollTableInternalHref(href)) {
        return (
          <Link
            href={href}
            title={title}
            className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[0.92em] font-medium text-primary no-underline transition-colors hover:border-primary/45 hover:bg-primary/20 align-baseline"
          >
            <Table2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{children}</span>
          </Link>
        );
      }

      const isTs = isTaleSpireDeeplink(href);
      return (
        <a
          {...props}
          href={href}
          title={title}
          target={isTs ? undefined : "_blank"}
          rel={isTs ? undefined : "noreferrer"}
          className={
            isTs
              ? "inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-primary underline decoration-primary/50 hover:bg-primary/20"
              : "text-primary underline hover:opacity-80"
          }
        >
          {children}
        </a>
      );
    },
    h1: ({ ...props }) => (
      <h1
        {...props}
        className={
          isCompact
            ? "mt-3 mb-2 text-base font-bold"
            : "mb-4 border-b pb-2 text-3xl font-extrabold tracking-tight"
        }
      />
    ),
    h2: ({ ...props }) => (
      <h2
        {...props}
        className={
          isCompact
            ? "mt-3 mb-1.5 text-sm font-bold"
            : "mb-3 mt-6 text-2xl font-bold"
        }
      />
    ),
    h3: ({ ...props }) => (
      <h3
        {...props}
        className={
          isCompact
            ? "mt-2.5 mb-1 text-sm font-semibold"
            : "mb-2 mt-4 text-xl font-semibold"
        }
      />
    ),
    p: ({ ...props }) => (
      <p
        {...props}
        className={
          isCompact
            ? "mb-2.5 last:mb-0"
            : "mb-4 leading-7 text-foreground/95 last:mb-0"
        }
      />
    ),
    ul: ({ ...props }) => (
      <ul
        {...props}
        className={
          isCompact
            ? "mb-2.5 list-disc space-y-0.5 pl-5"
            : "mb-4 list-disc space-y-1 pl-6"
        }
      />
    ),
    ol: ({ ...props }) => (
      <ol
        {...props}
        className={
          isCompact
            ? "mb-2.5 list-decimal space-y-0.5 pl-5"
            : "mb-4 list-decimal space-y-1 pl-6"
        }
      />
    ),
    blockquote: ({ ...props }) => (
      <blockquote
        {...props}
        className="mb-4 border-l-3 border-primary/50 bg-muted/35 pl-4 pr-3 py-2 italic text-muted-foreground rounded-r-md"
      />
    ),
    code: ({ className, children, ...props }) => {
      const isBlock = Boolean(className);
      if (isBlock) {
        return (
          <code {...props} className={className}>
            {children}
          </code>
        );
      }
      return (
        <code
          {...props}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]"
        >
          {children}
        </code>
      );
    },
    pre: ({ ...props }) => (
      <pre
        {...props}
        className="mb-4 overflow-x-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-relaxed"
      />
    ),
    table: ({ ...props }) => (
      <div
        className={
          isCompact
            ? "mb-2.5 overflow-x-auto rounded border"
            : "mb-4 overflow-x-auto rounded border"
        }
      >
        <table
          {...props}
          className={
            isCompact
              ? "w-full border-collapse text-left text-xs"
              : "w-full border-collapse text-left"
          }
        />
      </div>
    ),
    th: ({ ...props }) => (
      <th
        {...props}
        className={
          isCompact
            ? "border-b bg-muted px-2 py-1 font-semibold"
            : "border-b bg-muted/40 px-3 py-2 font-semibold"
        }
      />
    ),
    td: ({ ...props }) => (
      <td
        {...props}
        className={
          isCompact ? "border-b px-2 py-1" : "border-b px-3 py-2 align-top"
        }
      />
    ),
  };
}

const DEFAULT_COMPONENTS = buildMarkdownComponents("default");
const COMPACT_COMPONENTS = buildMarkdownComponents("compact");

function richMarkdownUrlTransform(url: string): string {
  if (isTaleSpireDeeplink(url)) {
    return url;
  }
  return defaultUrlTransform(url);
}

export function RichMarkdown({
  content,
  variant = "default",
}: RichMarkdownProps) {
  const tablesMap = useRollTablesStore((state) => state.tables);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const tableLinkIndex = useMemo(
    () => buildRollTableLinkIndex(mounted ? Object.values(tablesMap) : []),
    [mounted, tablesMap],
  );

  const remarkPlugins = useMemo(
    () => [remarkGfm, () => remarkRollTableLinks(tableLinkIndex)],
    [tableLinkIndex],
  );

  const rehypePlugins = useMemo(
    () =>
      [
        [rehypeSanitize, taleSpireMarkdownSanitizeSchema],
      ] as React.ComponentProps<typeof ReactMarkdown>["rehypePlugins"],
    [],
  );

  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      urlTransform={richMarkdownUrlTransform}
      components={
        variant === "compact" ? COMPACT_COMPONENTS : DEFAULT_COMPONENTS
      }
    >
      {content}
    </ReactMarkdown>
  );
}
