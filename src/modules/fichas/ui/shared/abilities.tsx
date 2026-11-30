"use client";

import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { v4 } from "uuid";
import { useCompendiumRacesAndClasses } from "@/modules/compendium-v2/data/use-compendium-catalog";
import { slugify } from "@/modules/compendium-v2/domain/types";
import { handleInputChange } from "../../appChanges";
import { saveCharacter, useCharacterStore } from "../../stores/character";

type AbilityField = "title" | "description" | "origin";

function normalizeKey(value: string): string {
  return slugify(value || "");
}

function Abilities() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const { races, classes: charClasses } = useCompendiumRacesAndClasses();
  const userDeletedAnyInSessionRef = useRef(false);
  const userDeletedClassInSessionRef = useRef(false);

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
      { title: string; description: string; origin: string }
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
        byKey.set(key, {
          title: ability.name,
          description: nextDescription,
          origin: "classe",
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

  function addAbility() {
    const nextAbilities = [
      ...character.abilities,
      {
        id: v4(),
        title: "",
        description: "",
        origin: "",
      },
    ];

    handleInputChange();
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
  }

  function deleteAbility(id: string) {
    userDeletedAnyInSessionRef.current = true;
    const target = character.abilities.find((ab) => ab.id === id);
    if (target && normalizeKey(target.origin) === "classe") {
      userDeletedClassInSessionRef.current = true;
    }

    const nextAbilities = character.abilities.filter(
      (ability) => ability.id !== id,
    );
    handleInputChange();
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
  }

  function updateAbility(id: string, field: AbilityField, value: string) {
    const nextAbilities = character.abilities.map((ability) =>
      ability.id === id ? { ...ability, [field]: value } : ability,
    );

    handleInputChange();
    updateCharacter({ abilities: nextAbilities });
    saveCharacter();
  }

  return (
    <div className="flex flex-col gap-2 md:h-[65vh] md:overflow-y-auto">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-2xl text-left">Habilidades</h2>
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
            className="cursor-pointer flex items-center justify-center"
            onClick={addAbility}
            title="Adicionar habilidade"
            aria-label="Adicionar habilidade"
          >
            <Plus />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 pb-6">
        {character.abilities.map((ability) => (
          <article
            key={ability.id}
            className="rounded-md border bg-card p-2 flex gap-2"
          >
            <button
              type="button"
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded cursor-pointer text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
              onClick={() => deleteAbility(ability.id)}
              title="Excluir habilidade"
              aria-label={`Excluir habilidade ${ability.title || ""}`}
            >
              <Trash2 size={14} />
            </button>

            <div className="flex-1 grid gap-2">
              <input
                className="input w-full"
                placeholder="Título"
                value={ability.title}
                onFocus={(e) => e.currentTarget.select()}
                onInput={(e) =>
                  updateAbility(ability.id, "title", e.currentTarget.value)
                }
              />
              <textarea
                className="input min-h-20 w-full py-2 font-normal!"
                placeholder="Descrição"
                value={ability.description}
                onFocus={(e) => e.currentTarget.select()}
                onInput={(e) =>
                  updateAbility(
                    ability.id,
                    "description",
                    e.currentTarget.value,
                  )
                }
              />
              <input
                className="input w-full font-normal!"
                placeholder="Origem (ex: raça, classe, manual)"
                value={ability.origin}
                onFocus={(e) => e.currentTarget.select()}
                onInput={(e) =>
                  updateAbility(ability.id, "origin", e.currentTarget.value)
                }
              />
            </div>
          </article>
        ))}

        {character.abilities.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma habilidade cadastrada.
          </p>
        )}
      </div>
    </div>
  );
}

export default Abilities;
