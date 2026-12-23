"use client";

import {
  Backpack,
  ChevronsDownUp,
  ChevronsUpDown,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { GroupBagModal } from "@/modules/containers/ui/group-bag-modal";
import {
  findGroupContainer,
  useContainers,
} from "@/modules/containers/use-containers";
import type { CharacterSheet } from "../../types";
import {
  DEFAULT_SHEET_GROUP_ID,
  MAX_PINNED_SHEET_GROUPS,
  type SheetGroup,
  usePinnedSheetGroups,
  useSheetGroups,
} from "../../use-sheet-groups";
import { useSheets } from "../../use-sheets";
import { CreateMonsterDialog } from "./create-monster-dialog";
import { CreateSheetDialog } from "./create-sheet-dialog";
import { SheetCard } from "./sheet-card";

const COLLAPSED_GROUPS_STORAGE_KEY = "fichas-collapsed-groups";
const LEGACY_UNGROUPED_ACCORDION_ID = "__legacy-ungrouped__";

export function SheetsContent() {
  const { sheets, addSheet, deleteSheet } = useSheets();
  const { groups, createGroup, deleteGroup, renameGroup, assignSheetToGroup } =
    useSheetGroups();
  const { pinnedGroupIds, pinGroup, unpinGroup } = usePinnedSheetGroups();
  const { containers } = useContainers();
  const [newGroupName, setNewGroupName] = useState("");
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState("");
  const [bagModalGroupId, setBagModalGroupId] = useState<string | null>(null);
  const [draggedSheetId, setDraggedSheetId] = useState<string | null>(null);
  const [dropTargetGroupId, setDropTargetGroupId] = useState<string | null>(
    null,
  );
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COLLAPSED_GROUPS_STORAGE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        setCollapsedGroupIds(
          parsed.filter((id): id is string => typeof id === "string"),
        );
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const persistCollapsedIds = (next: string[]) => {
    setCollapsedGroupIds(next);
    try {
      localStorage.setItem(COLLAPSED_GROUPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const activeBagGroup: SheetGroup | null = useMemo(
    () =>
      bagModalGroupId
        ? (groups.find((g) => g.id === bagModalGroupId) ?? null)
        : null,
    [bagModalGroupId, groups],
  );

  const sortedSheets = useMemo(() => {
    return [...sheets].sort((a, b) => b.createdAt - a.createdAt);
  }, [sheets]);

  const sheetsById = useMemo(
    () => new Map(sortedSheets.map((sheet) => [sheet.id, sheet])),
    [sortedSheets],
  );

  const groupedSheets = useMemo(() => {
    return groups.map((group) => ({
      group,
      sheets: group.sheetIds
        .map((sheetId) => sheetsById.get(sheetId))
        .filter((sheet): sheet is CharacterSheet => Boolean(sheet)),
    }));
  }, [groups, sheetsById]);

  const assignedSheetIds = useMemo(() => {
    return new Set(groups.flatMap((group) => group.sheetIds));
  }, [groups]);

  const legacyUngrouped = useMemo(() => {
    return sortedSheets.filter((sheet) => !assignedSheetIds.has(sheet.id));
  }, [sortedSheets, assignedSheetIds]);

  const allAccordionIds = useMemo(() => {
    const ids = groupedSheets.map(({ group }) => group.id);
    if (legacyUngrouped.length > 0) {
      ids.push(LEGACY_UNGROUPED_ACCORDION_ID);
    }
    return ids;
  }, [groupedSheets, legacyUngrouped.length]);

  const openAccordionIds = useMemo(() => {
    const collapsedSet = new Set(collapsedGroupIds);
    return allAccordionIds.filter((id) => !collapsedSet.has(id));
  }, [allAccordionIds, collapsedGroupIds]);

  const handleAccordionChange = (nextOpenIds: string[]) => {
    const nextOpenSet = new Set(nextOpenIds);
    const nextCollapsed = allAccordionIds.filter((id) => !nextOpenSet.has(id));
    persistCollapsedIds(nextCollapsed);
  };

  const allExpanded =
    allAccordionIds.length > 0 &&
    openAccordionIds.length === allAccordionIds.length;

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      persistCollapsedIds(allAccordionIds);
    } else {
      persistCollapsedIds([]);
    }
  };

  const handleCreateGroup = () => {
    if (!newGroupName.trim()) return;

    createGroup(newGroupName);
    setNewGroupName("");
    setShowNewGroupInput(false);
  };

  const startRenameGroup = (groupId: string, groupName: string) => {
    if (groupId === DEFAULT_SHEET_GROUP_ID) return;
    setEditingGroupId(groupId);
    setEditingGroupName(groupName);
  };

  const handleRenameGroup = () => {
    if (!editingGroupId || !editingGroupName.trim()) {
      setEditingGroupId(null);
      setEditingGroupName("");
      return;
    }

    renameGroup(editingGroupId, editingGroupName);
    setEditingGroupId(null);
    setEditingGroupName("");
  };

  const handleTogglePinGroup = (groupId: string, groupName: string) => {
    const isPinned = pinnedGroupIds.includes(groupId);
    if (isPinned) {
      unpinGroup(groupId);
      toast.success(`Atalho do grupo "${groupName}" removido.`);
      return;
    }

    const result = pinGroup(groupId);
    if (!result.ok && result.reason === "limit_reached") {
      toast.warning(
        `Você pode fixar no máximo ${MAX_PINNED_SHEET_GROUPS} atalhos de grupo.`,
        {
          description: "Feche um dos botões flutuantes para fixar outro grupo.",
        },
      );
      return;
    }

    toast.success(`Atalho do grupo "${groupName}" fixado!`);
  };

  const handleDragStart = (sheetId: string) => {
    setDraggedSheetId(sheetId);
  };

  const handleDragEnd = () => {
    setDraggedSheetId(null);
    setDropTargetGroupId(null);
  };

  const handleDragOverGroup = (event: React.DragEvent, groupId: string) => {
    event.preventDefault();
    if (dropTargetGroupId !== groupId) {
      setDropTargetGroupId(groupId);
    }
  };

  const handleDragLeaveGroup = (event: React.DragEvent, groupId: string) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && event.currentTarget.contains(nextTarget)) return;
    if (dropTargetGroupId === groupId) {
      setDropTargetGroupId(null);
    }
  };

  const handleDropInGroup = (event: React.DragEvent, groupId: string) => {
    event.preventDefault();
    if (!draggedSheetId) return;

    assignSheetToGroup(draggedSheetId, groupId);
    if (collapsedGroupIds.includes(groupId)) {
      persistCollapsedIds(collapsedGroupIds.filter((id) => id !== groupId));
    }
    setDraggedSheetId(null);
    setDropTargetGroupId(null);
  };

  return (
    <div className="space-y-6">
      <div className="sticky top-2 z-10 page-header-bar py-4 px-4">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger variant="outline" size="lg" className="p-4" />
            <h1 className="text-2xl font-bold">Fichas de Personagens</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CreateMonsterDialog />
            <CreateSheetDialog onCreateSheet={addSheet} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showNewGroupInput ? (
            <>
              <Input
                value={newGroupName}
                onChange={(event) => setNewGroupName(event.target.value)}
                placeholder="Nome do grupo"
                className="w-52"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleCreateGroup();
                  }
                }}
                autoFocus
              />
              <Button className="cursor-pointer" onClick={handleCreateGroup}>
                Criar
              </Button>
              <Button
                className="cursor-pointer"
                variant="outline"
                onClick={() => setShowNewGroupInput(false)}
              >
                Cancelar
              </Button>
            </>
          ) : (
            <Button
              className="cursor-pointer"
              variant="outline"
              onClick={() => setShowNewGroupInput(true)}
            >
              <Plus size={16} className="mr-2" />
              Novo grupo
            </Button>
          )}
          <Badge variant="secondary">{sheets.length} fichas</Badge>
          {allAccordionIds.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToggleExpandAll}
              className="gap-1.5 text-xs text-muted-foreground cursor-pointer ml-auto"
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                  Recolher grupos
                </>
              ) : (
                <>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                  Expandir grupos
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <Accordion
        type="multiple"
        value={openAccordionIds}
        onValueChange={handleAccordionChange}
        className="space-y-4"
      >
        {groupedSheets.map(({ group, sheets: groupSheets }) => {
          const isDefaultGroup = group.id === DEFAULT_SHEET_GROUP_ID;
          const isEditing = editingGroupId === group.id;
          const isPinned = pinnedGroupIds.includes(group.id);
          const groupContainer = findGroupContainer(containers, group);
          const bagItemsCount = groupContainer?.items.length ?? 0;

          return (
            <AccordionItem
              key={group.id}
              value={group.id}
              onDragOver={(event) => handleDragOverGroup(event, group.id)}
              onDragLeave={(event) => handleDragLeaveGroup(event, group.id)}
              onDrop={(event) => handleDropInGroup(event, group.id)}
              className={`rounded-lg border bg-card/80 px-4 transition-colors ${dropTargetGroupId === group.id ? "border-primary bg-primary/5" : ""}`}
            >
              <div className="flex items-center justify-between gap-3 py-1">
                {isEditing ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2 py-2">
                    <Input
                      value={editingGroupName}
                      onChange={(event) =>
                        setEditingGroupName(event.target.value)
                      }
                      onBlur={handleRenameGroup}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") handleRenameGroup();
                        if (event.key === "Escape") {
                          setEditingGroupId(null);
                          setEditingGroupName("");
                        }
                      }}
                      className="h-8 w-56"
                      autoFocus
                    />
                    <Badge variant="outline">{groupSheets.length}</Badge>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <AccordionTrigger className="w-full py-3 hover:no-underline cursor-pointer justify-start gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-lg font-semibold">
                          {group.name}
                        </span>
                        <Badge variant="outline" className="shrink-0">
                          {groupSheets.length}
                        </Badge>
                      </span>
                    </AccordionTrigger>
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isDefaultGroup && !isEditing && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => startRenameGroup(group.id, group.name)}
                      className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                      title="Renomear grupo"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setBagModalGroupId(group.id)}
                    className="gap-1.5 cursor-pointer"
                    title={`Abrir bagagem do grupo "${group.name}"`}
                  >
                    <Backpack className="h-3.5 w-3.5" />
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

                  <Button
                    type="button"
                    variant={isPinned ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => handleTogglePinGroup(group.id, group.name)}
                    className="gap-1.5 cursor-pointer"
                    title={
                      isPinned
                        ? "Remover atalho flutuante deste grupo"
                        : "Fixar atalho flutuante para a primeira ficha deste grupo (máx. 2)"
                    }
                  >
                    {isPinned ? (
                      <>
                        <PinOff className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Fixado</span>
                      </>
                    ) : (
                      <>
                        <Pin className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Fixar atalho</span>
                      </>
                    )}
                  </Button>

                  {!isDefaultGroup && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteGroup(group.id)}
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                      title="Excluir grupo"
                    >
                      <Trash2 size={16} className="sm:mr-1" />
                      <span className="hidden sm:inline">Excluir</span>
                    </Button>
                  )}
                </div>
              </div>

              <AccordionContent className="pb-4 pt-2">
                {groupSheets.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {groupSheets.map((sheet) => (
                      <SheetCard
                        key={sheet.id}
                        sheet={sheet}
                        onDelete={deleteSheet}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma ficha neste grupo.
                  </p>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}

        {legacyUngrouped.length > 0 && (
          <AccordionItem
            value={LEGACY_UNGROUPED_ACCORDION_ID}
            onDragOver={(event) =>
              handleDragOverGroup(event, DEFAULT_SHEET_GROUP_ID)
            }
            onDragLeave={(event) =>
              handleDragLeaveGroup(event, DEFAULT_SHEET_GROUP_ID)
            }
            onDrop={(event) => handleDropInGroup(event, DEFAULT_SHEET_GROUP_ID)}
            className={`rounded-lg border border-dashed px-4 transition-colors ${dropTargetGroupId === DEFAULT_SHEET_GROUP_ID ? "border-primary bg-primary/5" : ""}`}
          >
            <AccordionTrigger className="py-3 hover:no-underline cursor-pointer justify-start gap-2">
              <span className="flex items-center gap-2">
                <span className="text-lg font-semibold">Sem grupo</span>
                <Badge variant="outline">{legacyUngrouped.length}</Badge>
              </span>
            </AccordionTrigger>

            <AccordionContent className="pb-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {legacyUngrouped.map((sheet) => (
                  <SheetCard
                    key={sheet.id}
                    sheet={sheet}
                    onDelete={deleteSheet}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                  />
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>

      {sortedSheets.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg mb-2">Nenhuma ficha cadastrada</p>
          <p className="text-sm">
            Clique em "Nova Ficha" para criar sua primeira ficha
          </p>
        </div>
      )}

      <GroupBagModal
        group={activeBagGroup}
        open={Boolean(activeBagGroup)}
        onOpenChange={(open) => {
          if (!open) setBagModalGroupId(null);
        }}
      />
    </div>
  );
}
