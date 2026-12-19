"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { v4 } from "uuid";
import { AccordionContent, AccordionItem } from "@/components/ui/accordion";
import {
  type SpellEntity,
  slugify,
} from "@/modules/compendium-v2/domain/types";
import { handleInputChange } from "../../appChanges";
import { resolveSpellIcon } from "../../item-icon";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { useSpellsStore } from "../../stores/spell";
import type { ISpell } from "../../types";
import Spell from "./spell";
import { SpellDetailModal, type SpellDetailTarget } from "./spell-detail-modal";
import { SpellSearchModal } from "./spell-search-modal";
import SpellTitle from "./spell-title";

interface SpellBlockProps {
  spellLevel: string;
  catalogSpells: SpellEntity[];
  onEnsureOpen: () => void;
}

function reorderLevelSpells(
  allKnown: ISpell[],
  lv: number,
  sourceId: string,
  targetId: string,
): ISpell[] {
  const levelSpells = allKnown.filter((s) => s.level === lv);
  const sourceIndex = levelSpells.findIndex((s) => s.id === sourceId);
  const targetIndex = levelSpells.findIndex((s) => s.id === targetId);

  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return allKnown;
  }

  const reorderedLevel = [...levelSpells];
  const [moved] = reorderedLevel.splice(sourceIndex, 1);
  reorderedLevel.splice(targetIndex, 0, moved);

  let levelCursor = 0;
  return allKnown.map((spell) =>
    spell.level === lv ? reorderedLevel[levelCursor++] : spell,
  );
}

function SpellBlock({
  spellLevel,
  catalogSpells,
  onEnsureOpen,
}: SpellBlockProps) {
  const spells = useSpellsStore();
  const updateSpells = useSpellsStore((state) => state.updateSpells);
  const charClass = useCharacterStore((state) => state.info.charClass);

  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<SpellDetailTarget | null>(
    null,
  );
  const [draggedSpellId, setDraggedSpellId] = useState<string | null>(null);

  const lv = useMemo(
    () => Number.parseInt(spellLevel.split("lv").join(""), 10),
    [spellLevel],
  );

  const spellsByLv = useMemo(
    () => spells.known.filter((spell) => spell.level === lv),
    [spells.known, lv],
  );

  const existingSpellNamesInLevel = useMemo(
    () => new Set(spellsByLv.map((s) => slugify(s.name))),
    [spellsByLv],
  );

  function openNewSpellModal() {
    setDetailTarget({
      isNew: true,
      entry: {
        id: v4(),
        name: "",
        level: lv,
        slots: 0,
        shortDescription: "",
        description: "",
        icon: "",
      },
    });
  }

  function handleSelectCatalogSpell(catalogSpell: SpellEntity) {
    handleInputChange();
    const current = useSpellsStore.getState();
    const created: ISpell = {
      id: v4(),
      name: catalogSpell.name,
      level: lv,
      slots: 1,
      shortDescription: catalogSpell.shortDescription || "",
      description: catalogSpell.completeDescription || "",
      icon: catalogSpell.thumbnail || "",
      sourceSpellId: catalogSpell.id,
    };
    updateSpells({
      ...current,
      known: [...current.known, created],
    });
    saveCharacter();
    onEnsureOpen();
    toast.success(`"${catalogSpell.name}" adicionado ao Nível ${lv}!`);
  }

  function handleSaveSpell(updated: ISpell, isNew?: boolean) {
    handleInputChange();
    const current = useSpellsStore.getState();
    const nextKnown = isNew
      ? [...current.known, updated]
      : current.known.map((spell) =>
          spell.id === updated.id ? updated : spell,
        );
    updateSpells({
      ...current,
      known: nextKnown,
    });
    saveCharacter();
    if (isNew) {
      onEnsureOpen();
    }
  }

  function handleUpdateSlots(id: string, slots: number) {
    handleInputChange();
    const current = useSpellsStore.getState();
    updateSpells({
      ...current,
      known: current.known.map((spell) =>
        spell.id === id ? { ...spell, slots } : spell,
      ),
    });
    saveCharacter();
  }

  function deleteSpell(id: string) {
    handleInputChange();
    const current = useSpellsStore.getState();
    updateSpells({
      ...current,
      known: current.known.filter((spell) => spell.id !== id),
    });
    saveCharacter();
  }

  function handleDragStart(id: string) {
    setDraggedSpellId(id);
  }

  function handleDrop(targetId: string) {
    if (!draggedSpellId || draggedSpellId === targetId) return;
    const current = useSpellsStore.getState();
    const nextKnown = reorderLevelSpells(
      current.known,
      lv,
      draggedSpellId,
      targetId,
    );
    if (nextKnown === current.known) return;

    handleInputChange();
    updateSpells({
      ...current,
      known: nextKnown,
    });
    saveCharacter();
    setDraggedSpellId(null);
  }

  function handleDragEnd() {
    setDraggedSpellId(null);
  }

  return (
    <AccordionItem value={spellLevel} className="border-none">
      <SpellTitle
        name={`Nível ${lv}`}
        spellCount={spellsByLv.length}
        lv={lv}
        search={{
          title: `Buscar feitiço de Nível ${lv} no Compendium`,
          action: () => setIsSearchOpen(true),
        }}
        secondary={{
          title: isDeleteMode ? "voltar" : "deletar",
          action: () => {
            setIsDeleteMode((prev) => !prev);
            onEnsureOpen();
          },
        }}
        primary={{
          title: `Novo feitiço manual (Nível ${lv})`,
          action: openNewSpellModal,
        }}
      />

      <AccordionContent className="pb-1 pt-1.5">
        <div className="flex flex-col gap-1.5 min-w-0 w-full">
          {spellsByLv.length > 0 ? (
            <>
              <div className="flex items-center gap-2 text-left pl-7 pr-3 text-xs text-muted-foreground">
                <span className="w-12 text-center shrink-0">Espaço</span>
                <span className="flex-1">Feitiço</span>
              </div>

              {spellsByLv.map((data) => (
                <Spell
                  key={data.id}
                  data={data}
                  iconSrc={resolveSpellIcon(data, catalogSpells)}
                  isDeleteMode={isDeleteMode}
                  onSelect={(entry) => setDetailTarget({ entry })}
                  onUpdateSlots={handleUpdateSlots}
                  onDelete={deleteSpell}
                  onDragStart={handleDragStart}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                />
              ))}
            </>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-3">
              Nenhum feitiço de Nível {lv} cadastrado.
            </p>
          )}
        </div>
      </AccordionContent>

      <SpellSearchModal
        open={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        targetLevel={lv}
        defaultClassName={charClass}
        catalogSpells={catalogSpells}
        existingSpellNamesInLevel={existingSpellNamesInLevel}
        onSelectSpell={handleSelectCatalogSpell}
      />

      <SpellDetailModal
        target={detailTarget}
        catalogSpells={catalogSpells}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        onSave={handleSaveSpell}
        onDelete={deleteSpell}
      />
    </AccordionItem>
  );
}

export default SpellBlock;
