"use client";

import { DiceRoll } from "@dice-roller/rpg-dice-roller";
import { ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfig } from "@/hooks/use-config";
import * as CharGen from "@/modules/char-gen/ui";
import { LabeledCheckbox } from "@/modules/char-gen/ui/labeled-checkbox";
import {
  useCompendiumRacesAndClasses,
  useCompendiumSpells,
} from "@/modules/compendium-v2/data/use-compendium-catalog";
import {
  getSpellClasses,
  type SpellEntity,
  slugify,
} from "@/modules/compendium-v2/domain/types";
import { charClasses as fallbackCharClasses } from "@/modules/data/charClasses";
import { charRaces } from "@/modules/data/charRaces";
import {
  type CharacterAttributes,
  calculateEncumbranceRating,
  calculateModifier,
  calculateStartingAc,
  classLevelFallback,
  generateAgeCategory,
  generateDistinctiveTrait,
  generateHeightCategory,
  generateWeightCategory,
  getHitDieSides,
  getLevel1SpellSlots,
  getRaceDisplayName,
  getStartingLanguages,
  getStartingMovement,
  gnomeInnateSpells,
  type HpGenerationRule,
  primeAttributes,
  racialBonuses,
  spellsByClass,
  treasureFormula,
} from "@/modules/data/gameData";
import { saveCharacterToStorage } from "@/modules/fichas/stores/character";
import type { CharacterState } from "@/modules/fichas/types";
import { useSheets } from "@/modules/fichas/use-sheets";

type AttributeKey = keyof CharacterAttributes;

const initialAttributes: CharacterAttributes = {
  forca: 10,
  destreza: 10,
  constituicao: 10,
  inteligencia: 10,
  sabedoria: 10,
  carisma: 10,
};

const attributeLabels: Record<AttributeKey, string> = {
  forca: "Força",
  destreza: "Destreza",
  constituicao: "Constituição",
  inteligencia: "Inteligência",
  sabedoria: "Sabedoria",
  carisma: "Carisma",
};

const attributeShortLabels: Record<AttributeKey, string> = {
  forca: "FOR",
  destreza: "DES",
  constituicao: "CON",
  inteligencia: "INT",
  sabedoria: "SAB",
  carisma: "CAR",
};

const attributeInputIds: Record<AttributeKey, string> = {
  forca: "strength",
  destreza: "dexterity",
  constituicao: "constituicao",
  inteligencia: "intelligence",
  sabedoria: "wisdom",
  carisma: "charisma",
};

type GeneratedCharacterContext = {
  selectedRace: string;
  selectedClass: string;
  attributes: CharacterAttributes;
  primeAttributes: AttributeKey[];
  secondaryAttributes: AttributeKey[];
  halfElfBonusAttribute: AttributeKey | "";
  totalModifier: number;
  rollAttempts: number;
};

type AttributeCheckStates = Record<
  AttributeKey,
  { label: string; checked: boolean }
>;

type GeneratedSpellsState = {
  level0: string[];
  level1: string[];
  innateLevel0: string[];
};

const attributeKeys: AttributeKey[] = [
  "forca",
  "destreza",
  "constituicao",
  "inteligencia",
  "sabedoria",
  "carisma",
];

const classWeights: Record<string, number> = {
  assassino: 2,
  barbaro: 2,
  bardo: 2,
  cavaleiro: 2,
  clerigo: 8,
  combatente: 10,
  druida: 2,
  explorador: 2,
  ilusionista: 2,
  lutador: 1,
  mago: 8,
  paladino: 1,
  trapaceiro: 10,
};

const classesByRace: Record<string, string[]> = {
  anao: ["combatente", "trapaceiro", "barbaro", "clerigo", "bardo"],
  elfo: [
    "combatente",
    "explorador",
    "trapaceiro",
    "mago",
    "druida",
    "cavaleiro",
    "bardo",
  ],
  gnomo: ["trapaceiro", "ilusionista", "druida", "bardo"],
  "meio-orc": [
    "combatente",
    "explorador",
    "trapaceiro",
    "assassino",
    "barbaro",
    "lutador",
    "clerigo",
    "cavaleiro",
  ],
  pequenino: [
    "combatente",
    "explorador",
    "trapaceiro",
    "clerigo",
    "druida",
    "bardo",
  ],
};

const classRequiredNonNegativeAttributes: Record<string, AttributeKey[]> = {
  assassino: ["destreza"],
  barbaro: ["constituicao", "forca", "destreza"],
  bardo: ["carisma", "forca", "destreza"],
  cavaleiro: ["carisma", "forca", "destreza"],
  clerigo: ["sabedoria", "forca"],
  combatente: ["forca", "constituicao"],
  druida: ["sabedoria", "destreza"],
  explorador: ["destreza", "sabedoria"],
  ilusionista: ["inteligencia", "carisma"],
  lutador: ["forca", "destreza", "constituicao", "sabedoria"],
  mago: ["inteligencia"],
  paladino: ["forca", "constituicao", "carisma"],
  trapaceiro: ["destreza", "inteligencia"],
};

const racialClassWeightBonuses: Record<string, Record<string, number>> = {
  anao: { combatente: 2 },
  elfo: { explorador: 2, druida: 2, bardo: 2 },
  gnomo: { ilusionista: 3, druida: 2 },
  "meio-orc": { barbaro: 2, explorador: 2, assassino: 2 },
};

const physicalAttributeClasses = new Set([
  "barbaro",
  "cavaleiro",
  "combatente",
  "explorador",
  "lutador",
  "paladino",
  "trapaceiro",
  "assassino",
]);

const mentalAttributeClasses = new Set([
  "bardo",
  "clerigo",
  "druida",
  "ilusionista",
  "mago",
]);

const hpRuleLabels: Record<HpGenerationRule, string> = {
  standard: "Padrão (1dX + CON)",
  max: "Opcional #1: PV Máximo (máx + CON)",
  "best-of-con": "Opcional #2: Melhor de 1 + bônus de CON",
};

const pickRandom = <T,>(options: T[]): T => {
  if (options.length === 0) {
    throw new Error("Não há opções disponíveis para a rolagem.");
  }

  return options[Math.floor(Math.random() * options.length)];
};

const pickWeighted = <T,>(options: { value: T; weight: number }[]): T => {
  const totalWeight = options.reduce((sum, option) => sum + option.weight, 0);
  if (options.length === 0 || totalWeight <= 0) {
    throw new Error("Não há opções válidas para a rolagem ponderada.");
  }

  let roll = Math.random() * totalWeight;

  for (const option of options) {
    roll -= option.weight;
    if (roll < 0) {
      return option.value;
    }
  }

  return options[options.length - 1].value;
};

const createAttributeCheckStates = (
  checkedKeys: Iterable<string> = [],
): AttributeCheckStates => {
  const checkedSet = new Set(checkedKeys);
  return {
    forca: { label: "Força", checked: checkedSet.has("forca") },
    destreza: { label: "Destreza", checked: checkedSet.has("destreza") },
    constituicao: {
      label: "Constituição",
      checked: checkedSet.has("constituicao"),
    },
    inteligencia: {
      label: "Inteligência",
      checked: checkedSet.has("inteligencia"),
    },
    sabedoria: { label: "Sabedoria", checked: checkedSet.has("sabedoria") },
    carisma: { label: "Carisma", checked: checkedSet.has("carisma") },
  };
};

const applyRacialBonuses = (
  base: CharacterAttributes,
  raceId: string,
): CharacterAttributes => {
  const result = { ...base };
  const bonuses = racialBonuses[raceId.toLowerCase()];
  if (bonuses) {
    attributeKeys.forEach((attrKey) => {
      const bonus = bonuses[attrKey];
      if (bonus !== undefined) {
        result[attrKey] += bonus;
      }
    });
  }
  return result;
};

const formatSigned = (value: number): string =>
  value >= 0 ? `+${value}` : `${value}`;

const shuffleArray = <T,>(arr: T[]): T[] => {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const rollStartingHpValue = (
  classId: string,
  conScore: number,
  rule: HpGenerationRule,
): number => {
  const sides = getHitDieSides(classId);
  const conMod = calculateModifier(conScore);

  if (rule === "max") {
    return Math.max(1, sides + conMod);
  }

  if (rule === "best-of-con") {
    const rollCount = 1 + Math.max(0, conMod);
    let bestRoll = 1;
    for (let i = 0; i < rollCount; i++) {
      const currentRoll = new DiceRoll(`1d${sides}`).total;
      if (currentRoll > bestRoll) {
        bestRoll = currentRoll;
      }
    }
    return Math.max(1, bestRoll + conMod);
  }

  const hpRoll = new DiceRoll(`1d${sides}`).total;
  return Math.max(1, hpRoll + conMod);
};

export default function AdventurerConstructor() {
  // Estados do personagem
  const [baseAttributes, setBaseAttributes] =
    useState<CharacterAttributes>(initialAttributes);
  const [swapSourceAttr, setSwapSourceAttr] = useState<AttributeKey | null>(
    null,
  );
  const [selectedRace, setSelectedRace] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [rollAttempts, setRollAttempts] = useState(0);
  const [primeAttributeStates, setPrimeAttributeStates] =
    useState<AttributeCheckStates>(() => createAttributeCheckStates());
  const [secondaryAttributeStates, setSecondaryAttributeStates] =
    useState<AttributeCheckStates>(() => createAttributeCheckStates());
  const [halfElfBonusAttribute, setHalfElfBonusAttribute] = useState<
    AttributeKey | ""
  >("");
  const [hpRule, setHpRule] = useState<HpGenerationRule>("standard");

  // Estados dos detalhes finais
  const [hp, setHp] = useState("");
  const [treasure, setTreasure] = useState("");
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [gender, setGender] = useState("");
  const [description, setDescription] = useState("");
  const [spells, setSpells] = useState<GeneratedSpellsState>({
    level0: [],
    level1: [],
    innateLevel0: [],
  });

  // Hook do Zustand para configurações
  const { discordWebhook, enableSecondaryAttributes, showObsidianMarkdown } =
    useConfig();

  // Hooks de navegação e sheets
  const router = useRouter();
  const { addSheet } = useSheets();
  const { classes: compendiumClasses } = useCompendiumRacesAndClasses();
  const { spells: catalogSpells } = useCompendiumSpells();
  const charClasses = useMemo(
    () =>
      compendiumClasses.length > 0
        ? compendiumClasses.map((cls) => ({
            id: cls.slug,
            name: cls.name,
            levels: cls.levels,
          }))
        : fallbackCharClasses.map((cls) => ({
            id: cls.id,
            name: cls.name,
            levels: [] as Array<{
              level: number;
              attackBonus: string;
              experience: number;
            }>,
          })),
    [compendiumClasses],
  );

  // Estados de controle
  const [canSelectRaceClass, setCanSelectRaceClass] = useState(false);
  const [activeTab, setActiveTab] = useState("step1");

  // Atributos finais e modificador total derivados (sem efeito duplicado)
  const finalAttributes = useMemo(
    () => applyRacialBonuses(baseAttributes, selectedRace),
    [baseAttributes, selectedRace],
  );

  const totalModifier = useMemo(
    () =>
      Object.values(finalAttributes).reduce(
        (sum, value) => sum + calculateModifier(value),
        0,
      ),
    [finalAttributes],
  );

  const requiredPrimes = useMemo(
    () =>
      selectedClass
        ? ((primeAttributes[selectedClass] || []) as AttributeKey[])
        : [],
    [selectedClass],
  );

  const maxPrimes = useMemo(() => {
    if (selectedRace.toLowerCase().startsWith("humano")) {
      return 3;
    }
    return Math.max(2, requiredPrimes.length);
  }, [selectedRace, requiredPrimes]);

  const spellSlotInfo = useMemo(
    () => getLevel1SpellSlots(selectedClass, finalAttributes),
    [selectedClass, finalAttributes],
  );

  const isGnome = selectedRace === "gnomo";
  const isHalfElfHuman = selectedRace === "meio-elfo-humano";
  const hasSpellSection = Boolean(spellSlotInfo || isGnome);

  const encumbranceRating = useMemo(
    () =>
      calculateEncumbranceRating(
        finalAttributes.forca,
        primeAttributeStates.forca.checked,
        primeAttributeStates.constituicao.checked,
      ),
    [
      finalAttributes.forca,
      primeAttributeStates.forca.checked,
      primeAttributeStates.constituicao.checked,
    ],
  );

  const startingAc = useMemo(
    () =>
      calculateStartingAc(
        selectedRace,
        selectedClass,
        finalAttributes.destreza,
      ),
    [selectedRace, selectedClass, finalAttributes.destreza],
  );

  const startingMovement = useMemo(
    () => getStartingMovement(selectedRace, selectedClass),
    [selectedRace, selectedClass],
  );

  const startingLanguages = useMemo(
    () =>
      getStartingLanguages(
        selectedRace,
        selectedClass,
        finalAttributes.inteligencia,
      ),
    [selectedRace, selectedClass, finalAttributes.inteligencia],
  );

  // Limpar atributos secundários quando a configuração for desabilitada
  useEffect(() => {
    if (!enableSecondaryAttributes) {
      setSecondaryAttributeStates(createAttributeCheckStates());
    }
  }, [enableSecondaryAttributes]);

  const clearFinalDetails = () => {
    setHp("");
    setTreasure("");
    setAge("");
    setHeight("");
    setWeight("");
    setGender("");
    setDescription("");
    setSpells({ level0: [], level1: [], innateLevel0: [] });
  };

  // Handler de mudança de raça (evita mutação direta e limpa estados incompatíveis)
  const handleSelectRace = (raceId: string) => {
    setSelectedRace(raceId);
    clearFinalDetails();

    if (raceId !== "meio-elfo-humano") {
      setHalfElfBonusAttribute("");
    }

    if (selectedClass) {
      const classPrimes = (primeAttributes[selectedClass] ||
        []) as AttributeKey[];
      const nextMaxPrimes = raceId.toLowerCase().startsWith("humano")
        ? 3
        : Math.max(2, classPrimes.length);

      setPrimeAttributeStates((prev) => {
        const checkedAttrs = attributeKeys.filter((key) => prev[key].checked);
        const nextChecked = new Set<AttributeKey>(
          checkedAttrs.length > nextMaxPrimes
            ? classPrimes
            : [...checkedAttrs, ...classPrimes],
        );
        return createAttributeCheckStates(nextChecked);
      });
    }
  };

  // Handler de mudança de classe (reseta primários para os obrigatórios da nova classe sem acumular antigos)
  const handleSelectClass = (classId: string) => {
    setSelectedClass(classId);
    clearFinalDetails();

    const classPrimes = (primeAttributes[classId] || []) as AttributeKey[];
    const classPrimeSet = new Set<AttributeKey>(classPrimes);

    setPrimeAttributeStates(createAttributeCheckStates(classPrimes));

    setSecondaryAttributeStates((prev) => {
      const remainingSecondaries = attributeKeys.filter(
        (key) => prev[key].checked && !classPrimeSet.has(key),
      );
      return createAttributeCheckStates(remainingSecondaries);
    });

    if (halfElfBonusAttribute && classPrimeSet.has(halfElfBonusAttribute)) {
      setHalfElfBonusAttribute("");
    }
  };

  // Alternar atributo primário
  const togglePrimeAttribute = (attr: AttributeKey) => {
    const currentCount = attributeKeys.filter(
      (key) => primeAttributeStates[key].checked,
    ).length;

    if (primeAttributeStates[attr].checked && requiredPrimes.includes(attr)) {
      return;
    }

    if (!primeAttributeStates[attr].checked && currentCount >= maxPrimes) {
      return;
    }

    const willBeChecked = !primeAttributeStates[attr].checked;

    if (willBeChecked && secondaryAttributeStates[attr].checked) {
      setSecondaryAttributeStates((prev) => ({
        ...prev,
        [attr]: { ...prev[attr], checked: false },
      }));
    }

    if (willBeChecked && halfElfBonusAttribute === attr) {
      setHalfElfBonusAttribute("");
    }

    setPrimeAttributeStates((prev) => ({
      ...prev,
      [attr]: { ...prev[attr], checked: willBeChecked },
    }));
  };

  // Alternar atributo secundário (regra opcional em Configurações)
  const toggleSecondaryAttribute = (attr: AttributeKey) => {
    const currentCount = attributeKeys.filter(
      (key) => secondaryAttributeStates[key].checked,
    ).length;
    const maxSecondary = 2;

    if (primeAttributeStates[attr].checked) {
      return;
    }

    if (
      !secondaryAttributeStates[attr].checked &&
      currentCount >= maxSecondary
    ) {
      return;
    }

    setSecondaryAttributeStates((prev) => ({
      ...prev,
      [attr]: { ...prev[attr], checked: !prev[attr].checked },
    }));
  };

  // Alterar atributo manualmente
  const handleManualAttributeChange = (
    attribute: AttributeKey,
    value: number,
  ) => {
    setBaseAttributes((prev) => ({ ...prev, [attribute]: value }));
    setCanSelectRaceClass(true);
    clearFinalDetails();
  };

  // Trocar valores entre dois atributos na Etapa 1 (Livro do Jogador, p. 12)
  const handleSwapAttributeClick = (attribute: AttributeKey) => {
    if (swapSourceAttr === null) {
      setSwapSourceAttr(attribute);
      return;
    }

    if (swapSourceAttr === attribute) {
      setSwapSourceAttr(null);
      return;
    }

    setBaseAttributes((prev) => ({
      ...prev,
      [swapSourceAttr]: prev[attribute],
      [attribute]: prev[swapSourceAttr],
    }));
    setSwapSourceAttr(null);
    setCanSelectRaceClass(true);
    clearFinalDetails();
  };

  // Rolar atributos com 3d6 (regra padrão do Livro do Jogador)
  const handleRollAttributes = () => {
    const newAttributes: CharacterAttributes = {
      forca: new DiceRoll("3d6").total,
      destreza: new DiceRoll("3d6").total,
      constituicao: new DiceRoll("3d6").total,
      inteligencia: new DiceRoll("3d6").total,
      sabedoria: new DiceRoll("3d6").total,
      carisma: new DiceRoll("3d6").total,
    };

    setBaseAttributes(newAttributes);
    setSwapSourceAttr(null);
    setCanSelectRaceClass(true);
    setRollAttempts((prev) => prev + 1);
    clearFinalDetails();
  };

  // Rolar atributos com 4d6 descarta o menor (regra opcional do Guia do Guardião)
  const handleRollAttributes4d6 = () => {
    const roll4d6DropLowest = () => {
      const rolls = [
        new DiceRoll("1d6").total,
        new DiceRoll("1d6").total,
        new DiceRoll("1d6").total,
        new DiceRoll("1d6").total,
      ];
      const minValue = Math.min(...rolls);
      const minIndex = rolls.indexOf(minValue);
      return rolls
        .filter((_, index) => index !== minIndex)
        .reduce((sum, val) => sum + val, 0);
    };

    const newAttributes: CharacterAttributes = {
      forca: roll4d6DropLowest(),
      destreza: roll4d6DropLowest(),
      constituicao: roll4d6DropLowest(),
      inteligencia: roll4d6DropLowest(),
      sabedoria: roll4d6DropLowest(),
      carisma: roll4d6DropLowest(),
    };

    setBaseAttributes(newAttributes);
    setSwapSourceAttr(null);
    setCanSelectRaceClass(true);
    setRollAttempts((prev) => prev + 1);
    clearFinalDetails();
  };

  const handleQuickCharacter = () => {
    const raceWeights: Record<string, number> = {
      humano: 55,
      elfo: 10,
      anao: 10,
      pequenino: 5,
      "meio-elfo-humano": 5,
      "meio-elfo-elfo": 5,
      "meio-orc": 5,
      gnomo: 5,
    };

    let generatedAttributes: CharacterAttributes = { ...initialAttributes };
    let eligibleRaces: { value: string; weight: number }[] = [];
    let attempts = 0;
    const maxAttempts = 200;

    do {
      generatedAttributes = {
        forca: new DiceRoll("3d6").total,
        destreza: new DiceRoll("3d6").total,
        constituicao: new DiceRoll("3d6").total,
        inteligencia: new DiceRoll("3d6").total,
        sabedoria: new DiceRoll("3d6").total,
        carisma: new DiceRoll("3d6").total,
      };
      attempts += 1;

      const rolledModifierTotal = Object.values(generatedAttributes).reduce(
        (sum, value) => sum + calculateModifier(value),
        0,
      );

      if (rolledModifierTotal < 1) {
        eligibleRaces = [];
        continue;
      }

      eligibleRaces = charRaces
        .filter(({ id }) => {
          const raceAttributes = applyRacialBonuses(generatedAttributes, id);
          const raceModifierTotal = attributeKeys.reduce(
            (sum, attribute) =>
              sum + calculateModifier(raceAttributes[attribute]),
            0,
          );
          if (raceModifierTotal < 0) {
            return false;
          }

          const allowedClasses = charClasses.filter(({ id: classId }) => {
            const isAllowedForRace =
              !classesByRace[id] || classesByRace[id].includes(classId);
            const meetsAttributeRequirements = (
              classRequiredNonNegativeAttributes[classId] || []
            ).every(
              (attribute) => calculateModifier(raceAttributes[attribute]) >= 0,
            );
            return isAllowedForRace && meetsAttributeRequirements;
          });
          return allowedClasses.length > 0;
        })
        .map(({ id }) => ({ value: id, weight: raceWeights[id] ?? 5 }));
    } while (eligibleRaces.length === 0 && attempts < maxAttempts);

    // Fallback seguro caso atinja o limite de tentativas
    if (eligibleRaces.length === 0) {
      eligibleRaces = charRaces.map(({ id }) => ({
        value: id,
        weight: raceWeights[id] ?? 5,
      }));
    }

    const race = pickWeighted(eligibleRaces);
    const attributesWithRacialBonus = applyRacialBonuses(
      generatedAttributes,
      race,
    );
    const physicalAttributeTotal =
      attributesWithRacialBonus.forca +
      attributesWithRacialBonus.destreza +
      attributesWithRacialBonus.constituicao;
    const mentalAttributeTotal =
      attributesWithRacialBonus.inteligencia +
      attributesWithRacialBonus.sabedoria +
      attributesWithRacialBonus.carisma;
    const attributeGroupWeightBonus =
      physicalAttributeTotal > mentalAttributeTotal
        ? physicalAttributeClasses
        : mentalAttributeTotal > physicalAttributeTotal
          ? mentalAttributeClasses
          : null;

    const modifiers = Object.fromEntries(
      attributeKeys.map((attribute) => [
        attribute,
        calculateModifier(attributesWithRacialBonus[attribute]),
      ]),
    ) as Record<AttributeKey, number>;

    const sortedModifierValues = [...new Set(Object.values(modifiers))].sort(
      (a, b) => b - a,
    );
    const highestModifier = sortedModifierValues[0];
    const relevantModifiers =
      highestModifier <= 1
        ? sortedModifierValues.filter((value) => value >= highestModifier - 1)
        : [highestModifier];
    const relevantAttributes = attributeKeys.filter((attribute) =>
      relevantModifiers.includes(modifiers[attribute]),
    );

    const raceEligibleClasses = charClasses.filter(
      ({ id }) => !classesByRace[race] || classesByRace[race].includes(id),
    );
    const classesMeetingAttributeRequirements = raceEligibleClasses.filter(
      ({ id }) =>
        (classRequiredNonNegativeAttributes[id] || []).every(
          (attribute) => modifiers[attribute] >= 0,
        ),
    );
    const classesMatchingHighestAttributes =
      relevantAttributes.length === attributeKeys.length
        ? classesMeetingAttributeRequirements
        : classesMeetingAttributeRequirements.filter(({ id }) => {
            const matchesPrimaryAttribute = (primeAttributes[id] || []).some(
              (attribute) =>
                relevantAttributes.includes(attribute as AttributeKey),
            );
            const isCombatantPhysicalAttributeException =
              id === "combatente" &&
              ((modifiers.constituicao >= 2 &&
                relevantAttributes.includes("constituicao")) ||
                (modifiers.destreza >= 2 &&
                  relevantAttributes.includes("destreza")));

            return (
              matchesPrimaryAttribute || isCombatantPhysicalAttributeException
            );
          });

    const eligibleClasses =
      classesMatchingHighestAttributes.length > 0
        ? classesMatchingHighestAttributes
        : classesMeetingAttributeRequirements.length > 0
          ? classesMeetingAttributeRequirements
          : raceEligibleClasses.length > 0
            ? raceEligibleClasses
            : charClasses;

    const characterClass = pickWeighted(
      eligibleClasses.map(({ id }) => ({
        value: id,
        weight:
          (classWeights[id] ?? 2) +
          (racialClassWeightBonuses[race]?.[id] || 0) +
          (attributeGroupWeightBonus?.has(id) ? 4 : 0),
      })),
    );

    const requiredClassPrimes = (primeAttributes[characterClass] ||
      []) as AttributeKey[];
    const maxPrimesForRace = race.startsWith("humano")
      ? 3
      : Math.max(2, requiredClassPrimes.length);
    const selectedPrimes = new Set<AttributeKey>(requiredClassPrimes);

    const racePreferredAttributes: Record<string, AttributeKey[]> = {
      anao: ["constituicao", "forca"],
      elfo: ["inteligencia", "sabedoria", "destreza"],
      "meio-elfo-elfo": ["inteligencia", "sabedoria", "destreza"],
      pequenino: ["destreza", "sabedoria"],
      "meio-orc": ["forca", "destreza", "constituicao"],
      gnomo: ["inteligencia", "carisma", "constituicao"],
    };

    const classSecondaryPriorities: Record<string, AttributeKey[]> = {
      barbaro: ["forca"],
      bardo: ["inteligencia"],
      cavaleiro: ["forca"],
      clerigo: ["forca"],
      combatente: ["constituicao", "destreza"],
      explorador: ["destreza"],
      ilusionista: ["carisma", "sabedoria"],
      lutador: ["destreza", "forca"],
      paladino: ["sabedoria", "forca"],
      trapaceiro: ["inteligencia", "sabedoria"],
      assassino: ["sabedoria", "carisma", "inteligencia"],
    };

    while (selectedPrimes.size < maxPrimesForRace) {
      const availableAttributes = attributeKeys.filter(
        (attribute) => !selectedPrimes.has(attribute),
      );
      const classPriorityOptions =
        selectedPrimes.size === requiredClassPrimes.length
          ? (classSecondaryPriorities[characterClass] || []).filter(
              (attribute) =>
                !selectedPrimes.has(attribute) && modifiers[attribute] >= 0,
            )
          : [];

      if (classPriorityOptions.length > 0) {
        selectedPrimes.add(pickRandom(classPriorityOptions));
        continue;
      }

      const positiveAttributes = availableAttributes.filter(
        (attribute) => modifiers[attribute] > 0,
      );
      const nonNegativeAttributes = availableAttributes.filter(
        (attribute) => modifiers[attribute] >= 0,
      );
      const candidates =
        positiveAttributes.length > 0
          ? positiveAttributes
          : nonNegativeAttributes.length > 0
            ? nonNegativeAttributes
            : availableAttributes;
      const options = race.startsWith("humano")
        ? candidates.filter((attribute) => {
            const bestAvailableModifier = Math.max(
              ...candidates.map((candidate) => modifiers[candidate]),
            );
            return modifiers[attribute] === bestAvailableModifier;
          })
        : candidates;
      const preferredAttributes = racePreferredAttributes[race] || [];
      const additionalPrime = pickWeighted(
        options.map((attribute) => ({
          value: attribute,
          weight: preferredAttributes.includes(attribute) ? 2 : 1,
        })),
      );
      selectedPrimes.add(additionalPrime);
    }

    const nonPrimeAttributes = attributeKeys.filter(
      (attribute) => !selectedPrimes.has(attribute),
    );
    const secondaryCandidates = [...nonPrimeAttributes];
    const selectedSecondaries: AttributeKey[] = [];
    while (
      enableSecondaryAttributes &&
      selectedSecondaries.length < 2 &&
      secondaryCandidates.length > 0
    ) {
      const nextSecondary = pickRandom(secondaryCandidates);
      selectedSecondaries.push(nextSecondary);
      secondaryCandidates.splice(secondaryCandidates.indexOf(nextSecondary), 1);
    }

    // Meio-Elfo (linhagem humana): escolhe 1 atributo não-primário para +2 em testes
    let generatedHalfElfBonus: AttributeKey | "" = "";
    if (race === "meio-elfo-humano" && nonPrimeAttributes.length > 0) {
      const bestNonPrimeMod = Math.max(
        ...nonPrimeAttributes.map((attr) => modifiers[attr]),
      );
      const bestNonPrimes = nonPrimeAttributes.filter(
        (attr) => modifiers[attr] === bestNonPrimeMod,
      );
      generatedHalfElfBonus = pickRandom(bestNonPrimes);
    }

    const primeStates = createAttributeCheckStates(selectedPrimes);
    const secondaryStates = createAttributeCheckStates(selectedSecondaries);
    const nextRollAttempts = rollAttempts + attempts;

    const generatedCharacter: GeneratedCharacterContext = {
      selectedRace: race,
      selectedClass: characterClass,
      attributes: attributesWithRacialBonus,
      primeAttributes: [...selectedPrimes],
      secondaryAttributes: selectedSecondaries,
      halfElfBonusAttribute: generatedHalfElfBonus,
      totalModifier: Object.values(modifiers).reduce(
        (sum, modifier) => sum + modifier,
        0,
      ),
      rollAttempts: nextRollAttempts,
    };

    setBaseAttributes(generatedAttributes);
    setSwapSourceAttr(null);
    setSelectedRace(race);
    setSelectedClass(characterClass);
    setRollAttempts(nextRollAttempts);
    setPrimeAttributeStates(primeStates);
    setSecondaryAttributeStates(secondaryStates);
    setHalfElfBonusAttribute(generatedHalfElfBonus);
    setCanSelectRaceClass(true);
    handleRollFinalDetails(generatedCharacter);
    setActiveTab("step4");
  };

  // Rolar detalhes finais (PV, tesouro, idade/aparência e feitiços conforme regras do Livro do Jogador)
  const handleRollFinalDetails = (character?: GeneratedCharacterContext) => {
    const classKey = character?.selectedClass || selectedClass;
    const raceId = character?.selectedRace || selectedRace;
    const raceKey = raceId.toLowerCase().split(" ")[0];
    const attributes = character?.attributes || finalAttributes;
    const activePrimes = character
      ? character.primeAttributes
      : attributeKeys.filter((key) => primeAttributeStates[key].checked);
    const activeHalfElfBonus =
      character !== undefined
        ? character.halfElfBonusAttribute
        : halfElfBonusAttribute;

    // Calcular PV conforme a regra selecionada (Padrão, Opcional #1 ou Opcional #2)
    const generatedHp = rollStartingHpValue(
      classKey,
      attributes.constituicao,
      hpRule,
    ).toString();
    setHp(generatedHp);

    // Calcular tesouro inicial
    let generatedTreasure = "";
    if (treasureFormula[classKey]) {
      const treasureRoll = new DiceRoll(treasureFormula[classKey]);
      generatedTreasure = `${treasureRoll.total * 10} PO`;
      setTreasure(generatedTreasure);
    }

    // Gerar faixa etária e características físicas (categorias descritivas)
    const generatedAge = generateAgeCategory(classKey);
    setAge(generatedAge);

    const genders = ["masc.", "fem."];
    const generatedGender = genders[Math.floor(Math.random() * genders.length)];
    setGender(generatedGender);

    const generatedHeight = generateHeightCategory(raceKey);
    setHeight(generatedHeight);

    const generatedWeight = generateWeightCategory(raceKey);
    setWeight(generatedWeight);

    const generatedDescription = generateDistinctiveTrait();
    setDescription(generatedDescription);

    // Sobrecarga (Categoria de Sobrecarga: FOR +3 se FOR primário +3 se CON primário)
    const generatedCarryingCapacity = calculateEncumbranceRating(
      attributes.forca,
      activePrimes.includes("forca"),
      activePrimes.includes("constituicao"),
    ).toString();

    // Feitiços conforme o Livro do Jogador:
    // - Mago/Ilusionista: grimório com quantidade exata dos espaços do 1º nível (4 de nv 0; 2 de nv 1, ou 3 se INT >= 13)
    // - Clérigo/Druida: não têm grimório (recebem toda a lista disponível da classe para o nível atual, com slots = 0)
    // - Gnomo: 3 feitiços inatos de nível 0 referenciando os feitiços do Compendium
    const findCatalogSpell = (name: string): SpellEntity | undefined => {
      const targetSlug = slugify(name);
      if (!targetSlug) return undefined;
      return catalogSpells.find((sp) => slugify(sp.name) === targetSlug);
    };

    const getSpellNamesForClassLevel = (
      casterClass: string,
      level: 0 | 1,
    ): string[] => {
      const fromCatalog = catalogSpells
        .filter((sp) =>
          getSpellClasses(sp).some(
            (c) => c.type === casterClass && c.level === level,
          ),
        )
        .map((sp) => sp.name);

      if (fromCatalog.length > 0) {
        return fromCatalog.sort((a, b) =>
          a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
        );
      }

      const fallbackPool =
        spellsByClass[casterClass as keyof typeof spellsByClass]?.[level] ?? [];
      return fallbackPool.map(
        (raw) => raw.charAt(0).toUpperCase() + raw.slice(1),
      );
    };

    const slots = getLevel1SpellSlots(classKey, attributes);
    const isCharGnome = raceId === "gnomo";
    const innateLevel0 = isCharGnome
      ? gnomeInnateSpells.map((name) => findCatalogSpell(name)?.name ?? name)
      : [];
    const innateSlugs = new Set(innateLevel0.map((s) => slugify(s)));
    const generatedSpells: GeneratedSpellsState = {
      level0: [],
      level1: [],
      innateLevel0,
    };

    if (slots) {
      const rawLevel0Pool = getSpellNamesForClassLevel(classKey, 0);
      const rawLevel1Pool = getSpellNamesForClassLevel(classKey, 1);
      const level0Pool = isCharGnome
        ? rawLevel0Pool.filter((spell) => !innateSlugs.has(slugify(spell)))
        : rawLevel0Pool;

      if (slots.usesGrimoire) {
        generatedSpells.level0 = shuffleArray(level0Pool).slice(
          0,
          slots.level0,
        );
        generatedSpells.level1 = shuffleArray(rawLevel1Pool).slice(
          0,
          slots.level1,
        );
      } else {
        // Clérigo e Druida recebem todos os feitiços disponíveis de nível 0 e 1 da classe
        generatedSpells.level0 = level0Pool;
        generatedSpells.level1 = rawLevel1Pool;
      }
    }

    setSpells(generatedSpells);

    // Enviar automaticamente para Discord se webhook estiver configurado
    if (discordWebhook.trim()) {
      sendToDiscordWithData({
        selectedRace: raceId,
        selectedClass: classKey,
        generatedHp,
        generatedAge,
        generatedHeight,
        generatedWeight,
        generatedGender,
        generatedDescription,
        generatedTreasure,
        generatedCarryingCapacity,
        generatedSpells,
        halfElfBonus: activeHalfElfBonus,
        character,
      });
    }
  };

  // Reiniciar todos os campos e estados da tela
  const handleResetCharacter = () => {
    setBaseAttributes(initialAttributes);
    setSwapSourceAttr(null);
    setSelectedRace("");
    setSelectedClass("");
    setRollAttempts(0);
    setPrimeAttributeStates(createAttributeCheckStates());
    setSecondaryAttributeStates(createAttributeCheckStates());
    setHalfElfBonusAttribute("");
    clearFinalDetails();
    setCanSelectRaceClass(false);
    setActiveTab("step1");
  };

  // Formatar mensagem do Discord
  const formatDiscordMessage = (characterData: {
    raceName: string;
    className: string;
    classId: string;
    gender: string;
    age: string;
    height: string;
    weight: string;
    description: string;
    attributes: CharacterAttributes;
    modifiers: Record<AttributeKey, number>;
    totalModifier: number;
    primeAttributes: string[];
    secondaryAttributes: string[];
    halfElfBonusLabel: string | null;
    hp: string;
    ac: number;
    movement: string;
    languages: string;
    treasure: string;
    carryingCapacity: string;
    spells: GeneratedSpellsState;
    spellSlots: ReturnType<typeof getLevel1SpellSlots>;
    rollAttempts: number;
  }) => {
    const {
      raceName,
      className,
      gender,
      age,
      height,
      weight,
      description,
      attributes,
      modifiers,
      totalModifier,
      primeAttributes: primeList,
      secondaryAttributes: secondaryList,
      halfElfBonusLabel,
      hp: hpVal,
      ac,
      movement,
      languages,
      treasure: treasureVal,
      carryingCapacity,
      spells: spellLists,
      spellSlots,
      rollAttempts: attemptsCount,
    } = characterData;

    const embed = {
      color: 0x237feb,
      title: "🎲 NOVO PERSONAGEM GERADO 🎲",
      description: `**Raça:** ${raceName}\n**Classe:** ${className}`,
      fields: [
        {
          name: "📊 ATRIBUTOS",
          value:
            `**FOR:** ${attributes.forca} (${formatSigned(modifiers.forca)})\n` +
            `**DES:** ${attributes.destreza} (${formatSigned(modifiers.destreza)})\n` +
            `**CON:** ${attributes.constituicao} (${formatSigned(modifiers.constituicao)})\n` +
            `**INT:** ${attributes.inteligencia} (${formatSigned(modifiers.inteligencia)})\n` +
            `**SAB:** ${attributes.sabedoria} (${formatSigned(modifiers.sabedoria)})\n` +
            `**CAR:** ${attributes.carisma} (${formatSigned(modifiers.carisma)})\n` +
            `**Modificador Total:** ${formatSigned(totalModifier)}`,
          inline: false,
        },
        {
          name: "⭐ ATRIBUTOS PRIME",
          value: primeList.join(", ") || "Nenhum",
          inline: false,
        },
        ...(halfElfBonusLabel
          ? [
              {
                name: "✨ LINHAGEM HUMANA (MEIO-ELFO)",
                value: `+2 em testes de ${halfElfBonusLabel}`,
                inline: false,
              },
            ]
          : []),
        ...(enableSecondaryAttributes
          ? [
              {
                name: "⚡ ATRIBUTOS SECUNDÁRIOS",
                value: secondaryList.join(", ") || "Nenhum",
                inline: false,
              },
            ]
          : []),
        {
          name: "📋 DETALHES",
          value:
            `**PV:** ${hpVal} | **CA:** ${ac} | **MOV:** ${movement}\n` +
            `**Tesouro:** ${treasureVal}\n` +
            `**Sobrecarga (CS):** ${carryingCapacity}\n` +
            `**Idiomas:** ${languages}\n` +
            `**Idade:** ${age} | **Gênero:** ${gender}\n` +
            `**Altura:** ${height} | **Peso:** ${weight}\n` +
            `**Traço Marcante:** ${description}`,
          inline: false,
        },
      ],
      footer: {
        text: `Tentativas de rolagem: ${attemptsCount}x • Gerador de Personagens C&C`,
      },
    };

    const spellLines: string[] = [];
    if (spellSlots?.usesGrimoire) {
      if (spellLists.level0.length > 0) {
        spellLines.push(
          `**Grimório — Nível 0 (${spellSlots.level0}):** ${spellLists.level0.join(", ")}`,
        );
      }
      if (spellLists.level1.length > 0) {
        spellLines.push(
          `**Grimório — Nível 1 (${spellSlots.level1}):** ${spellLists.level1.join(", ")}`,
        );
      }
    } else if (spellSlots) {
      spellLines.push(
        `**Espaços Divinos por dia:** Nível 0: ${spellSlots.level0} | Nível 1: ${spellSlots.level1} (acesso à lista completa da classe)`,
      );
    }
    if (spellLists.innateLevel0.length > 0) {
      spellLines.push(
        `**Inatos de Gnomo (Nível 0 — 1x/dia):** ${spellLists.innateLevel0.join(", ")}`,
      );
    }

    if (spellLines.length > 0) {
      embed.fields.push({
        name: "🔮 MAGIAS",
        value: spellLines.join("\n"),
        inline: false,
      });
    }

    return { embeds: [embed] };
  };

  // Enviar para Discord com dados específicos
  const sendToDiscordWithData = async (generatedData: {
    selectedRace: string;
    selectedClass: string;
    generatedHp: string;
    generatedAge: string;
    generatedHeight: string;
    generatedWeight: string;
    generatedGender: string;
    generatedDescription: string;
    generatedTreasure: string;
    generatedCarryingCapacity: string;
    generatedSpells: GeneratedSpellsState;
    halfElfBonus: AttributeKey | "";
    character?: GeneratedCharacterContext;
  }) => {
    if (!discordWebhook.trim()) {
      return;
    }

    try {
      const selectedPrimes = generatedData.character
        ? generatedData.character.primeAttributes.map(
            (attr) => attributeLabels[attr],
          )
        : attributeKeys
            .filter((attr) => primeAttributeStates[attr].checked)
            .map((attr) => attributeLabels[attr]);

      const selectedSecondaries = enableSecondaryAttributes
        ? generatedData.character
          ? generatedData.character.secondaryAttributes.map(
              (attr) => attributeLabels[attr],
            )
          : attributeKeys
              .filter((attr) => secondaryAttributeStates[attr].checked)
              .map((attr) => attributeLabels[attr])
        : [];

      const characterAttributes =
        generatedData.character?.attributes || finalAttributes;
      const clsData = charClasses.find(
        (c) => c.id === generatedData.selectedClass,
      );
      const slots = getLevel1SpellSlots(
        generatedData.selectedClass,
        characterAttributes,
      );

      const characterData = {
        raceName: getRaceDisplayName(generatedData.selectedRace),
        className: clsData?.name || generatedData.selectedClass,
        classId: generatedData.selectedClass,
        gender: generatedData.generatedGender,
        age: generatedData.generatedAge,
        height: generatedData.generatedHeight,
        weight: generatedData.generatedWeight,
        description: generatedData.generatedDescription,
        attributes: characterAttributes,
        modifiers: {
          forca: calculateModifier(characterAttributes.forca),
          destreza: calculateModifier(characterAttributes.destreza),
          constituicao: calculateModifier(characterAttributes.constituicao),
          inteligencia: calculateModifier(characterAttributes.inteligencia),
          sabedoria: calculateModifier(characterAttributes.sabedoria),
          carisma: calculateModifier(characterAttributes.carisma),
        },
        totalModifier: generatedData.character?.totalModifier ?? totalModifier,
        primeAttributes: selectedPrimes,
        secondaryAttributes: selectedSecondaries,
        halfElfBonusLabel: generatedData.halfElfBonus
          ? attributeLabels[generatedData.halfElfBonus]
          : null,
        hp: generatedData.generatedHp,
        ac: calculateStartingAc(
          generatedData.selectedRace,
          generatedData.selectedClass,
          characterAttributes.destreza,
        ),
        movement: getStartingMovement(
          generatedData.selectedRace,
          generatedData.selectedClass,
        ),
        languages: getStartingLanguages(
          generatedData.selectedRace,
          generatedData.selectedClass,
          characterAttributes.inteligencia,
        ),
        treasure: generatedData.generatedTreasure,
        carryingCapacity: generatedData.generatedCarryingCapacity,
        spells: generatedData.generatedSpells,
        spellSlots: slots,
        rollAttempts: generatedData.character?.rollAttempts ?? rollAttempts,
      };

      const discordMessage = formatDiscordMessage(characterData);

      const response = await fetch(discordWebhook, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(discordMessage),
      });

      if (response.ok) {
        toast("✅ Personagem enviado para Discord com sucesso!");
      } else {
        throw new Error(`Erro HTTP: ${response.status}`);
      }
    } catch (error) {
      console.error("Erro ao enviar para Discord:", error);
      toast(
        "❌ Erro ao enviar para Discord. Verifique o webhook e tente novamente.",
      );
    }
  };

  // Dados derivados da classe selecionada (lookup por slug/id com fallback oficial)
  const selectedClassData = useMemo(
    () =>
      charClasses.find((characterClass) => characterClass.id === selectedClass),
    [charClasses, selectedClass],
  );

  const nextLevelExperience = useMemo(() => {
    const compendiumXp = selectedClassData?.levels.find(
      (level) => level.level === 2,
    )?.experience;
    if (compendiumXp && compendiumXp > 0) return compendiumXp;
    return classLevelFallback[selectedClass]?.nextLevelXp ?? 0;
  }, [selectedClassData, selectedClass]);

  const firstLevelAttackBonusNumber = useMemo(() => {
    const raw = selectedClassData?.levels.find(
      (level) => level.level === 1,
    )?.attackBonus;
    if (raw !== undefined && raw !== "") {
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isNaN(parsed)) return parsed;
    }
    return classLevelFallback[selectedClass]?.attackBonus ?? 0;
  }, [selectedClassData, selectedClass]);

  const firstLevelAttackBonusLabel = formatSigned(firstLevelAttackBonusNumber);
  const formattedRaceName = getRaceDisplayName(selectedRace);
  const formattedClassName = selectedClassData?.name || selectedClass;

  // Criar ficha de personagem preenchida conforme o Livro do Jogador
  const handleCreateSheet = () => {
    if (!hp || !selectedRace || !selectedClass) {
      toast.error("Complete todos os detalhes finais antes de criar a ficha");
      return;
    }

    try {
      const attributeMapping: Record<
        AttributeKey,
        "str" | "dex" | "con" | "int" | "wis" | "cha"
      > = {
        forca: "str",
        destreza: "dex",
        constituicao: "con",
        inteligencia: "int",
        sabedoria: "wis",
        carisma: "cha",
      };

      const attributes = {
        str: { value: 10, type: 3 },
        dex: { value: 10, type: 3 },
        con: { value: 10, type: 3 },
        int: { value: 10, type: 3 },
        wis: { value: 10, type: 3 },
        cha: { value: 10, type: 3 },
      };

      attributeKeys.forEach((ptName) => {
        const enName = attributeMapping[ptName];
        let type = 3; // terciário (ou secundário padrão quando 2 níveis)
        if (primeAttributeStates[ptName].checked) {
          type = 1; // primário
        } else if (
          enableSecondaryAttributes &&
          secondaryAttributeStates[ptName].checked
        ) {
          type = 2; // secundário
        }
        attributes[enName] = {
          value: finalAttributes[ptName],
          type,
        };
      });

      const goldAmount = treasure
        ? Number.parseInt(treasure.replace(/\D/g, ""), 10) || 0
        : 0;
      const rating = encumbranceRating;
      const enc3x = rating * 3;

      const notesArray: string[] = [];
      if (age) notesArray.push(`**Idade**: ${age}`);
      if (height) notesArray.push(`**Altura**: ${height}`);
      if (weight) notesArray.push(`**Peso**: ${weight}`);
      if (gender) notesArray.push(`**Gênero**: ${gender}`);
      if (description) notesArray.push(`**Traço marcante**: ${description}`);
      if (isHalfElfHuman && halfElfBonusAttribute) {
        notesArray.push(
          `**Linhagem Humana (Meio-Elfo)**: +2 em todos os testes de ${attributeLabels[halfElfBonusAttribute]}`,
        );
      }
      if (spellSlotInfo && !spellSlotInfo.usesGrimoire) {
        notesArray.push(
          `**Magias Divinas**: acesso à lista completa de ${formattedClassName} (preparação diária por oração).`,
        );
      }
      const notesText = notesArray.join("\n\n");

      const sheetId = addSheet({
        name: "Novo Personagem",
        race: formattedRaceName,
        class: formattedClassName,
        level: 1,
        portrait: "",
        type: "personagem",
      });

      const characterData: CharacterState = {
        id: sheetId,
        name: "Novo Personagem",
        portrait:
          "https://i.pinimg.com/736x/29/f9/96/29f996b8d38b9e6d2b3e7cc70df54bcb.jpg",
        attr: attributes,
        ac: {
          head: 0,
          main: startingAc,
        },
        hp: {
          current: Number.parseInt(hp, 10) || 1,
          max: Number.parseInt(hp, 10) || 1,
          temp: 0,
        },
        stats: {
          capacity: 0,
          speed: startingMovement,
          bth: firstLevelAttackBonusNumber,
        },
        info: {
          charClass: formattedClassName,
          race: formattedRaceName,
          disposition: "",
          level: 1,
          xp: 0,
          nextLevel: nextLevelExperience,
          languages: startingLanguages,
        },
        armor: {
          helm: "",
          main: "",
          shield: "",
          magicalItem: "",
        },
        treasure: {
          platinum: 0,
          gold: goldAmount,
          silver: 0,
          copper: 0,
        },
        encumbrance: {
          total: 0,
          rating,
          enc3x,
        },
        tracking: {
          water: 0,
          food: 0,
          arrows: 0,
          torches: 0,
          conditions: "",
        },
        abilities: [],
        notes: notesText,
      };

      const spellsData = {
        level: {
          lv0: spellSlotInfo?.level0 ?? 0,
          lv1: spellSlotInfo?.level1 ?? 0,
          lv2: 0,
          lv3: 0,
          lv4: 0,
          lv5: 0,
          lv6: 0,
          lv7: 0,
          lv8: 0,
          lv9: 0,
        },
        known: [] as Array<{
          id: string;
          name: string;
          level: number;
          slots: number;
          shortDescription?: string;
          description: string;
          icon?: string;
          sourceSpellId?: string;
        }>,
      };

      const findCatalogSpellByName = (spellName: string) => {
        const key = slugify(spellName);
        if (!key) return undefined;
        return catalogSpells.find((sp) => slugify(sp.name) === key);
      };

      if (hasSpellSection) {
        spells.level0.forEach((spellName, index) => {
          const matched = findCatalogSpellByName(spellName);
          spellsData.known.push({
            id: `spell-0-${index}`,
            name: matched?.name ?? spellName,
            level: 0,
            slots: 0,
            shortDescription: matched?.shortDescription ?? "",
            description:
              matched?.completeDescription || matched?.shortDescription || "",
            icon: matched?.thumbnail ?? "",
            ...(matched ? { sourceSpellId: matched.id } : {}),
          });
        });
        spells.innateLevel0.forEach((spellName, index) => {
          const matched = findCatalogSpellByName(spellName);
          const innateNote =
            "*Feitiço inato de Gnomo (1x/dia, como conjurador de 1º nível).*";
          const catalogDesc =
            matched?.completeDescription?.trim() ||
            matched?.shortDescription?.trim() ||
            "";
          spellsData.known.push({
            id: `spell-innate-0-${index}`,
            name: matched?.name ?? spellName,
            level: 0,
            slots: 1,
            shortDescription: matched?.shortDescription ?? "",
            description: catalogDesc
              ? `${innateNote}\n\n${catalogDesc}`
              : innateNote,
            icon: matched?.thumbnail ?? "",
            ...(matched ? { sourceSpellId: matched.id } : {}),
          });
        });
        spells.level1.forEach((spellName, index) => {
          const matched = findCatalogSpellByName(spellName);
          spellsData.known.push({
            id: `spell-1-${index}`,
            name: matched?.name ?? spellName,
            level: 1,
            slots: 0,
            shortDescription: matched?.shortDescription ?? "",
            description:
              matched?.completeDescription || matched?.shortDescription || "",
            icon: matched?.thumbnail ?? "",
            ...(matched ? { sourceSpellId: matched.id } : {}),
          });
        });
      }

      const inventoryData = {
        weapons: [],
        equipments: [],
        items: [],
      };

      saveCharacterToStorage(characterData, spellsData, inventoryData);

      toast.success("Ficha criada com sucesso!");
      router.push(`/fichas/${sheetId}`);
    } catch (error) {
      console.error("Erro ao criar ficha:", error);
      toast.error("Erro ao criar ficha");
    }
  };

  // Contagens e validação de abas
  const selectedPrimeCount = attributeKeys.filter(
    (key) => primeAttributeStates[key].checked,
  ).length;
  const selectedSecondaryCount = attributeKeys.filter(
    (key) => secondaryAttributeStates[key].checked,
  ).length;

  const canAccessStep2 = canSelectRaceClass;
  const canAccessStep3 = selectedRace !== "" && selectedClass !== "";
  const hasValidHalfElfBonus =
    !isHalfElfHuman ||
    (halfElfBonusAttribute !== "" &&
      !primeAttributeStates[halfElfBonusAttribute].checked);
  const canAccessStep4 =
    canAccessStep3 &&
    selectedPrimeCount === maxPrimes &&
    (!enableSecondaryAttributes || selectedSecondaryCount === 2) &&
    hasValidHalfElfBonus;

  // Resumo Markdown para Obsidian
  const markdownRaceName = formattedRaceName;
  const markdownAttributeHeaders = attributeKeys.map((attribute) => {
    const marker = primeAttributeStates[attribute].checked
      ? "▲"
      : enableSecondaryAttributes && secondaryAttributeStates[attribute].checked
        ? "●"
        : "";
    return `**${attributeShortLabels[attribute]}${marker}**`;
  });
  const markdownAttributeValues = attributeKeys.map(
    (attribute) => `${finalAttributes[attribute]}`,
  );
  const formatMarkdownSpellList = (
    level: number,
    spellList: string[],
    suffix = "",
  ) => spellList.map((spell) => `[${level}] [[${spell}]]${suffix}`).join("\n");

  const markdownKnownSpellLines: string[] = [];
  if (spellSlotInfo?.usesGrimoire) {
    if (spells.level0.length > 0) {
      markdownKnownSpellLines.push(formatMarkdownSpellList(0, spells.level0));
    }
    if (spells.level1.length > 0) {
      markdownKnownSpellLines.push(formatMarkdownSpellList(1, spells.level1));
    }
  } else if (spellSlotInfo) {
    markdownKnownSpellLines.push(
      `- Lista completa de ${formattedClassName} (preparação diária por oração)`,
    );
  }
  if (spells.innateLevel0.length > 0) {
    markdownKnownSpellLines.push(
      formatMarkdownSpellList(0, spells.innateLevel0, " *(inato 1x/dia)*"),
    );
  }

  const markdownSpellSlots = spellSlotInfo
    ? [spellSlotInfo.level0, spellSlotInfo.level1, ...Array<number>(8).fill(0)]
    : Array<number>(10).fill(0);
  const markdownGold = treasure
    ? treasure.replace(/\s*PO$/, "")
    : "[preencher]";

  const markdownSummary = [
    `[[${markdownRaceName}]] | [[${formattedClassName || "[preencher]"}]] | **AL:** [preencher] | **NV** 1 | **XP:** 0 / ${nextLevelExperience}`,
    "",
    `| ${markdownAttributeHeaders.join(" | ")} |`,
    "| ----- | -------- | -------- | ------- | ---------- | -------- |",
    `| ${markdownAttributeValues.join(" | ")} |`,
    "",
    `**PV** ${hp || "[preencher]"}/${hp || "[preencher]"} | **CA** ${startingAc} | **BBA** ${firstLevelAttackBonusLabel} | **MOV** ${startingMovement}`,
    `- **Línguas** ${startingLanguages}`,
    ...(isHalfElfHuman && halfElfBonusAttribute
      ? [
          `- **Linhagem Humana** +2 em testes de ${attributeLabels[halfElfBonusAttribute]}`,
        ]
      : []),
    "---",
    `**Equipamentos** (0/${encumbranceRating})`,
    `- ${markdownGold} ouro`,
    "**Mochila** (0/8)",
    "- [preencher item da mochila]",
    "---",
    "**Magias Conhecidas**",
    ...markdownKnownSpellLines,
    "",
    "**Magias Memorizadas**",
    "[0]",
    "[1]",
    "",
    "| 0   | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   | 9   |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    `| ${markdownSpellSlots.map((count) => count || "").join(" | ")} |`,
    "",
    "---",
    "**Background**",
    `- Idade: ${age || "[preencher]"}`,
    `- Altura: ${height || "[preencher]"}`,
    `- Peso: ${weight || "[preencher]"}`,
    `- Gênero: ${gender || "[preencher]"}`,
    `- Traço marcante: ${description || "[preencher]"}`,
  ].join("\n");

  return (
    <div className="flex flex-col gap-8 pt-8 max-w-4xl mx-auto">
      <header className="page-header-bar flex items-center gap-3 px-4 py-3">
        <SidebarTrigger variant="outline" size="lg" className="p-4 shrink-0" />
        <div className="min-w-0">
          <h1 className="scroll-m-20 text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
            Construtor de aventureiro
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Crie personagens seguindo as regras do Livro do Jogador.
          </p>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="step1">
            <span className="md:hidden">1.</span>
            <span className="hidden md:block">1. Atributos</span>
          </TabsTrigger>
          <TabsTrigger value="step2" disabled={!canAccessStep2}>
            <span className="md:hidden">2.</span>
            <span className="hidden md:block">2. Raça/Classe</span>
          </TabsTrigger>
          <TabsTrigger value="step3" disabled={!canAccessStep3}>
            <span className="md:hidden">3.</span>
            <span className="hidden md:block">3. Atrib. Primários</span>
          </TabsTrigger>
          <TabsTrigger value="step4" disabled={!canAccessStep4}>
            <span className="md:hidden">4.</span>
            <span className="hidden md:block">4. Detalhes Finais</span>
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: Rolar e Alocar Atributos */}
        <TabsContent value="step1" className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold">
              1. Role e distribua os atributos
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Role 3d6 (padrão do Livro do Jogador) ou 4d6 (opcional do Guia do
              Guardião) e use <strong>Trocar</strong> para alocar os valores nos
              atributos que preferir, ou edite manualmente.
            </p>
          </div>

          <div
            id="attributes"
            className="grid grid-cols-2 md:grid-cols-3 gap-4"
          >
            {attributeKeys.map((attrKey) => {
              const score = baseAttributes[attrKey];
              const mod = calculateModifier(score);
              const isSwapSource = swapSourceAttr === attrKey;
              const isSwapTarget =
                swapSourceAttr !== null && swapSourceAttr !== attrKey;

              return (
                <div
                  key={attrKey}
                  className={`rounded-lg border p-3 space-y-2 transition-colors ${
                    isSwapSource ? "border-primary bg-primary/5" : ""
                  }`}
                >
                  <CharGen.NumberInput
                    label={`${attributeLabels[attrKey]} (${formatSigned(mod)})`}
                    id={attributeInputIds[attrKey]}
                    value={score}
                    min={3}
                    max={18}
                    onChange={(val) =>
                      handleManualAttributeChange(attrKey, val)
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      isSwapSource
                        ? "default"
                        : isSwapTarget
                          ? "secondary"
                          : "ghost"
                    }
                    className="w-full text-xs"
                    onClick={() => handleSwapAttributeClick(attrKey)}
                  >
                    <ArrowLeftRight className="size-3.5 mr-1.5" />
                    {isSwapSource
                      ? "Cancelar troca"
                      : isSwapTarget
                        ? `Trocar com ${attributeShortLabels[swapSourceAttr]}`
                        : "Trocar"}
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="flex gap-4 items-center justify-between flex-wrap">
            <div className="flex gap-2 flex-wrap">
              <Button type="button" onClick={handleRollAttributes}>
                Rolar atributos (3d6)
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleRollAttributes4d6}
              >
                Rolar atributos (4d6)
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleQuickCharacter}
              >
                Gerar personagem rápido
              </Button>
            </div>
            <p className="flex gap-1 items-center">
              <span>Tentativas:</span>
              <Badge>{rollAttempts}x</Badge>
            </p>
          </div>

          {canAccessStep2 && (
            <div className="flex justify-end">
              <Button onClick={() => setActiveTab("step2")}>
                Próxima etapa →
              </Button>
            </div>
          )}
        </TabsContent>

        {/* Aba 2: Raça e Classe */}
        <TabsContent value="step2" className="space-y-6">
          <h2 className="text-xl font-semibold">2. Selecione raça e classe</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CharGen.TextSelect
              placeholder="Selecione uma raça"
              label="Raça"
              values={charRaces}
              value={selectedRace}
              disabled={!canSelectRaceClass}
              onChange={handleSelectRace}
            />
            <CharGen.TextSelect
              placeholder="Selecione uma classe"
              label="Classe"
              values={charClasses}
              value={selectedClass}
              disabled={!canSelectRaceClass}
              onChange={handleSelectClass}
            />
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setActiveTab("step1")}>
              ← Voltar
            </Button>
            {canAccessStep3 && (
              <Button onClick={() => setActiveTab("step3")}>
                Próxima etapa →
              </Button>
            )}
          </div>
        </TabsContent>

        {/* Aba 3: Atributos Primários */}
        <TabsContent value="step3" className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold">
              <span>3. Selecionar Atributos Primários: </span>
              <Badge
                variant={
                  selectedPrimeCount !== maxPrimes ? "destructive" : "default"
                }
              >
                {selectedPrimeCount}/{maxPrimes}
              </Badge>
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {selectedRace.toLowerCase().startsWith("humano")
                ? "Humanos têm 3 atributos primários: o obrigatório da classe e mais 2 à sua escolha."
                : "Raças não-humanas têm 2 atributos primários: o obrigatório da classe e mais 1 à sua escolha."}
            </p>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
              {attributeKeys.map((attr) => {
                const state = primeAttributeStates[attr];
                const isRequired = requiredPrimes.includes(attr);
                const score = finalAttributes[attr];
                const mod = calculateModifier(score);

                return (
                  <LabeledCheckbox
                    key={attr}
                    id={`primary-${attr}`}
                    value={state.checked}
                    label={`${state.label} (${score} / ${formatSigned(mod)})`}
                    onChange={() => togglePrimeAttribute(attr)}
                    disabled={isRequired}
                    required={isRequired}
                  />
                );
              })}
            </div>
          </div>

          {isHalfElfHuman && (
            <>
              <hr />

              <div>
                <h2 className="text-xl font-semibold flex items-center gap-2 flex-wrap">
                  <span>Bônus de Linhagem Humana (+2 em testes):</span>
                  <Badge
                    variant={hasValidHalfElfBonus ? "default" : "destructive"}
                  >
                    {hasValidHalfElfBonus ? "1/1" : "0/1"}
                  </Badge>
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Meio-Elfos de linhagem humana escolhem 1 atributo não-primário
                  para receber +2 em todos os testes de atributo (Livro do
                  Jogador, p. 95).
                </p>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                  {attributeKeys.map((attr) => {
                    const isPrime = primeAttributeStates[attr].checked;
                    const isSelected = halfElfBonusAttribute === attr;
                    const score = finalAttributes[attr];
                    const mod = calculateModifier(score);

                    return (
                      <LabeledCheckbox
                        key={attr}
                        id={`half-elf-bonus-${attr}`}
                        value={isSelected}
                        label={`${attributeLabels[attr]} (${score} / ${formatSigned(mod)})`}
                        onChange={() =>
                          setHalfElfBonusAttribute(isSelected ? "" : attr)
                        }
                        disabled={isPrime}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {enableSecondaryAttributes && (
            <>
              <hr />

              <div>
                <h2 className="text-xl font-semibold">
                  <span>Selecionar Atributos Secundários: </span>
                  <Badge
                    variant={
                      selectedSecondaryCount !== 2 ? "destructive" : "default"
                    }
                  >
                    {selectedSecondaryCount}/2
                  </Badge>
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Escolha exatamente 2 atributos secundários (não podem ser
                  primários)
                </p>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                  {attributeKeys.map((attr) => {
                    const state = secondaryAttributeStates[attr];
                    const isPrime = primeAttributeStates[attr].checked;

                    return (
                      <LabeledCheckbox
                        key={attr}
                        id={`secondary-${attr}`}
                        value={state.checked}
                        label={state.label}
                        onChange={() => toggleSecondaryAttribute(attr)}
                        disabled={isPrime}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setActiveTab("step2")}>
              ← Voltar
            </Button>
            {canAccessStep4 && (
              <Button onClick={() => setActiveTab("step4")}>
                Próxima etapa →
              </Button>
            )}
          </div>
        </TabsContent>

        {/* Aba 4: Detalhes Finais */}
        <TabsContent value="step4" className="space-y-6">
          <h2 className="text-xl font-semibold">
            4. Rolar detalhes finais e feitiços iniciais
          </h2>

          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
            <div className="grid gap-1.5 w-full sm:w-80">
              <Label htmlFor="hp-rule-select">
                Regra de Pontos de Vida (p. 11)
              </Label>
              <Select
                value={hpRule}
                onValueChange={(value) => setHpRule(value as HpGenerationRule)}
              >
                <SelectTrigger id="hp-rule-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(hpRuleLabels) as HpGenerationRule[]).map(
                    (ruleKey) => (
                      <SelectItem key={ruleKey} value={ruleKey}>
                        {hpRuleLabels[ruleKey]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={() => handleRollFinalDetails()}
              disabled={!canAccessStep4}
            >
              Rolar detalhes finais
            </Button>
          </div>

          {hasSpellSection &&
            (hp !== "" ||
              spells.innateLevel0.length > 0 ||
              spells.level0.length > 0) && (
              <div className="border rounded-lg p-4 space-y-4">
                <h3 className="text-lg font-semibold">
                  Magias e Espaços (1º Nível)
                </h3>

                {spellSlotInfo?.usesGrimoire && (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Grimório inicial de {formattedClassName}:{" "}
                      <strong>{spellSlotInfo.level0}</strong> de nível 0 e{" "}
                      <strong>{spellSlotInfo.level1}</strong> de nível 1
                      {spellSlotInfo.hasBonusLevel1
                        ? " (inclui +1 feitiço bônus por Inteligência ≥ 13)"
                        : ""}
                      .
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium mb-2">
                          Nível 0 ({spells.level0.length})
                        </h4>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {spells.level0.map((spell) => (
                            <li key={`lv0-${spell}`}>{spell}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">
                          Nível 1 ({spells.level1.length})
                        </h4>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {spells.level1.map((spell) => (
                            <li key={`lv1-${spell}`}>{spell}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {spellSlotInfo && !spellSlotInfo.usesGrimoire && (
                  <div className="space-y-3">
                    <div className="flex gap-2 flex-wrap">
                      <Badge variant="secondary">
                        Nível 0: {spellSlotInfo.level0} espaços/dia
                      </Badge>
                      <Badge variant="secondary">
                        Nível 1: {spellSlotInfo.level1}{" "}
                        {spellSlotInfo.level1 === 1 ? "espaço" : "espaços"}/dia
                        {spellSlotInfo.hasBonusLevel1
                          ? " (inclui +1 por Sabedoria ≥ 13)"
                          : ""}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formattedClassName}s têm acesso a todos os feitiços
                      disponíveis da classe para o nível atual (preparados
                      diariamente por oração). Todos serão adicionados à ficha:
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium mb-2">
                          Nível 0 ({spells.level0.length})
                        </h4>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {spells.level0.map((spell) => (
                            <li key={`div-lv0-${spell}`}>{spell}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">
                          Nível 1 ({spells.level1.length})
                        </h4>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {spells.level1.map((spell) => (
                            <li key={`div-lv1-${spell}`}>{spell}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {spells.innateLevel0.length > 0 && (
                  <div className="pt-2 border-t">
                    <h4 className="font-medium mb-2">
                      Feitiços Inatos de Gnomo — Nível 0 (1x/dia, adicionais aos
                      da classe)
                    </h4>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {spells.innateLevel0.map((spell) => (
                        <li key={`innate-${spell}`}>{spell}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <CharGen.TextInput disabled label="PV" id="hp" value={hp} />
            <CharGen.TextInput
              disabled
              label="CA (sem armadura)"
              id="ac"
              value={hp ? String(startingAc) : ""}
            />
            <CharGen.TextInput
              disabled
              label="Movimento"
              id="movement"
              value={hp ? startingMovement : ""}
            />
            <CharGen.TextInput
              disabled
              label="BBA"
              id="bth"
              value={hp ? firstLevelAttackBonusLabel : ""}
            />
            <CharGen.TextInput
              disabled
              label="Tesouro inicial"
              id="treasure"
              value={treasure}
            />
            <CharGen.TextInput
              disabled
              label="Sobrecarga (CS)"
              id="carryingCapacity"
              value={hp ? String(encumbranceRating) : ""}
            />
            <CharGen.TextInput disabled label="Idade" id="age" value={age} />
            <CharGen.TextInput
              disabled
              label="Gênero"
              id="gender"
              value={gender}
            />
            <CharGen.TextInput
              disabled
              label="Altura"
              id="height"
              value={height}
            />
            <CharGen.TextInput
              disabled
              label="Peso"
              id="weight"
              value={weight}
            />
            <CharGen.TextInput
              disabled
              label="Traço marcante"
              id="description"
              value={description}
            />
            <CharGen.TextInput
              disabled
              label="Idiomas"
              id="languages"
              value={hp ? startingLanguages : ""}
            />
          </div>

          <div className="flex justify-between flex-wrap gap-2">
            <Button variant="outline" onClick={() => setActiveTab("step3")}>
              ← Voltar
            </Button>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={handleResetCharacter}>
                Começar de novo
              </Button>
              <Button variant="outline" onClick={handleQuickCharacter}>
                Gerar personagem rápido
              </Button>
              <Button onClick={handleCreateSheet} disabled={!hp}>
                Criar ficha
              </Button>
            </div>
          </div>

          {showObsidianMarkdown && (
            <div className="border rounded-lg p-5 bg-muted/40 space-y-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <h4 className="text-sm font-semibold">
                  Markdown para Obsidian
                </h4>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!canAccessStep4 || !hp}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(markdownSummary);
                      toast.success("Resumo copiado em Markdown.");
                    } catch (error) {
                      console.error(
                        "Erro ao copiar o resumo em Markdown:",
                        error,
                      );
                      toast.error(
                        "Não foi possível copiar o resumo. Verifique as permissões da área de transferência.",
                      );
                    }
                  }}
                >
                  Copiar Markdown
                </Button>
              </div>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-background p-4 text-sm">
                {markdownSummary}
              </pre>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Resumo dos Atributos Finais - Fixo abaixo das abas */}
      {canSelectRaceClass && (
        <div className="border rounded-lg p-6 bg-muted/50 space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-4">Resumo do Personagem</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Raça:</span>
                <Badge variant="secondary">
                  {selectedRace ? formattedRaceName : "Não selecionada"}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Classe:</span>
                <Badge variant="secondary">
                  {selectedClass ? formattedClassName : "Não selecionada"}
                </Badge>
              </div>
            </div>
          </div>

          {(selectedPrimeCount > 0 ||
            (enableSecondaryAttributes && selectedSecondaryCount > 0) ||
            (isHalfElfHuman && halfElfBonusAttribute)) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedPrimeCount > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">
                    ⭐ Atributos Primários
                  </h4>
                  <div className="flex flex-wrap gap-1">
                    {attributeKeys
                      .filter((attr) => primeAttributeStates[attr].checked)
                      .map((attr) => (
                        <Badge key={attr} variant="default" className="text-xs">
                          {attributeLabels[attr]}
                        </Badge>
                      ))}
                  </div>
                </div>
              )}
              {isHalfElfHuman && halfElfBonusAttribute && (
                <div>
                  <h4 className="text-sm font-medium mb-2">
                    ✨ Linhagem Humana (+2 em testes)
                  </h4>
                  <Badge variant="secondary" className="text-xs">
                    {attributeLabels[halfElfBonusAttribute]}
                  </Badge>
                </div>
              )}
              {enableSecondaryAttributes && selectedSecondaryCount > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">
                    ⚡ Atributos Secundários
                  </h4>
                  <div className="flex flex-wrap gap-1">
                    {attributeKeys
                      .filter((attr) => secondaryAttributeStates[attr].checked)
                      .map((attr) => (
                        <Badge key={attr} variant="outline" className="text-xs">
                          {attributeLabels[attr]}
                        </Badge>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <h4 className="text-sm font-medium mb-3">
              Atributos Finais (com bônus racial)
            </h4>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
              {attributeKeys.map((attrKey) => {
                const value = finalAttributes[attrKey];
                const mod = calculateModifier(value);
                const racialDiff = value - baseAttributes[attrKey];
                return (
                  <div key={attrKey} className="flex flex-col items-center">
                    <span className="text-xs text-muted-foreground mb-1">
                      {attributeShortLabels[attrKey]}
                      {racialDiff !== 0 ? ` (${formatSigned(racialDiff)})` : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-lg font-bold">
                        {value}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        ({formatSigned(mod)})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex justify-center">
              <p className="flex gap-2 items-center">
                <span className="text-sm">Modificador Total:</span>
                <Badge
                  variant={
                    totalModifier < 0
                      ? "destructive"
                      : totalModifier > 0
                        ? "default"
                        : "secondary"
                  }
                >
                  {formatSigned(totalModifier)}
                </Badge>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
