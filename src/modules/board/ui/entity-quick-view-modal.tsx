"use client";

import {
  BookMarked,
  BookSearch,
  ExternalLink,
  FileSpreadsheet,
  Heart,
  Shield,
  Swords,
  Wind,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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
import { useAuth } from "@/modules/auth/use-auth";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import { setAttributeMod } from "@/modules/fichas/attributeLogic";
import { loadCharacterData } from "@/modules/fichas/stores/character";
import { useWikiStore } from "@/modules/wiki/data/wiki-store";
import {
  getWikiNoteUrl,
  WIKI_NOTE_CATEGORY_LABELS,
} from "@/modules/wiki/domain/types";
import type { BoardItem } from "../domain/types";

interface EntityQuickViewModalProps {
  item: BoardItem | null;
  onClose: () => void;
}

const ATTR_LABELS: Array<{
  key: "str" | "dex" | "con" | "int" | "wis" | "cha";
  label: string;
}> = [
  { key: "str", label: "FOR" },
  { key: "dex", label: "DES" },
  { key: "con", label: "CON" },
  { key: "int", label: "INT" },
  { key: "wis", label: "SAB" },
  { key: "cha", label: "CAR" },
];

export function EntityQuickViewModal({
  item,
  onClose,
}: EntityQuickViewModalProps) {
  const { user, initialized } = useAuth();
  const entities = useCompendiumStore((s) => s.entities);
  const ensureSyncedForUser = useCompendiumStore((s) => s.ensureSyncedForUser);
  const wikis = useWikiStore((s) => s.wikis);
  const notes = useWikiStore((s) => s.notes);

  useEffect(() => {
    if (item?.entityKind === "compendium" && initialized) {
      ensureSyncedForUser(user?.uid ?? null);
    }
  }, [item?.entityKind, initialized, user?.uid, ensureSyncedForUser]);

  const sheetData = useMemo(() => {
    if (!item || item.entityKind !== "sheet" || !item.entityId) return null;
    return loadCharacterData(item.entityId);
  }, [item]);

  const compendiumEntry = useMemo(() => {
    if (!item || item.entityKind !== "compendium" || !item.entityId)
      return null;
    return (
      entities.find((e) => e.id === item.entityId) ??
      entities.find((e) => e.originId === item.entityId) ??
      null
    );
  }, [item, entities]);

  const wikiNote = useMemo(() => {
    if (!item || item.entityKind !== "wiki" || !item.entityId) return null;
    return notes[item.entityId] ?? null;
  }, [item, notes]);

  if (!item || item.kind !== "entity") return null;

  const fullUrl =
    item.entityKind === "sheet" && item.entityId
      ? `/fichas/${item.entityId}`
      : item.entityKind === "compendium" && item.entityId
        ? `/compendium/${item.entityId}`
        : item.entityKind === "wiki" && item.entityId
          ? getWikiNoteUrl(wikiNote?.wikiId ?? item.wikiId ?? "", item.entityId)
          : null;

  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {item.entityKind === "sheet" && (
              <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" />
            )}
            {item.entityKind === "compendium" && (
              <BookSearch className="h-4 w-4 text-primary shrink-0" />
            )}
            {item.entityKind === "wiki" && (
              <BookMarked className="h-4 w-4 text-primary shrink-0" />
            )}
            <span>
              {sheetData?.character.name ||
                compendiumEntry?.name ||
                wikiNote?.title ||
                item.text}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {item.badge || "Consulta Rápida"}
            {item.subtitle ? ` · ${item.subtitle}` : ""}
          </DialogDescription>
        </DialogHeader>

        {/* FICHA DE PERSONAGEM / NPC / MONSTRO */}
        {item.entityKind === "sheet" && (
          <div className="space-y-4">
            {!sheetData ? (
              <p className="text-xs text-muted-foreground">
                Ficha não encontrada no armazenamento local.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {sheetData.character.info.race && (
                    <Badge variant="secondary">
                      {sheetData.character.info.race}
                    </Badge>
                  )}
                  {sheetData.character.info.charClass && (
                    <Badge variant="secondary">
                      {sheetData.character.info.charClass} Nv.{" "}
                      {sheetData.character.info.level || 1}
                    </Badge>
                  )}
                  {sheetData.character.info.disposition && (
                    <Badge variant="outline">
                      {sheetData.character.info.disposition}
                    </Badge>
                  )}
                  {sheetData.character.info.title && (
                    <Badge variant="outline">
                      {sheetData.character.info.title}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                    <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                      <Heart className="h-3 w-3 text-rose-500" /> PV
                    </div>
                    <div className="text-base font-bold font-mono">
                      {sheetData.character.hp.current}/
                      {sheetData.character.hp.max}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                    <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                      <Shield className="h-3 w-3 text-sky-500" /> CA
                    </div>
                    <div className="text-base font-bold font-mono">
                      {sheetData.character.ac.main}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                    <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                      <Swords className="h-3 w-3 text-amber-500" /> BA
                    </div>
                    <div className="text-base font-bold font-mono">
                      +{sheetData.character.stats.bth}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/25 p-2.5 text-center">
                    <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                      <Wind className="h-3 w-3 text-emerald-500" /> Vel.
                    </div>
                    <div className="text-base font-bold font-mono">
                      {sheetData.character.stats.speed || "30ft"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {ATTR_LABELS.map(({ key, label }) => {
                    const attr = sheetData.character.attr[key];
                    const mod = setAttributeMod(Number(attr?.value ?? 10));
                    const isPrimary = attr?.type === 1;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border bg-card px-2 py-2 text-center"
                      >
                        <div className="text-[10px] font-semibold text-muted-foreground">
                          {label} {isPrimary ? "★" : ""}
                        </div>
                        <div className="text-sm font-bold font-mono">
                          {attr?.value ?? 10}
                        </div>
                        <div className="text-[11px] font-mono text-primary">
                          {mod}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {sheetData.character.tracking.conditions?.trim() && (
                  <div className="text-xs">
                    <span className="font-semibold">Condições:</span>{" "}
                    <span className="text-muted-foreground">
                      {sheetData.character.tracking.conditions}
                    </span>
                  </div>
                )}

                {sheetData.character.notes?.trim() && (
                  <div className="rounded-lg border bg-muted/20 p-3 prose prose-sm dark:prose-invert max-w-none text-xs">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {sheetData.character.notes}
                    </ReactMarkdown>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* COMPENDIUM */}
        {item.entityKind === "compendium" && (
          <div className="space-y-3">
            {!compendiumEntry ? (
              <p className="text-xs text-muted-foreground">
                Registro não encontrado no Compendium (aguarde o sync se acabou
                de abrir o app).
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="capitalize">
                    {compendiumEntry.category}
                  </Badge>
                  {compendiumEntry.tags.slice(0, 6).map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[11px]">
                      {tag}
                    </Badge>
                  ))}
                </div>

                {compendiumEntry.shortDescription && (
                  <p className="text-xs font-medium text-foreground">
                    {compendiumEntry.shortDescription}
                  </p>
                )}

                {compendiumEntry.category === "monstros" && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-lg border bg-muted/20 p-2">
                      <span className="text-[10px] text-muted-foreground block">
                        Nível / PV
                      </span>
                      <span className="font-mono font-semibold">
                        Nv. {compendiumEntry.level} · {compendiumEntry.hp} PV
                      </span>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-2">
                      <span className="text-[10px] text-muted-foreground block">
                        CA
                      </span>
                      <span className="font-mono font-semibold">
                        {compendiumEntry.ac}
                      </span>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-2">
                      <span className="text-[10px] text-muted-foreground block">
                        Movimento
                      </span>
                      <span className="font-semibold">
                        {compendiumEntry.movement || "—"}
                      </span>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-2">
                      <span className="text-[10px] text-muted-foreground block">
                        XP / Disp.
                      </span>
                      <span className="font-semibold">
                        {compendiumEntry.xp || "—"} ·{" "}
                        {compendiumEntry.disposition || "—"}
                      </span>
                    </div>
                  </div>
                )}

                {compendiumEntry.category === "itens" && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline" className="font-mono">
                      Custo: {compendiumEntry.gold ?? 0} PO
                    </Badge>
                    <Badge variant="outline" className="font-mono">
                      EV: {compendiumEntry.ev ?? 0}
                    </Badge>
                    {compendiumEntry.effect && (
                      <Badge variant="secondary">
                        {compendiumEntry.effect}
                      </Badge>
                    )}
                  </div>
                )}

                {compendiumEntry.completeDescription && (
                  <div className="rounded-lg border bg-muted/20 p-3 prose prose-sm dark:prose-invert max-w-none text-xs">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {compendiumEntry.completeDescription}
                    </ReactMarkdown>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* WIKI */}
        {item.entityKind === "wiki" && (
          <div className="space-y-3">
            {!wikiNote ? (
              <p className="text-xs text-muted-foreground">
                Nota de Wiki não encontrada.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary">
                    {wikis[wikiNote.wikiId]?.title ?? "Wiki"}
                  </Badge>
                  <Badge variant="outline">
                    {WIKI_NOTE_CATEGORY_LABELS[wikiNote.category] ?? "Nota"}
                  </Badge>
                  {wikiNote.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[11px]">
                      #{tag}
                    </Badge>
                  ))}
                </div>

                {wikiNote.content ? (
                  <div className="rounded-lg border bg-muted/20 p-3 prose prose-sm dark:prose-invert max-w-none text-xs">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {wikiNote.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Esta nota ainda não possui conteúdo.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Fechar
          </Button>
          {fullUrl && (
            <Button asChild className="gap-1.5">
              <Link href={fullUrl}>
                <ExternalLink className="h-4 w-4" />
                Abrir página completa
              </Link>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
