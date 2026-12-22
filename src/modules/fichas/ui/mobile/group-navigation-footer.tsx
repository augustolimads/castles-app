"use client";

import { Backpack, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GroupBagModal } from "@/modules/containers/ui/group-bag-modal";
import {
  findGroupContainer,
  useContainers,
} from "@/modules/containers/use-containers";
import { useSheetGroups } from "../../use-sheet-groups";
import { useSheets } from "../../use-sheets";

interface GroupNavigationFooterProps {
  currentSheetId: string;
}

export function GroupNavigationFooter({
  currentSheetId,
}: GroupNavigationFooterProps) {
  const router = useRouter();
  const { sheets } = useSheets();
  const { groups } = useSheetGroups();
  const { containers } = useContainers();
  const [isBagOpen, setIsBagOpen] = useState(false);

  const sheetsById = useMemo(() => {
    return new Map(sheets.map((sheet) => [sheet.id, sheet]));
  }, [sheets]);

  const currentGroup = useMemo(() => {
    return groups.find((group) => group.sheetIds.includes(currentSheetId));
  }, [groups, currentSheetId]);

  const groupContainer = useMemo(
    () => (currentGroup ? findGroupContainer(containers, currentGroup) : null),
    [containers, currentGroup],
  );
  const bagItemsCount = groupContainer?.items.length ?? 0;

  const sameGroupSheets = useMemo(() => {
    if (!currentGroup) {
      const current = sheetsById.get(currentSheetId);
      return current ? [current] : [];
    }

    return currentGroup.sheetIds
      .map((sheetId) => sheetsById.get(sheetId))
      .filter((sheet): sheet is NonNullable<typeof sheet> => Boolean(sheet));
  }, [currentGroup, currentSheetId, sheetsById]);

  const handleGoToList = () => {
    router.push("/fichas");
  };

  const handleGoToSheet = (sheetId: string) => {
    if (sheetId === currentSheetId) return;
    router.push(`/fichas/${sheetId}`);
  };

  if (sameGroupSheets.length === 0) return null;

  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex max-w-5xl items-center gap-2 sm:gap-3 px-3 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleGoToList}
            className="shrink-0 cursor-pointer"
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            Grupos
          </Button>

          {currentGroup && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsBagOpen(true)}
              title={`Abrir bagagem do grupo "${currentGroup.name}"`}
              aria-label={`Abrir bagagem do grupo ${currentGroup.name}`}
              className="shrink-0 gap-1.5 cursor-pointer"
            >
              <Backpack className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Bagagem</span>
              {bagItemsCount > 0 && (
                <Badge
                  variant="secondary"
                  className="h-4 min-w-4 px-1 text-[10px] tabular-nums"
                >
                  {bagItemsCount}
                </Badge>
              )}
            </Button>
          )}

          <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1">
            {sameGroupSheets.map((sheet) => {
              const isActive = sheet.id === currentSheetId;

              return (
                <button
                  key={sheet.id}
                  type="button"
                  onClick={() => handleGoToSheet(sheet.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-2 py-1 text-left transition-colors cursor-pointer ${
                    isActive ? "border-primary bg-primary/10" : "border-border"
                  }`}
                  aria-label={`Abrir ficha de ${sheet.name}`}
                >
                  <Avatar size="sm">
                    <AvatarImage src={sheet.portrait} />
                    <AvatarFallback>
                      {sheet.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="max-w-24 truncate text-xs font-medium">
                    {sheet.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <GroupBagModal
        group={currentGroup ?? null}
        open={isBagOpen}
        onOpenChange={setIsBagOpen}
      />
    </>
  );
}
