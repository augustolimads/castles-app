"use client";

import { Users, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { CharacterSheet } from "../../types";
import {
  MAX_PINNED_SHEET_GROUPS,
  usePinnedSheetGroups,
  useSheetGroups,
} from "../../use-sheet-groups";
import { useSheets } from "../../use-sheets";
import { TaleSpireMiniThumbnail } from "./talespire-mini-thumbnail";

export function FloatingGroupShortcuts() {
  const pathname = usePathname();
  const router = useRouter();
  const { sheets } = useSheets();
  const { groups } = useSheetGroups();
  const { pinnedGroupIds, unpinGroup } = usePinnedSheetGroups();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sheetsById = useMemo(
    () => new Map(sheets.map((sheet) => [sheet.id, sheet])),
    [sheets],
  );

  const groupsById = useMemo(
    () => new Map(groups.map((group) => [group.id, group])),
    [groups],
  );

  const pinnedEntries = useMemo(() => {
    return pinnedGroupIds
      .slice(0, MAX_PINNED_SHEET_GROUPS)
      .map((groupId) => {
        const group = groupsById.get(groupId);
        if (!group) return null;

        const groupSheets = group.sheetIds
          .map((sheetId) => sheetsById.get(sheetId))
          .filter((sheet): sheet is CharacterSheet => Boolean(sheet));

        return {
          group,
          firstSheet: groupSheets[0] ?? null,
          sheetCount: groupSheets.length,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [pinnedGroupIds, groupsById, sheetsById]);

  if (!mounted || pinnedEntries.length === 0) {
    return null;
  }

  const activeSheetId = pathname?.startsWith("/fichas/")
    ? pathname.slice("/fichas/".length).split("/")[0]
    : null;

  // Quando o botão flutuante de dados está oculto (/rolagens), ocupa bottom-5;
  // caso contrário, empilha acima do botão de dados (bottom-20).
  const isOnRolagensPage = pathname === "/rolagens";

  return (
    <nav
      aria-label="Atalhos flutuantes de grupos de fichas"
      className={cn(
        "fixed right-4 sm:right-5 z-40 flex flex-col items-end gap-2 pointer-events-none",
        isOnRolagensPage ? "bottom-5" : "bottom-20",
      )}
    >
      {pinnedEntries.map(({ group, firstSheet, sheetCount }) => {
        const isGroupActive = Boolean(
          activeSheetId && group.sheetIds.includes(activeSheetId),
        );

        const handleOpenGroup = () => {
          if (firstSheet) {
            router.push(`/fichas/${firstSheet.id}`);
          } else {
            router.push("/fichas");
          }
        };

        const tooltipText = firstSheet
          ? `Abrir "${firstSheet.name}" (1ª ficha do grupo ${group.name} · ${sheetCount} ${sheetCount === 1 ? "ficha" : "fichas"})`
          : `Grupo "${group.name}" vazio — abrir lista de fichas`;

        return (
          <div
            key={group.id}
            className={cn(
              "pointer-events-auto flex items-center gap-1 rounded-full border bg-card/95 pl-1.5 pr-1 py-1 text-card-foreground shadow-lg backdrop-blur transition hover:shadow-xl",
              isGroupActive
                ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                : "border-border",
            )}
          >
            <button
              type="button"
              onClick={handleOpenGroup}
              title={tooltipText}
              className="flex items-center gap-2 pr-1 text-left cursor-pointer min-w-0"
            >
              {firstSheet ? (
                <TaleSpireMiniThumbnail
                  portrait={firstSheet.portrait}
                  boardAssetId={firstSheet.taleSpireMiniAssetId}
                  size={28}
                  className="h-7 w-7 shrink-0 rounded-full border"
                  fallback={
                    <Avatar className="h-7 w-7 shrink-0 border">
                      <AvatarImage src={firstSheet.portrait} />
                      <AvatarFallback className="text-[10px] font-semibold">
                        {firstSheet.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  }
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-muted text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                </div>
              )}

              <span className="max-w-28 truncate text-xs font-semibold">
                {group.name}
              </span>
            </button>

            <button
              type="button"
              onClick={() => unpinGroup(group.id)}
              title={`Fechar atalho do grupo "${group.name}"`}
              aria-label={`Fechar atalho do grupo ${group.name}`}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </nav>
  );
}
