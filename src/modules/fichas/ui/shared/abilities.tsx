"use client";

import { BookOpen, ExternalLink, Plus, RefreshCw, Shield } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { v4 } from "uuid";
import {
  useCompendiumAbilities,
  useCompendiumRacesAndClasses,
} from "@/modules/compendium-v2/data/use-compendium-catalog";
import { slugify } from "@/modules/compendium-v2/domain/types";
import { handleInputChange } from "../../appChanges";
import { resolveAbilityIcon } from "../../item-icon";
import {
  findCompendiumClass,
  findCompendiumRace,
} from "../../race-class-utils";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import type { CharacterAbility } from "../../types";
import {
  AbilityDetailModal,
  type AbilityDetailTarget,
} from "./ability-detail-modal";
import { AbilityItem } from "./ability-item";

function normalizeKey(value: string): string {
  return slugify(value || "");
}

function reorderById<T extends { id: string }>(
  list: T[],
  sourceId: string,
  targetId: string,
): T[] {
  const sourceIndex = list.findIndex((item) => item.id === sourceId);
  const targetIndex = list.findIndex((item) => item.id === targetId);

  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return list;
  }

  const nextList = [...list];
  const [movedItem] = nextList.splice(sourceIndex, 1);
  nextList.splice(targetIndex, 0, movedItem);
  return nextList;
}

function Abilities() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const { races, classes: charClasses } = useCompendiumRacesAndClasses();
  const { abilities: catalogAbilities } = useCompendiumAbilities();
  const userDeletedClassInSessionRef = useRef(false);
  const lastSyncedSignatureRef = useRef<string>("");

  const [detailTarget, setDetailTarget] = useState<AbilityDetailTarget | null>(
    null,
  );
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [draggedAbilityId, setDraggedAbilityId] = useState<string | null>(null);

  const raceInfo = useMemo(
    () => findCompendiumRace(character.info.race, races),
    [character.info.race, races],
  );

  const classInfo = useMemo(
    () => findCompendiumClass(character.info.charClass, charClasses),
    [character.info.charClass, charClasses],
  );

  const currentLevel = Math.max(1, Number(character.info.level) || 1);

  const classAbilitiesUpToLevel = useMemo(() => {
    if (!classInfo) return [];
    const byKey = new Map<
      string,
      { title: string; description: string; origin: string; icon?: string }
    >();

    const eligibleLevels = [...classInfo.levels]
      .filter((lvl) => lvl.level <= currentLevel)
      .sort((a, b) => a.level - b.level);

    for (const lvl of eligibleLevels) {
      for (const ability of lvl.abilities) {
        const key = normalizeKey(ability.name);
        if (!key) continue;
        const existing = byKey.get(key);
        const nextDescription =
          ability.description || existing?.description || "";
        const nextIcon = ability.thumbnail || existing?.icon || "";
        byKey.set(key, {
          title: ability.name,
          description: nextDescription,
          origin: "classe",
          icon: nextIcon,
        });
      }
    }

    return Array.from(byKey.values());
  }, [classInfo, currentLevel]);

  // Preenche habilidades de classe na 1ª carga e automaticamente quando o personagem
  // sobe de nível (ou muda de classe), sem adicionar habilidades de raça individualmente
  // e sem remover habilidades já salvas em fichas existentes.
  useEffect(() => {
    if (!character.id || !classInfo || classAbilitiesUpToLevel.length === 0) {
      return;
    }

    const syncSignature = `${character.id}:${classInfo.id}:${currentLevel}:${classAbilitiesUpToLevel.length}`;
    if (
      lastSyncedSignatureRef.current === syncSignature ||
      userDeletedClassInSessionRef.current
    ) {
      return;
    }

    const existingTitles = new Set(
      character.abilities.map((ab) => normalizeKey(ab.title)),
    );
    const missingClassAbilities = classAbilitiesUpToLevel
      .filter((ab) => !existingTitles.has(normalizeKey(ab.title)))
      .map((ab) => ({ ...ab, id: v4() }));

    lastSyncedSignatureRef.current = syncSignature;

    if (missingClassAbilities.length > 0) {
      handleInputChange();
      updateCharacter({
        abilities: [...character.abilities, ...missingClassAbilities],
      });
      saveCharacter();
    }
  }, [
    character.id,
    character.abilities,
    classInfo,
    currentLevel,
    classAbilitiesUpToLevel,
    updateCharacter,
  ]);

  function syncClassAbilities() {
    if (classAbilitiesUpToLevel.length === 0) return;

    const existingTitles = new Set(
      character.abilities.map((ab) => normalizeKey(ab.title)),
    );

    const missing = classAbilitiesUpToLevel
      .filter((ab) => !existingTitles.has(normalizeKey(ab.title)))
      .map((ab) => ({ ...ab, id: v4() }));

    if (missing.length === 0) return;

    userDeletedClassInSessionRef.current = false;
    handleInputChange();
    updateCharacter({
      abilities: [...character.abilities, ...missing],
    });
    saveCharacter();
  }

  function openNewAbilityModal() {
    setDetailTarget({
      isNew: true,
      entry: {
        id: v4(),
        title: "",
        description: "",
        origin: "",
        icon: "",
      },
    });
  }

  function handleSaveAbility(updated: CharacterAbility, isNew?: boolean) {
    handleInputChange();
    const current = useCharacterStore.getState().abilities;
    const nextAbilities = isNew
      ? [...current, updated]
      : current.map((ability) =>
          ability.id === updated.id ? updated : ability,
        );
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
  }

  function deleteAbility(id: string) {
    const current = useCharacterStore.getState().abilities;
    const target = current.find((ab) => ab.id === id);
    if (target && normalizeKey(target.origin) === "classe") {
      userDeletedClassInSessionRef.current = true;
    }

    const nextAbilities = current.filter((ability) => ability.id !== id);
    handleInputChange();
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
  }

  function handleAbilityDragStart(id: string) {
    setDraggedAbilityId(id);
  }

  function handleAbilityDrop(targetId: string) {
    if (!draggedAbilityId || draggedAbilityId === targetId) {
      return;
    }

    const nextAbilities = reorderById(
      character.abilities,
      draggedAbilityId,
      targetId,
    );
    if (nextAbilities === character.abilities) {
      return;
    }

    handleInputChange();
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
    setDraggedAbilityId(null);
  }

  function handleAbilityDragEnd() {
    setDraggedAbilityId(null);
  }

  const raceLabel =
    raceInfo?.name || character.info.race?.trim() || "Não definida";
  const classLabel =
    classInfo?.name || character.info.charClass?.trim() || "Não definida";

  return (
    <div className="flex flex-col gap-2 min-w-0 w-full md:h-[65vh] md:overflow-y-auto px-1">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h2 className="font-bold text-xl text-left pb-1">Habilidades</h2>
        <div className="flex items-center gap-2">
          {classAbilitiesUpToLevel.length > 0 && (
            <button
              type="button"
              className="btn-xs cursor-pointer flex items-center gap-1 justify-center"
              onClick={syncClassAbilities}
              title="Importar habilidades de classe faltantes para o nível atual"
            >
              <RefreshCw size={12} />
              <span>sincronizar</span>
            </button>
          )}
          <button
            type="button"
            className="btn-xs cursor-pointer flex justify-center"
            onClick={() => setIsDeleteMode((prev) => !prev)}
            title={isDeleteMode ? "Sair do modo excluir" : "Excluir habilidade"}
          >
            {isDeleteMode ? "voltar" : "deletar"}
          </button>
          <button
            type="button"
            className="cursor-pointer flex items-center justify-center"
            onClick={openNewAbilityModal}
            title="Nova habilidade"
            aria-label="Nova habilidade"
          >
            <Plus />
          </button>
        </div>
      </div>

      {/* Cards fixos com link direto para Raça e Classe no Compendium */}
      <div className="grid grid-cols-2 gap-2">
        {raceInfo ? (
          <Link
            href={`/compendium/${raceInfo.id}`}
            className="group flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-card/90 px-3 py-2 text-left transition-colors hover:border-amber-500/60 hover:bg-amber-500/5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <BookOpen className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                  Raça · Compendium
                </span>
                <span className="block truncate text-xs font-semibold group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  {raceLabel}
                </span>
              </div>
            </div>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400" />
          </Link>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-left">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <BookOpen className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                Raça
              </span>
              <span className="block truncate text-xs font-medium text-muted-foreground">
                {raceLabel}
              </span>
            </div>
          </div>
        )}

        {classInfo ? (
          <Link
            href={`/compendium/${classInfo.id}`}
            className="group flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-card/90 px-3 py-2 text-left transition-colors hover:border-amber-500/60 hover:bg-amber-500/5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Shield className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                  Classe · Nv. {currentLevel}
                </span>
                <span className="block truncate text-xs font-semibold group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  {classLabel}
                </span>
              </div>
            </div>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400" />
          </Link>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-left">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Shield className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                Classe · Nv. {currentLevel}
              </span>
              <span className="block truncate text-xs font-medium text-muted-foreground">
                {classLabel}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5 pb-6 pt-1 min-w-0 w-full">
        {character.abilities.length > 0 && (
          <div className="flex md:hidden items-center gap-2 text-left pl-16 pr-3 text-xs text-muted-foreground">
            <span className="flex-1">Habilidade</span>
            <span>Origem</span>
          </div>
        )}

        {character.abilities.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 min-[1200px]:grid-cols-3 min-[1600px]:grid-cols-4 gap-1.5 min-w-0 w-full">
            {character.abilities.map((ability) => (
              <AbilityItem
                key={ability.id}
                data={ability}
                iconSrc={resolveAbilityIcon(ability, catalogAbilities)}
                isDeleteMode={isDeleteMode}
                onSelect={(entry) => setDetailTarget({ entry })}
                onDelete={deleteAbility}
                onDragStart={handleAbilityDragStart}
                onDrop={handleAbilityDrop}
                onDragEnd={handleAbilityDragEnd}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-6">
            Nenhuma habilidade cadastrada.
          </p>
        )}
      </div>

      <AbilityDetailModal
        target={detailTarget}
        catalogAbilities={catalogAbilities}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        onSave={handleSaveAbility}
        onDelete={deleteAbility}
      />
    </div>
  );
}

export default Abilities;
