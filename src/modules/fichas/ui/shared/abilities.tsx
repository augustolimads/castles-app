"use client";

import { Plus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { v4 } from "uuid";
import {
  useCompendiumAbilities,
  useCompendiumRacesAndClasses,
} from "@/modules/compendium-v2/data/use-compendium-catalog";
import { slugify } from "@/modules/compendium-v2/domain/types";
import { handleInputChange } from "../../appChanges";
import { resolveAbilityIcon } from "../../item-icon";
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
  const userDeletedAnyInSessionRef = useRef(false);
  const userDeletedClassInSessionRef = useRef(false);

  const [detailTarget, setDetailTarget] = useState<AbilityDetailTarget | null>(
    null,
  );
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [draggedAbilityId, setDraggedAbilityId] = useState<string | null>(null);

  const raceInfo = useMemo(() => {
    const raw = character.info.race?.trim() || "";
    const key = normalizeKey(raw);
    if (!key) return undefined;

    const aliasKey = key === "halfling" ? "pequenino" : key;
    return races.find((race) => {
      const raceKey = normalizeKey(race.name);
      return (
        race.slug === aliasKey ||
        race.id === raw ||
        raceKey === aliasKey ||
        raceKey.startsWith(`${aliasKey}-`)
      );
    });
  }, [character.info.race, races]);

  const classInfo = useMemo(() => {
    const raw = character.info.charClass?.trim() || "";
    const key = normalizeKey(raw);
    if (!key) return undefined;

    return charClasses.find((cls) => {
      const clsKey = normalizeKey(cls.name);
      return cls.slug === key || cls.id === raw || clsKey === key;
    });
  }, [character.info.charClass, charClasses]);

  const classAbilitiesUpToLevel = useMemo(() => {
    if (!classInfo) return [];
    const currentLevel = Math.max(1, Number(character.info.level) || 1);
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
  }, [classInfo, character.info.level]);

  const defaultAbilities = useMemo(() => {
    const fromRace = (raceInfo?.traits || []).map((trait) => ({
      title: trait.title,
      description: trait.description || "",
      origin: "raça",
      icon: trait.thumbnail || "",
    }));

    return [...fromRace, ...classAbilitiesUpToLevel];
  }, [raceInfo, classAbilitiesUpToLevel]);

  // Preenche habilidades padrão na 1ª carga e também adiciona habilidades de classe
  // faltantes caso a ficha só tenha carregado as habilidades de raça anteriormente.
  useEffect(() => {
    if (!character.id || defaultAbilities.length === 0) {
      return;
    }

    if (
      character.abilities.length === 0 &&
      !userDeletedAnyInSessionRef.current
    ) {
      handleInputChange();
      updateCharacter({
        abilities: defaultAbilities.map((ab) => ({ ...ab, id: v4() })),
      });
      saveCharacter();
      return;
    }

    if (
      classAbilitiesUpToLevel.length > 0 &&
      !userDeletedClassInSessionRef.current
    ) {
      const hasAnyClassAbility = character.abilities.some(
        (ab) => normalizeKey(ab.origin) === "classe",
      );

      if (!hasAnyClassAbility) {
        const existingTitles = new Set(
          character.abilities.map((ab) => normalizeKey(ab.title)),
        );
        const missingClassAbilities = classAbilitiesUpToLevel
          .filter((ab) => !existingTitles.has(normalizeKey(ab.title)))
          .map((ab) => ({ ...ab, id: v4() }));

        if (missingClassAbilities.length > 0) {
          handleInputChange();
          updateCharacter({
            abilities: [...character.abilities, ...missingClassAbilities],
          });
          saveCharacter();
        }
      }
    }
  }, [
    character.id,
    character.abilities,
    defaultAbilities,
    classAbilitiesUpToLevel,
    updateCharacter,
  ]);

  function syncRaceAndClassAbilities() {
    if (defaultAbilities.length === 0) return;

    const existingKeys = new Set(
      character.abilities.map(
        (ab) => `${normalizeKey(ab.origin)}:${normalizeKey(ab.title)}`,
      ),
    );
    const existingTitles = new Set(
      character.abilities.map((ab) => normalizeKey(ab.title)),
    );

    const missing = defaultAbilities
      .filter((ab) => {
        const titleKey = normalizeKey(ab.title);
        const compositeKey = `${normalizeKey(ab.origin)}:${titleKey}`;
        return !existingKeys.has(compositeKey) && !existingTitles.has(titleKey);
      })
      .map((ab) => ({ ...ab, id: v4() }));

    if (missing.length === 0) return;

    userDeletedAnyInSessionRef.current = false;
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
    userDeletedAnyInSessionRef.current = true;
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

  return (
    <div className="flex flex-col gap-2 min-w-0 w-full md:h-[65vh] md:overflow-y-auto px-1">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h2 className="font-bold text-xl text-left pb-1">Habilidades</h2>
        <div className="flex items-center gap-2">
          {defaultAbilities.length > 0 && (
            <button
              type="button"
              className="btn-xs cursor-pointer flex items-center gap-1 justify-center"
              onClick={syncRaceAndClassAbilities}
              title="Importar habilidades de raça e classe faltantes"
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

      <div className="flex flex-col gap-1.5 pb-6 pt-1 min-w-0 w-full">
        {character.abilities.length > 0 && (
          <div className="flex items-center gap-2 text-left pl-16 pr-3 text-xs text-muted-foreground">
            <span className="flex-1">Habilidade</span>
            <span>Origem</span>
          </div>
        )}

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

        {character.abilities.length === 0 && (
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
