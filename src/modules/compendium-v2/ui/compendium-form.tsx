"use client";

import { Info, Plus, Sparkles, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { IconPickerButton } from "@/components/icon-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  fromQualitySelectValue,
  getItemQualityMeta,
  ITEM_QUALITY_OPTIONS,
  normalizeItemClassification,
  toQualitySelectValue,
} from "@/modules/fichas/item-quality";
import type { ItemClassification } from "@/modules/fichas/types";
import type { TaleSpireMiniData } from "@/modules/talespire";
import { TaleSpireMiniField } from "@/modules/talespire/ui/talespire-mini-field";
import {
  useCompendiumAbilities,
  useCompendiumLists,
} from "../data/use-compendium-catalog";
import {
  createTemplateDocument,
  getTemplatesByCategory,
} from "../domain/templates";
import {
  type ClassLevel,
  COMPENDIUM_CATEGORIES,
  COMPENDIUM_CATEGORY_LABELS,
  type CompendiumCategory,
  type CompendiumEntity,
  type CompendiumUpsertInput,
  getSpellClasses,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  normalizeSpellClasses,
  normalizeTag,
  parseListInput,
  parseTagsInput,
  resolveThumbnailSrc,
  SAVING_THROWS,
  type SavingThrowType,
  SPELL_TYPE_LABELS,
  SPELL_TYPES,
  type SpellClassLevel,
  type SpellType,
  slugify,
} from "../domain/types";
import { MarkdownEditor } from "./markdown-editor";

interface CompendiumFormProps {
  initialValue?: CompendiumEntity;
  initialCategory?: CompendiumCategory;
  isAdmin?: boolean;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (value: CompendiumUpsertInput) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  deleteLabel?: string;
}

function defaultClassLevels(): ClassLevel[] {
  return [
    { level: 1, newHP: "d8", attackBonus: 0, experience: 0 },
    { level: 2, newHP: "d8", attackBonus: 1, experience: 2001 },
  ];
}

export function CompendiumForm({
  initialValue,
  initialCategory = "regras",
  isAdmin = false,
  submitLabel,
  loading,
  onSubmit,
  onCancel,
  onDelete,
  deleteLabel = "Deletar",
}: CompendiumFormProps) {
  const isEditing = Boolean(initialValue?.id);
  const [category, setCategory] = useState<CompendiumCategory>(
    initialValue?.category ?? initialCategory,
  );

  // Campos comuns
  const [name, setName] = useState(initialValue?.name ?? "");
  const [shortDescription, setShortDescription] = useState(
    initialValue?.shortDescription ?? "",
  );
  const [dmScreen, setDmScreen] = useState(initialValue?.dmScreen ?? false);
  const [thumbnail, setThumbnail] = useState(initialValue?.thumbnail ?? "");
  const [tagsInput, setTagsInput] = useState(
    (initialValue?.tags ?? []).join(", "),
  );
  const [completeDescription, setCompleteDescription] = useState(
    initialValue?.completeDescription ??
      createTemplateDocument(initialValue?.category ?? initialCategory),
  );
  const [templateId, setTemplateId] = useState("");
  const [saveAsGlobal, setSaveAsGlobal] = useState(
    isAdmin && (!initialValue || initialValue.scope === "global"),
  );

  // Item
  const [itemType, setItemType] = useState(
    initialValue?.category === "itens" ? initialValue.type : "equipamento",
  );
  const [itemEffect, setItemEffect] = useState(
    initialValue?.category === "itens" ? initialValue.effect : "",
  );
  const [itemGold, setItemGold] = useState(
    initialValue?.category === "itens" ? String(initialValue.gold) : "0",
  );
  const [itemEv, setItemEv] = useState(
    initialValue?.category === "itens" && initialValue.ev !== null
      ? String(initialValue.ev)
      : "",
  );
  const [itemClassification, setItemClassification] = useState<
    ItemClassification | undefined
  >(
    initialValue?.category === "itens"
      ? normalizeItemClassification(initialValue.classification)
      : undefined,
  );

  // Feitiço (suporta múltiplas classes/níveis)
  const [spellClasses, setSpellClasses] = useState<SpellClassLevel[]>(() =>
    initialValue?.category === "feitiços"
      ? getSpellClasses(initialValue)
      : [{ type: "mago", level: 0 }],
  );

  // Raça
  const [raceAttributes, setRaceAttributes] = useState(
    initialValue?.category === "raças" ? initialValue.attributes : "",
  );
  const [raceLanguages, setRaceLanguages] = useState(
    initialValue?.category === "raças" ? initialValue.languages.join(", ") : "",
  );
  const [raceSize, setRaceSize] = useState(
    initialValue?.category === "raças" ? initialValue.size : "Médio",
  );
  const [raceMovement, setRaceMovement] = useState(
    initialValue?.category === "raças" ? initialValue.movement : "30ft (9m)",
  );
  const [raceTypicalClasses, setRaceTypicalClasses] = useState(
    initialValue?.category === "raças" ? initialValue.typicalClasses : "",
  );
  const [raceClassMod, setRaceClassMod] = useState(
    initialValue?.category === "raças" ? initialValue.classMod : "",
  );
  const [raceVision, setRaceVision] = useState(
    initialValue?.category === "raças" ? initialValue.vision : "",
  );

  // Habilidade
  const [abilityType, setAbilityType] = useState(
    initialValue?.category === "habilidades" ? initialValue.type : "",
  );

  // Monstro
  const [monsterLevel, setMonsterLevel] = useState(
    initialValue?.category === "monstros" ? String(initialValue.level) : "1",
  );
  const [monsterAc, setMonsterAc] = useState(
    initialValue?.category === "monstros" ? String(initialValue.ac) : "12",
  );
  const [monsterHp, setMonsterHp] = useState(
    initialValue?.category === "monstros" ? String(initialValue.hp) : "6",
  );
  const [monsterMr, setMonsterMr] = useState(
    initialValue?.category === "monstros" ? String(initialValue.mr) : "0",
  );
  const [monsterSavingThrow, setMonsterSavingThrow] = useState<SavingThrowType>(
    initialValue?.category === "monstros" ? initialValue.savingThrow : "físico",
  );
  const [monsterInteligencia, setMonsterInteligencia] = useState(
    initialValue?.category === "monstros" ? initialValue.inteligencia : "",
  );
  const [monsterMovement, setMonsterMovement] = useState(
    initialValue?.category === "monstros" ? initialValue.movement : "",
  );
  const [monsterDisposition, setMonsterDisposition] = useState(
    initialValue?.category === "monstros" ? initialValue.disposition : "",
  );
  const [monsterSanity, setMonsterSanity] = useState(
    initialValue?.category === "monstros" ? initialValue.sanity : "",
  );
  const [monsterWeather, setMonsterWeather] = useState(
    initialValue?.category === "monstros" ? initialValue.weather : "",
  );
  const [monsterBiome, setMonsterBiome] = useState(
    initialValue?.category === "monstros" ? initialValue.biome : "",
  );
  const [monsterXp, setMonsterXp] = useState(
    initialValue?.category === "monstros" ? initialValue.xp : "",
  );
  const [monsterTreasure, setMonsterTreasure] = useState(
    initialValue?.category === "monstros" ? initialValue.treasure : "",
  );
  const [monsterQuantity, setMonsterQuantity] = useState(
    initialValue?.category === "monstros" ? initialValue.quantity : "",
  );
  const [monsterTaleSpireMini, setMonsterTaleSpireMini] = useState<
    TaleSpireMiniData | undefined
  >(
    initialValue?.category === "monstros"
      ? initialValue.taleSpireMini
      : undefined,
  );

  // Classe
  const [classHitDice, setClassHitDice] = useState(
    initialValue?.category === "classes" ? initialValue.hitDice : "1d8",
  );
  const [classDisposition, setClassDisposition] = useState(
    initialValue?.category === "classes"
      ? initialValue.disposition
      : "Qualquer",
  );
  const [classPrimaryAttr, setClassPrimaryAttr] = useState(
    initialValue?.category === "classes" ? initialValue.primaryAttribute : "",
  );
  const [classWeapons, setClassWeapons] = useState(
    initialValue?.category === "classes" ? initialValue.weapons : "",
  );
  const [classArmor, setClassArmor] = useState(
    initialValue?.category === "classes" ? initialValue.armor : "",
  );
  const [classLevels, setClassLevels] = useState<ClassLevel[]>(
    initialValue?.category === "classes" && initialValue.levels.length > 0
      ? initialValue.levels
      : defaultClassLevels(),
  );

  // Traits compartilhados (raças, classes, monstros)
  const [selectedTraits, setSelectedTraits] = useState<string[]>(
    initialValue &&
      (initialValue.category === "raças" ||
        initialValue.category === "classes" ||
        initialValue.category === "monstros")
      ? initialValue.traits
      : [],
  );
  const [traitSearch, setTraitSearch] = useState("");

  // Lista
  const [listTag, setListTag] = useState(
    initialValue?.category === "listas" ? initialValue.listTag : "",
  );

  const [error, setError] = useState<string | null>(null);

  const { lists } = useCompendiumLists();
  const needsTraits =
    category === "raças" || category === "classes" || category === "monstros";
  const { abilities } = useCompendiumAbilities();

  const templates = useMemo(() => getTemplatesByCategory(category), [category]);

  const filteredAbilities = useMemo(() => {
    if (!needsTraits) return [];
    const term = traitSearch.trim().toLowerCase();
    const entityNameLower = name.trim().toLowerCase();

    return abilities
      .filter((ab) => {
        if (!term) return true;
        return (
          ab.name.toLowerCase().includes(term) ||
          ab.type.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        const aSelected = selectedTraits.includes(a.id) ? 0 : 1;
        const bSelected = selectedTraits.includes(b.id) ? 0 : 1;
        if (aSelected !== bSelected) return aSelected - bSelected;

        const aMatches =
          entityNameLower && a.type.toLowerCase().startsWith(entityNameLower)
            ? 0
            : 1;
        const bMatches =
          entityNameLower && b.type.toLowerCase().startsWith(entityNameLower)
            ? 0
            : 1;
        if (aMatches !== bMatches) return aMatches - bMatches;

        return a.name.localeCompare(b.name, "pt-BR");
      })
      .slice(0, 60);
  }, [abilities, needsTraits, traitSearch, name, selectedTraits]);

  const currentTags = useMemo(() => parseTagsInput(tagsInput), [tagsInput]);

  const handleToggleQuickListTag = (tag: string) => {
    const normalized = normalizeTag(tag);
    const set = new Set(currentTags);
    if (set.has(normalized)) set.delete(normalized);
    else set.add(normalized);
    setTagsInput(Array.from(set).join(", "));
  };

  const handleToggleTrait = (abilityId: string) => {
    setSelectedTraits((prev) =>
      prev.includes(abilityId)
        ? prev.filter((id) => id !== abilityId)
        : [...prev, abilityId],
    );
  };

  const handleCategoryChange = (value: string) => {
    const next = value as CompendiumCategory;
    setCategory(next);
    if (!isEditing) {
      setCompleteDescription(createTemplateDocument(next));
      setTemplateId("");
    }
  };

  const handleApplyTemplate = (value: string) => {
    if (value === "none") {
      setTemplateId("");
      return;
    }
    setTemplateId(value);
    setCompleteDescription(createTemplateDocument(category, value));
  };

  const handleAddClassLevel = () => {
    setClassLevels((prev) => {
      if (prev.length >= 24) return prev;
      const nextLevel =
        prev.length > 0 ? Math.min(24, prev[prev.length - 1].level + 1) : 1;
      return [
        ...prev,
        {
          level: nextLevel,
          newHP: classHitDice.replace(/^1/, "") || "d8",
          attackBonus: Math.max(0, nextLevel - 1),
          experience: 0,
        },
      ];
    });
  };

  const handleUpdateClassLevel = (
    index: number,
    field: keyof ClassLevel,
    raw: string,
  ) => {
    setClassLevels((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === "newHP") return { ...row, newHP: raw };
        return { ...row, [field]: Number(raw) || 0 };
      }),
    );
  };

  const handleRemoveClassLevel = (index: number) => {
    setClassLevels((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Nome é obrigatório.");
      return;
    }

    const common = {
      name: trimmedName,
      shortDescription: shortDescription.trim(),
      dmScreen,
      thumbnail: thumbnail.trim(),
      tags: parseTagsInput(tagsInput),
      completeDescription,
      targetScope:
        isAdmin && saveAsGlobal ? ("global" as const) : ("user" as const),
    };

    let payload: CompendiumUpsertInput;

    switch (category) {
      case "regras":
        payload = { ...common, category: "regras" };
        break;
      case "itens":
        payload = {
          ...common,
          category: "itens",
          type: itemType,
          effect: itemEffect.trim(),
          gold: Number(itemGold) || 0,
          ev: itemEv.trim() === "" ? null : Number(itemEv) || 0,
          ...(itemClassification ? { classification: itemClassification } : {}),
        };
        break;
      case "feitiços": {
        const normalizedClasses = normalizeSpellClasses(spellClasses);
        const primary = normalizedClasses[0];
        payload = {
          ...common,
          category: "feitiços",
          level: primary.level,
          type: primary.type,
          classes: normalizedClasses,
        };
        break;
      }
      case "raças":
        payload = {
          ...common,
          category: "raças",
          attributes: raceAttributes.trim(),
          languages: parseListInput(raceLanguages),
          size: raceSize.trim(),
          movement: raceMovement.trim(),
          typicalClasses: raceTypicalClasses.trim(),
          classMod: raceClassMod.trim(),
          vision: raceVision.trim(),
          traits: selectedTraits,
        };
        break;
      case "habilidades":
        payload = {
          ...common,
          category: "habilidades",
          type: abilityType.trim(),
        };
        break;
      case "monstros":
        payload = {
          ...common,
          category: "monstros",
          level: Number(monsterLevel) || 0,
          ac: Number(monsterAc) || 10,
          hp: Number(monsterHp) || 1,
          mr: Number(monsterMr) || 0,
          savingThrow: monsterSavingThrow,
          inteligencia: monsterInteligencia.trim(),
          movement: monsterMovement.trim(),
          disposition: monsterDisposition.trim(),
          sanity: monsterSanity.trim(),
          weather: monsterWeather.trim(),
          biome: monsterBiome.trim(),
          xp: monsterXp.trim(),
          treasure: monsterTreasure.trim(),
          quantity: monsterQuantity.trim(),
          traits: selectedTraits,
          ...(monsterTaleSpireMini
            ? { taleSpireMini: monsterTaleSpireMini }
            : {}),
        };
        break;
      case "classes":
        payload = {
          ...common,
          category: "classes",
          hitDice: classHitDice.trim(),
          disposition: classDisposition.trim(),
          primaryAttribute: classPrimaryAttr.trim(),
          weapons: classWeapons.trim(),
          armor: classArmor.trim(),
          levels: classLevels,
          traits: selectedTraits,
        };
        break;
      case "listas":
        payload = {
          ...common,
          category: "listas",
          listTag: normalizeTag(listTag.trim() || slugify(trimmedName)),
        };
        break;
    }

    await onSubmit(payload);
  };

  const isNonAdminEditingGlobal =
    isEditing && initialValue?.scope === "global" && !isAdmin;

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      {isNonAdminEditingGlobal && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
          <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
          <p>
            Este item pertence ao catálogo <strong>Global</strong>. Ao salvar,
            será criada uma cópia pessoal <strong>(modificado)</strong> que
            substituirá o original apenas para a sua conta — você poderá
            restaurar o original a qualquer momento.
          </p>
        </div>
      )}

      {/* Campos comuns */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="compendium-name">Nome</Label>
          <Input
            id="compendium-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome do registro"
            required
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="compendium-short-desc">
            Descrição curta / Subtítulo
          </Label>
          <Input
            id="compendium-short-desc"
            value={shortDescription}
            onChange={(event) => setShortDescription(event.target.value)}
            placeholder="Resumo rápido exibido em cards e subtítulos"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="compendium-category-select">Categoria</Label>
          <Select
            value={category}
            onValueChange={handleCategoryChange}
            disabled={isEditing}
          >
            <SelectTrigger id="compendium-category-select">
              <SelectValue placeholder="Selecione uma categoria" />
            </SelectTrigger>
            <SelectContent>
              {COMPENDIUM_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {COMPENDIUM_CATEGORY_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="compendium-thumbnail">
            Thumbnail (URL ou ícone em /new-icons/)
          </Label>
          <div className="flex items-center gap-2">
            {resolveThumbnailSrc(thumbnail) && (
              // biome-ignore lint/performance/noImgElement: Pré-visualização de URL ou ícone local
              <img
                src={resolveThumbnailSrc(thumbnail) ?? ""}
                alt="Pré-visualização da thumbnail"
                className="h-9 w-9 shrink-0 rounded-md border bg-muted/40 object-contain p-0.5"
              />
            )}
            <Input
              id="compendium-thumbnail"
              value={thumbnail}
              onChange={(event) => setThumbnail(event.target.value)}
              placeholder="/new-icons/weapons/daggers/dagger-black.webp ou https://..."
            />
            <IconPickerButton
              value={thumbnail}
              onSelect={(iconPath) => setThumbnail(iconPath)}
              modalTitle="Escolher thumbnail"
            />
          </div>
        </div>

        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="compendium-tags">Tags (separadas por vírgula)</Label>
          <Input
            id="compendium-tags"
            value={tagsInput}
            onChange={(event) => setTagsInput(event.target.value)}
            placeholder="ex: kit-inicial, combate, raro"
          />
          {category !== "listas" && lists.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs text-muted-foreground">
                Adicionar a uma lista:
              </span>
              {lists.map((list) => {
                const active = currentTags.includes(list.listTag);
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => handleToggleQuickListTag(list.listTag)}
                    className="cursor-pointer"
                  >
                    <Badge variant={active ? "default" : "outline"}>
                      {active ? "✓ " : "+ "}
                      {list.name}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-6 md:col-span-2 pt-1">
          <div className="flex items-center gap-2">
            <Checkbox
              id="compendium-dmscreen"
              checked={dmScreen}
              onCheckedChange={(checked) => setDmScreen(checked === true)}
            />
            <Label htmlFor="compendium-dmscreen" className="cursor-pointer">
              Exibir no Escudo do Mestre (dmScreen)
            </Label>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="compendium-global"
                checked={saveAsGlobal}
                onCheckedChange={(checked) => setSaveAsGlobal(checked === true)}
              />
              <Label htmlFor="compendium-global" className="cursor-pointer">
                Salvar no catálogo Global (Admin)
              </Label>
            </div>
          )}
        </div>
      </div>

      {/* Campos específicos por categoria */}
      {category === "itens" && (
        <div className="rounded-lg border p-4 space-y-4">
          <h3 className="font-semibold text-sm">Campos do Item</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="item-type">Tipo</Label>
              <Select value={itemType} onValueChange={setItemType}>
                <SelectTrigger id="item-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {ITEM_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="item-gold">Valor (PO)</Label>
              <Input
                id="item-gold"
                type="number"
                step="0.01"
                value={itemGold}
                onChange={(e) => setItemGold(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="item-ev">EV (opcional)</Label>
              <Input
                id="item-ev"
                type="number"
                step="0.1"
                value={itemEv}
                onChange={(e) => setItemEv(e.target.value)}
                placeholder="Vazio se não aplicável"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="item-effect">Efeito</Label>
              <Input
                id="item-effect"
                value={itemEffect}
                onChange={(e) => setItemEffect(e.target.value)}
                placeholder="ex: dano 1d8, +4 CA"
              />
            </div>
          </div>

          <div className="space-y-1.5 max-w-sm">
            <Label htmlFor="item-quality">
              Qualidade / Material (opcional)
            </Label>
            <Select
              value={toQualitySelectValue(itemClassification)}
              onValueChange={(value) =>
                setItemClassification(fromQualitySelectValue(value))
              }
            >
              <SelectTrigger id="item-quality">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="comum">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full border border-border bg-muted" />
                    Comum (padrão)
                  </span>
                </SelectItem>
                {ITEM_QUALITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${option.swatchClass}`}
                      />
                      {option.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {getItemQualityMeta(itemClassification) && (
              <p className="text-[11px] text-muted-foreground">
                {getItemQualityMeta(itemClassification)?.ruleHint}
              </p>
            )}
          </div>
        </div>
      )}

      {category === "feitiços" && (
        <div className="rounded-lg border p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-sm">
              Classes Conjuradoras e Níveis
            </h3>
            {spellClasses.length < SPELL_TYPES.length && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs cursor-pointer"
                onClick={() => {
                  const usedTypes = new Set(spellClasses.map((c) => c.type));
                  const nextType =
                    SPELL_TYPES.find((t) => !usedTypes.has(t)) ?? "mago";
                  setSpellClasses((prev) => [
                    ...prev,
                    { type: nextType, level: prev[0]?.level ?? 0 },
                  ]);
                }}
              >
                + Adicionar classe
              </Button>
            )}
          </div>
          <div className="space-y-3">
            {spellClasses.map((cls, idx) => (
              <div
                key={`${cls.type}-${idx}`}
                className="grid gap-3 md:grid-cols-[1fr_140px_auto] items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`spell-type-${idx}`}>
                    Classe Conjuradora
                  </Label>
                  <Select
                    value={cls.type}
                    onValueChange={(val) =>
                      setSpellClasses((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, type: val as SpellType }
                            : item,
                        ),
                      )
                    }
                  >
                    <SelectTrigger id={`spell-type-${idx}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SPELL_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {SPELL_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`spell-level-${idx}`}>Nível (0 a 9)</Label>
                  <Input
                    id={`spell-level-${idx}`}
                    type="number"
                    min={0}
                    max={9}
                    value={cls.level}
                    onChange={(e) => {
                      const nextLevel = Math.max(
                        0,
                        Math.min(9, Number.parseInt(e.target.value, 10) || 0),
                      );
                      setSpellClasses((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, level: nextLevel } : item,
                        ),
                      );
                    }}
                  />
                </div>
                {spellClasses.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive cursor-pointer"
                    onClick={() =>
                      setSpellClasses((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                  >
                    Remover
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {category === "raças" && (
        <div className="rounded-lg border p-4 space-y-4">
          <h3 className="font-semibold text-sm">Campos da Raça</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="race-attributes">Atributos</Label>
              <Input
                id="race-attributes"
                value={raceAttributes}
                onChange={(e) => setRaceAttributes(e.target.value)}
                placeholder="(+1 Destreza, -1 Constituição)"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="race-size">Tamanho</Label>
              <Input
                id="race-size"
                value={raceSize}
                onChange={(e) => setRaceSize(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="race-movement">Movimento</Label>
              <Input
                id="race-movement"
                value={raceMovement}
                onChange={(e) => setRaceMovement(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="race-vision">Visão</Label>
              <Input
                id="race-vision"
                value={raceVision}
                onChange={(e) => setRaceVision(e.target.value)}
                placeholder="ex: visão no escuro"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="race-languages">
                Idiomas (separados por vírgula)
              </Label>
              <Input
                id="race-languages"
                value={raceLanguages}
                onChange={(e) => setRaceLanguages(e.target.value)}
                placeholder="Comum, Élfico, Anão"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="race-typical-classes">Classes Típicas</Label>
              <Input
                id="race-typical-classes"
                value={raceTypicalClasses}
                onChange={(e) => setRaceTypicalClasses(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="race-class-mod">Modificador de Classe</Label>
              <Input
                id="race-class-mod"
                value={raceClassMod}
                onChange={(e) => setRaceClassMod(e.target.value)}
                placeholder="+2 encontrar armadilhas apenas em estruturas"
              />
            </div>
          </div>
        </div>
      )}

      {category === "habilidades" && (
        <div className="rounded-lg border p-4 space-y-4">
          <h3 className="font-semibold text-sm">Campos da Habilidade</h3>
          <div className="space-y-2">
            <Label htmlFor="ability-type">
              Tipo (Raça, Classe-Nível ou Monstro)
            </Label>
            <Input
              id="ability-type"
              value={abilityType}
              onChange={(e) => setAbilityType(e.target.value)}
              placeholder="ex: Anão, Bárbaro-1, Abissal, Mago"
            />
          </div>
        </div>
      )}

      {category === "monstros" && (
        <div className="rounded-lg border p-4 space-y-4">
          <h3 className="font-semibold text-sm">Campos do Monstro</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="monster-level">Nível (DV)</Label>
              <Input
                id="monster-level"
                type="number"
                value={monsterLevel}
                onChange={(e) => setMonsterLevel(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-ac">CA</Label>
              <Input
                id="monster-ac"
                type="number"
                value={monsterAc}
                onChange={(e) => setMonsterAc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-hp">PV</Label>
              <Input
                id="monster-hp"
                type="number"
                value={monsterHp}
                onChange={(e) => setMonsterHp(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-mr">RM (Resistência Mágica)</Label>
              <Input
                id="monster-mr"
                type="number"
                value={monsterMr}
                onChange={(e) => setMonsterMr(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-st">Jogada de Proteção</Label>
              <Select
                value={monsterSavingThrow}
                onValueChange={(val) =>
                  setMonsterSavingThrow(val as SavingThrowType)
                }
              >
                <SelectTrigger id="monster-st">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAVING_THROWS.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-int">Inteligência</Label>
              <Input
                id="monster-int"
                value={monsterInteligencia}
                onChange={(e) => setMonsterInteligencia(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-mov">Movimento</Label>
              <Input
                id="monster-mov"
                value={monsterMovement}
                onChange={(e) => setMonsterMovement(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-disp">Disposição</Label>
              <Input
                id="monster-disp"
                value={monsterDisposition}
                onChange={(e) => setMonsterDisposition(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-sanity">Sanidade</Label>
              <Input
                id="monster-sanity"
                value={monsterSanity}
                onChange={(e) => setMonsterSanity(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-weather">Clima</Label>
              <Input
                id="monster-weather"
                value={monsterWeather}
                onChange={(e) => setMonsterWeather(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-biome">Bioma</Label>
              <Input
                id="monster-biome"
                value={monsterBiome}
                onChange={(e) => setMonsterBiome(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monster-qty">Quantidade</Label>
              <Input
                id="monster-qty"
                value={monsterQuantity}
                onChange={(e) => setMonsterQuantity(e.target.value)}
                placeholder="ex: 2-12 (40-400)"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="monster-xp">XP</Label>
              <Input
                id="monster-xp"
                value={monsterXp}
                onChange={(e) => setMonsterXp(e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="monster-treasure">Tesouro</Label>
              <Input
                id="monster-treasure"
                value={monsterTreasure}
                onChange={(e) => setMonsterTreasure(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t pt-4 space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" />
              Miniatura do TaleSpire (opcional)
            </h4>
            <p className="text-xs text-muted-foreground">
              Vincule uma miniatura do TaleSpire para invocar este monstro
              direto do Compêndio ou herdá-la ao criar uma ficha de monstro.
            </p>
            <TaleSpireMiniField
              value={monsterTaleSpireMini}
              onChange={setMonsterTaleSpireMini}
              snapshot={{
                name: name.trim() || "Monstro",
                hp: {
                  current: Number(monsterHp) || 1,
                  max: Number(monsterHp) || 1,
                },
              }}
              defaultIsUnique={false}
            />
          </div>
        </div>
      )}

      {category === "classes" && (
        <div className="rounded-lg border p-4 space-y-4">
          <h3 className="font-semibold text-sm">Campos da Classe</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="class-hd">Dado de Vida</Label>
              <Input
                id="class-hd"
                value={classHitDice}
                onChange={(e) => setClassHitDice(e.target.value)}
                placeholder="ex: 1d10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="class-disp">Disposição</Label>
              <Input
                id="class-disp"
                value={classDisposition}
                onChange={(e) => setClassDisposition(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="class-prime">Atributo Primário</Label>
              <Input
                id="class-prime"
                value={classPrimaryAttr}
                onChange={(e) => setClassPrimaryAttr(e.target.value)}
                placeholder="ex: Destreza"
              />
            </div>
            <div className="space-y-2 md:col-span-2 lg:col-span-1">
              <Label htmlFor="class-weapons">Armas</Label>
              <Input
                id="class-weapons"
                value={classWeapons}
                onChange={(e) => setClassWeapons(e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="class-armor">Armaduras</Label>
              <Input
                id="class-armor"
                value={classArmor}
                onChange={(e) => setClassArmor(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <Label>Níveis (1–24)</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAddClassLevel}
                disabled={classLevels.length >= 24}
              >
                <Plus className="h-4 w-4 mr-1" />
                Adicionar nível
              </Button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {classLevels.map((lvl, index) => (
                <div
                  key={`${lvl.level}-${index}`}
                  className="grid grid-cols-5 gap-2 items-center"
                >
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    value={lvl.level}
                    onChange={(e) =>
                      handleUpdateClassLevel(index, "level", e.target.value)
                    }
                    placeholder="Nível"
                  />
                  <Input
                    value={lvl.newHP}
                    onChange={(e) =>
                      handleUpdateClassLevel(index, "newHP", e.target.value)
                    }
                    placeholder="PV (d10)"
                  />
                  <Input
                    type="number"
                    value={lvl.attackBonus}
                    onChange={(e) =>
                      handleUpdateClassLevel(
                        index,
                        "attackBonus",
                        e.target.value,
                      )
                    }
                    placeholder="BBA"
                  />
                  <Input
                    type="number"
                    value={lvl.experience}
                    onChange={(e) =>
                      handleUpdateClassLevel(
                        index,
                        "experience",
                        e.target.value,
                      )
                    }
                    placeholder="XP"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => handleRemoveClassLevel(index)}
                    aria-label="Remover nível"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {category === "listas" && (
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-semibold text-sm">Configuração da Lista</h3>
          <div className="space-y-2">
            <Label htmlFor="list-tag">
              Tag agrupadora (deixe vazio para gerar automaticamente do nome)
            </Label>
            <Input
              id="list-tag"
              value={listTag}
              onChange={(e) => setListTag(e.target.value)}
              placeholder={slugify(name) || "ex: kit-explorador"}
            />
            <p className="text-xs text-muted-foreground">
              Todos os registros do compendium que tiverem a tag{" "}
              <code className="rounded bg-muted px-1">
                {normalizeTag(listTag || slugify(name) || "nome-da-lista")}
              </code>{" "}
              serão agrupados automaticamente nesta lista.
            </p>
          </div>
        </div>
      )}

      {/* Seletor de Traits (Habilidades) */}
      {needsTraits && (
        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-sm">
              Habilidades Vinculadas ({selectedTraits.length})
            </h3>
            <Input
              value={traitSearch}
              onChange={(e) => setTraitSearch(e.target.value)}
              placeholder="Filtrar habilidades por nome ou tipo..."
              className="max-w-xs h-8"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
            {filteredAbilities.map((ab) => {
              const checked = selectedTraits.includes(ab.id);
              const checkboxId = `trait-${ab.id}`;
              return (
                <label
                  key={ab.id}
                  htmlFor={checkboxId}
                  className="flex items-start gap-2 rounded border p-2 text-xs cursor-pointer hover:bg-accent/50"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={checked}
                    onCheckedChange={() => handleToggleTrait(ab.id)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{ab.name}</p>
                    {ab.type && (
                      <p className="text-muted-foreground truncate">
                        {ab.type}
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
            {filteredAbilities.length === 0 && (
              <p className="text-xs text-muted-foreground col-span-full">
                Nenhuma habilidade encontrada.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Template rápido + Markdown */}
      <div className="space-y-2">
        <Label htmlFor="compendium-template">Template rápido (Markdown)</Label>
        <Select
          value={templateId || "none"}
          onValueChange={handleApplyTemplate}
        >
          <SelectTrigger id="compendium-template">
            <SelectValue placeholder="Selecione um template" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Sem template</SelectItem>
            {templates.map((template) => (
              <SelectItem key={template.id} value={template.id}>
                {template.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <MarkdownEditor
        value={completeDescription}
        onChange={setCompleteDescription}
      />

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onDelete && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => void onDelete()}
            disabled={loading}
          >
            {deleteLabel}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={loading}
        >
          Voltar
        </Button>
        <Button type="submit" disabled={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
