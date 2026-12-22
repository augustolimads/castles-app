"use client";

import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Package,
  Shield,
  Skull,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { fetchCompendiumApi } from "../data/client-fetch";
import { useCompendiumStore } from "../data/compendium-store";
import { useIsAdmin } from "../data/use-compendium-catalog";
import {
  CLASS_IMPORT_BATCH_SIZE,
  CLASS_IMPORT_TEMPLATE_JSON,
  chunkClassImportItems,
  normalizeClassLookupKey,
  parseClassImportJson,
} from "../domain/class-import";
import {
  chunkItemImportItems,
  ITEM_IMPORT_BATCH_SIZE,
  ITEM_IMPORT_TEMPLATE_JSON,
  normalizeItemLookupKey,
  parseItemImportJson,
} from "../domain/item-import";
import {
  chunkMonsterImportItems,
  MONSTER_IMPORT_BATCH_SIZE,
  MONSTER_IMPORT_TEMPLATE_JSON,
  normalizeMonsterLookupKey,
  parseMonsterImportJson,
} from "../domain/monster-import";
import {
  chunkRaceImportItems,
  normalizeRaceLookupKey,
  parseRaceImportJson,
  RACE_IMPORT_BATCH_SIZE,
  RACE_IMPORT_TEMPLATE_JSON,
} from "../domain/race-import";
import {
  chunkSpellImportItems,
  normalizeSpellLookupKey,
  parseSpellImportJson,
  SPELL_IMPORT_BATCH_SIZE,
  SPELL_IMPORT_TEMPLATE_JSON,
} from "../domain/spell-import";
import { ITEM_TYPE_LABELS, SPELL_TYPE_LABELS, slugify } from "../domain/types";

export type CompendiumImportKind =
  | "monstros"
  | "feitiços"
  | "classes"
  | "raças"
  | "itens";

interface ImportCompendiumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultKind?: CompendiumImportKind;
}

interface MonsterBatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdTraitsCount: number;
  totalProcessed: number;
  error?: string;
}

interface SpellBatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  totalProcessed: number;
  error?: string;
}

interface ClassBatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdAbilitiesCount: number;
  updatedAbilitiesCount: number;
  removedAbilitiesCount?: number;
  totalProcessed: number;
  error?: string;
}

interface RaceBatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  createdAbilitiesCount: number;
  updatedAbilitiesCount: number;
  removedAbilitiesCount?: number;
  totalProcessed: number;
  error?: string;
}

interface ItemBatchApiResponse {
  scope: "global" | "user";
  createdCount: number;
  updatedCount: number;
  totalProcessed: number;
  error?: string;
}

export function ImportCompendiumModal({
  open,
  onOpenChange,
  defaultKind = "monstros",
}: ImportCompendiumModalProps) {
  const { isAdmin } = useIsAdmin();
  const entities = useCompendiumStore((state) => state.entities);
  const syncNow = useCompendiumStore((state) => state.syncNow);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<CompendiumImportKind>(defaultKind);
  const [jsonText, setJsonText] = useState("");
  const [selectedScope, setSelectedScope] = useState<"global" | "user">(
    "global",
  );
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<{
    currentBatch: number;
    totalBatches: number;
    processedItems: number;
    totalItems: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
    }
  }, [open, defaultKind]);

  const effectiveScope: "global" | "user" = isAdmin ? selectedScope : "user";

  const parsedMonsters = useMemo(() => {
    if (kind !== "monstros" || !jsonText.trim()) return null;
    return parseMonsterImportJson(jsonText);
  }, [kind, jsonText]);

  const parsedSpells = useMemo(() => {
    if (kind !== "feitiços" || !jsonText.trim()) return null;
    return parseSpellImportJson(jsonText);
  }, [kind, jsonText]);

  const parsedClasses = useMemo(() => {
    if (kind !== "classes" || !jsonText.trim()) return null;
    return parseClassImportJson(jsonText);
  }, [kind, jsonText]);

  const parsedRaces = useMemo(() => {
    if (kind !== "raças" || !jsonText.trim()) return null;
    return parseRaceImportJson(jsonText);
  }, [kind, jsonText]);

  const parsedItems = useMemo(() => {
    if (kind !== "itens" || !jsonText.trim()) return null;
    return parseItemImportJson(jsonText);
  }, [kind, jsonText]);

  const monsterPreviewStats = useMemo(() => {
    if (!parsedMonsters || !parsedMonsters.ok) return null;

    const existingMonstersById = new Set<string>();
    const existingMonstersByName = new Set<string>();
    const existingAbilitiesById = new Set<string>();
    const existingAbilitiesByName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "monstros" && entity.scope === effectiveScope) {
        existingMonstersById.add(entity.id);
        const key = normalizeMonsterLookupKey(entity.name);
        if (key) existingMonstersByName.add(key);
      } else if (entity.category === "habilidades") {
        existingAbilitiesById.add(entity.id);
        const key = normalizeMonsterLookupKey(entity.name);
        if (key) existingAbilitiesByName.add(key);
      }
    }

    let newCount = 0;
    let updateCount = 0;
    const newTraitKeys = new Set<string>();
    const seenNewMonsterNames = new Set<string>();

    for (const item of parsedMonsters.monsters) {
      const nameKey = normalizeMonsterLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingMonstersById.has(item.id) : false) ||
        (nameKey ? existingMonstersByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewMonsterNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewMonsterNames.add(nameKey);
      }

      for (const trait of item.traits) {
        if (existingAbilitiesById.has(trait)) continue;
        const traitKey = normalizeMonsterLookupKey(trait);
        if (traitKey && !existingAbilitiesByName.has(traitKey)) {
          newTraitKeys.add(traitKey);
        }
      }
    }

    const batches = chunkMonsterImportItems(
      parsedMonsters.monsters,
      MONSTER_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedMonsters.monsters.length +
      newTraitKeys.size +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedMonsters.monsters.length,
      newCount,
      updateCount,
      newTraitsCount: newTraitKeys.size,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedMonsters, entities, effectiveScope]);

  const spellPreviewStats = useMemo(() => {
    if (!parsedSpells || !parsedSpells.ok) return null;

    const existingSpellsById = new Set<string>();
    const existingSpellsByName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "feitiços" && entity.scope === effectiveScope) {
        existingSpellsById.add(entity.id);
        const key = normalizeSpellLookupKey(entity.name);
        if (key) existingSpellsByName.add(key);
      }
    }

    let newCount = 0;
    let updateCount = 0;
    let multiClassCount = 0;
    const seenNewNames = new Set<string>();

    for (const item of parsedSpells.spells) {
      if (item.classes.length > 1) multiClassCount += 1;
      const nameKey = normalizeSpellLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingSpellsById.has(item.id) : false) ||
        (nameKey ? existingSpellsByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewNames.add(nameKey);
      }
    }

    const batches = chunkSpellImportItems(
      parsedSpells.spells,
      SPELL_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedSpells.spells.length +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedSpells.spells.length,
      newCount,
      updateCount,
      multiClassCount,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedSpells, entities, effectiveScope]);

  const classPreviewStats = useMemo(() => {
    if (!parsedClasses || !parsedClasses.ok) return null;

    const existingClassesById = new Set<string>();
    const existingClassesByName = new Set<string>();
    const existingAbilitiesByClassAndName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "classes" && entity.scope === effectiveScope) {
        existingClassesById.add(entity.id);
        const key = normalizeClassLookupKey(entity.name);
        if (key) existingClassesByName.add(key);
      } else if (
        entity.category === "habilidades" &&
        entity.scope === effectiveScope
      ) {
        const abKey = normalizeClassLookupKey(entity.name);
        const typeBase = slugify(entity.type.replace(/-\d+$/, "").trim());
        if (abKey && typeBase) {
          existingAbilitiesByClassAndName.add(`${typeBase}::${abKey}`);
        }
      }
    }

    let newCount = 0;
    let updateCount = 0;
    let totalAbilities = 0;
    let totalLevels = 0;
    let updatedAbilitiesCount = 0;
    let newAbilitiesCount = 0;
    const seenNewClassNames = new Set<string>();

    for (const item of parsedClasses.classes) {
      const nameKey = normalizeClassLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingClassesById.has(item.id) : false) ||
        (nameKey ? existingClassesByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewClassNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewClassNames.add(nameKey);
      }

      totalLevels += item.levels.length;
      const clsSlug = slugify(item.name.trim());
      for (const ab of item.abilities) {
        totalAbilities += 1;
        const abKey = normalizeClassLookupKey(ab.name);
        if (
          clsSlug &&
          abKey &&
          existingAbilitiesByClassAndName.has(`${clsSlug}::${abKey}`)
        ) {
          updatedAbilitiesCount += 1;
        } else {
          newAbilitiesCount += 1;
        }
      }
    }

    const batches = chunkClassImportItems(
      parsedClasses.classes,
      CLASS_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedClasses.classes.length +
      totalAbilities +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedClasses.classes.length,
      newCount,
      updateCount,
      totalAbilities,
      newAbilitiesCount,
      updatedAbilitiesCount,
      totalLevels,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedClasses, entities, effectiveScope]);

  const racePreviewStats = useMemo(() => {
    if (!parsedRaces || !parsedRaces.ok) return null;

    const existingRacesById = new Set<string>();
    const existingRacesByName = new Set<string>();
    const existingAbilitiesByRaceAndName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "raças" && entity.scope === effectiveScope) {
        existingRacesById.add(entity.id);
        const key = normalizeRaceLookupKey(entity.name);
        if (key) {
          existingRacesByName.add(key);
          if (key === "meio-elfo-escolha-linhagem") {
            existingRacesByName.add("meio-elfo");
          }
        }
      } else if (
        entity.category === "habilidades" &&
        entity.scope === effectiveScope
      ) {
        const abKey = normalizeRaceLookupKey(entity.name);
        const typeSlug = slugify(entity.type.trim());
        if (abKey && typeSlug) {
          existingAbilitiesByRaceAndName.add(`${typeSlug}::${abKey}`);
          if (typeSlug === "meio-elfo-escolha-linhagem") {
            existingAbilitiesByRaceAndName.add(`meio-elfo::${abKey}`);
          }
        }
      }
    }

    let newCount = 0;
    let updateCount = 0;
    let totalAbilities = 0;
    let updatedAbilitiesCount = 0;
    let newAbilitiesCount = 0;
    const seenNewRaceNames = new Set<string>();

    for (const item of parsedRaces.races) {
      const nameKey = normalizeRaceLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingRacesById.has(item.id) : false) ||
        (nameKey ? existingRacesByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewRaceNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewRaceNames.add(nameKey);
      }

      const raceSlug = slugify(item.name.trim());
      for (const ab of item.abilities) {
        totalAbilities += 1;
        const abKey = normalizeRaceLookupKey(ab.name);
        if (
          raceSlug &&
          abKey &&
          existingAbilitiesByRaceAndName.has(`${raceSlug}::${abKey}`)
        ) {
          updatedAbilitiesCount += 1;
        } else {
          newAbilitiesCount += 1;
        }
      }
    }

    const batches = chunkRaceImportItems(
      parsedRaces.races,
      RACE_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedRaces.races.length +
      totalAbilities +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedRaces.races.length,
      newCount,
      updateCount,
      totalAbilities,
      newAbilitiesCount,
      updatedAbilitiesCount,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedRaces, entities, effectiveScope]);

  const itemPreviewStats = useMemo(() => {
    if (!parsedItems || !parsedItems.ok) return null;

    const existingItemsById = new Set<string>();
    const existingItemsByName = new Set<string>();

    for (const entity of entities) {
      if (entity.category === "itens" && entity.scope === effectiveScope) {
        existingItemsById.add(entity.id);
        const key = normalizeItemLookupKey(entity.name);
        if (key) existingItemsByName.add(key);
      }
    }

    let newCount = 0;
    let updateCount = 0;
    let treasureCount = 0;
    const seenNewNames = new Set<string>();

    for (const item of parsedItems.items) {
      if (item.type === "tesouro") treasureCount += 1;
      const nameKey = normalizeItemLookupKey(item.name);
      const existsInCatalog =
        (item.id ? existingItemsById.has(item.id) : false) ||
        (nameKey ? existingItemsByName.has(nameKey) : false);

      if (existsInCatalog) {
        updateCount += 1;
      } else if (!nameKey || !seenNewNames.has(nameKey)) {
        newCount += 1;
        if (nameKey) seenNewNames.add(nameKey);
      }
    }

    const batches = chunkItemImportItems(
      parsedItems.items,
      ITEM_IMPORT_BATCH_SIZE,
    );
    const estimatedWrites =
      parsedItems.items.length +
      (effectiveScope === "global" ? batches.length * 3 : 0);

    return {
      total: parsedItems.items.length,
      newCount,
      updateCount,
      treasureCount,
      batchCount: batches.length,
      estimatedWrites,
    };
  }, [parsedItems, entities, effectiveScope]);

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target?.result ?? "");
      setJsonText(content);
      toast.success(`Arquivo "${file.name}" carregado.`);
    };
    reader.onerror = () => {
      toast.error("Não foi possível ler o arquivo selecionado.");
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const activeTemplateJson =
    kind === "monstros"
      ? MONSTER_IMPORT_TEMPLATE_JSON
      : kind === "feitiços"
        ? SPELL_IMPORT_TEMPLATE_JSON
        : kind === "classes"
          ? CLASS_IMPORT_TEMPLATE_JSON
          : kind === "raças"
            ? RACE_IMPORT_TEMPLATE_JSON
            : ITEM_IMPORT_TEMPLATE_JSON;

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(activeTemplateJson);
      toast.success(
        kind === "monstros"
          ? "Modelo JSON de monstros copiado!"
          : kind === "feitiços"
            ? "Modelo JSON de feitiços copiado!"
            : kind === "classes"
              ? "Modelo JSON de classes copiado!"
              : kind === "raças"
                ? "Modelo JSON de raças copiado!"
                : "Modelo JSON de itens copiado!",
      );
    } catch {
      toast.error("Não foi possível copiar o modelo JSON.");
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([activeTemplateJson], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      kind === "monstros"
        ? "modelo-monstros-compendium.json"
        : kind === "feitiços"
          ? "modelo-feiticos-compendium.json"
          : kind === "classes"
            ? "modelo-classes-compendium.json"
            : kind === "raças"
              ? "modelo-racas-compendium.json"
              : "modelo-itens-compendium.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportMonsters = async () => {
    if (!parsedMonsters || !parsedMonsters.ok) return;

    const batches = chunkMonsterImportItems(
      parsedMonsters.monsters,
      MONSTER_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedItems: 0,
      totalItems: parsedMonsters.monsters.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalTraitsCreated = 0;
    let processedItems = 0;

    try {
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedMonsters.monsters.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-monsters",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              monsters: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as MonsterBatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        totalTraitsCreated += data.createdTraitsCount;
        processedItems += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedMonsters.monsters.length,
        });
      }

      await syncNow({ forcePull: true });

      toast.success("Importação de monstros concluída!", {
        description: `${totalCreated} criados, ${totalUpdated} atualizados e ${totalTraitsCreated} novas habilidades criadas.`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportCompendiumModal] Erro na importação:", error);
      if (processedItems > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação dos monstros.",
        {
          description:
            processedItems > 0
              ? `${processedItems} de ${parsedMonsters.monsters.length} monstros já haviam sido salvos antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const handleImportSpells = async () => {
    if (!parsedSpells || !parsedSpells.ok) return;

    const batches = chunkSpellImportItems(
      parsedSpells.spells,
      SPELL_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedItems: 0,
      totalItems: parsedSpells.spells.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let processedItems = 0;

    try {
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedSpells.spells.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-spells",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              spells: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as SpellBatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        processedItems += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedSpells.spells.length,
        });
      }

      await syncNow({ forcePull: true });

      toast.success("Importação de feitiços concluída!", {
        description: `${totalCreated} criados e ${totalUpdated} atualizados.`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportCompendiumModal] Erro na importação:", error);
      if (processedItems > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação dos feitiços.",
        {
          description:
            processedItems > 0
              ? `${processedItems} de ${parsedSpells.spells.length} feitiços já haviam sido salvos antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const handleImportClasses = async () => {
    if (!parsedClasses || !parsedClasses.ok) return;

    const batches = chunkClassImportItems(
      parsedClasses.classes,
      CLASS_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedItems: 0,
      totalItems: parsedClasses.classes.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalCreatedAbilities = 0;
    let totalUpdatedAbilities = 0;
    let totalRemovedAbilities = 0;
    let processedItems = 0;

    try {
      for (let i = 0; i < batches.length; i += 1) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedClasses.classes.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-classes",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              classes: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as ClassBatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        totalCreatedAbilities += data.createdAbilitiesCount;
        totalUpdatedAbilities += data.updatedAbilitiesCount;
        totalRemovedAbilities += data.removedAbilitiesCount ?? 0;
        processedItems += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedClasses.classes.length,
        });
      }

      await syncNow({ forcePull: true });

      const removedPart =
        totalRemovedAbilities > 0
          ? `, ${totalRemovedAbilities} obsoletas removidas`
          : "";
      const abilitiesSummary =
        totalCreatedAbilities > 0 ||
        totalUpdatedAbilities > 0 ||
        totalRemovedAbilities > 0
          ? ` Habilidades: ${totalCreatedAbilities} criadas, ${totalUpdatedAbilities} atualizadas${removedPart}.`
          : "";

      toast.success("Importação de classes concluída!", {
        description: `${totalCreated} criadas e ${totalUpdated} atualizadas.${abilitiesSummary}`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportCompendiumModal] Erro na importação:", error);
      if (processedItems > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação das classes.",
        {
          description:
            processedItems > 0
              ? `${processedItems} de ${parsedClasses.classes.length} classes já haviam sido salvos antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const handleImportRaces = async () => {
    if (!parsedRaces || !parsedRaces.ok) return;

    const batches = chunkRaceImportItems(
      parsedRaces.races,
      RACE_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedItems: 0,
      totalItems: parsedRaces.races.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalCreatedAbilities = 0;
    let totalUpdatedAbilities = 0;
    let totalRemovedAbilities = 0;
    let processedItems = 0;

    try {
      for (let i = 0; i < batches.length; i += 1) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedRaces.races.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-racas",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              races: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as RaceBatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        totalCreatedAbilities += data.createdAbilitiesCount;
        totalUpdatedAbilities += data.updatedAbilitiesCount;
        totalRemovedAbilities += data.removedAbilitiesCount ?? 0;
        processedItems += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedRaces.races.length,
        });
      }

      await syncNow({ forcePull: true });

      const removedPart =
        totalRemovedAbilities > 0
          ? `, ${totalRemovedAbilities} obsoletas removidas`
          : "";
      const abilitiesSummary =
        totalCreatedAbilities > 0 ||
        totalUpdatedAbilities > 0 ||
        totalRemovedAbilities > 0
          ? ` Habilidades: ${totalCreatedAbilities} criadas, ${totalUpdatedAbilities} atualizadas${removedPart}.`
          : "";

      toast.success("Importação de raças concluída!", {
        description: `${totalCreated} criadas e ${totalUpdated} atualizadas.${abilitiesSummary}`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportCompendiumModal] Erro na importação:", error);
      if (processedItems > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação das raças.",
        {
          description:
            processedItems > 0
              ? `${processedItems} de ${parsedRaces.races.length} raças já haviam sido salvas antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const handleImportItems = async () => {
    if (!parsedItems || !parsedItems.ok) return;

    const batches = chunkItemImportItems(
      parsedItems.items,
      ITEM_IMPORT_BATCH_SIZE,
    );

    setIsImporting(true);
    setProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      processedItems: 0,
      totalItems: parsedItems.items.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let processedItems = 0;

    try {
      for (let i = 0; i < batches.length; i += 1) {
        const batch = batches[i];
        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedItems.items.length,
        });

        const response = await fetchCompendiumApi(
          "/api/compendium-v2/import-itens",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: batch,
              targetScope: effectiveScope,
            }),
          },
        );

        const data = (await response.json()) as ItemBatchApiResponse;
        if (!response.ok) {
          throw new Error(
            data.error || `Falha no lote ${i + 1} de ${batches.length}.`,
          );
        }

        totalCreated += data.createdCount;
        totalUpdated += data.updatedCount;
        processedItems += batch.length;

        setProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          processedItems,
          totalItems: parsedItems.items.length,
        });
      }

      await syncNow({ forcePull: true });

      toast.success("Importação de itens concluída!", {
        description: `${totalCreated} criados e ${totalUpdated} atualizados.`,
      });
      setJsonText("");
      onOpenChange(false);
    } catch (error) {
      console.error("[ImportCompendiumModal] Erro na importação:", error);
      if (processedItems > 0) {
        await syncNow({ forcePull: true });
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro durante a importação dos itens.",
        {
          description:
            processedItems > 0
              ? `${processedItems} de ${parsedItems.items.length} itens já haviam sido salvos antes da falha.`
              : undefined,
        },
      );
    } finally {
      setIsImporting(false);
      setProgress(null);
    }
  };

  const isReady =
    kind === "monstros"
      ? Boolean(parsedMonsters?.ok)
      : kind === "feitiços"
        ? Boolean(parsedSpells?.ok)
        : kind === "classes"
          ? Boolean(parsedClasses?.ok)
          : kind === "raças"
            ? Boolean(parsedRaces?.ok)
            : Boolean(parsedItems?.ok);

  const activeErrors =
    kind === "monstros"
      ? parsedMonsters && !parsedMonsters.ok
        ? parsedMonsters.errors
        : null
      : kind === "feitiços"
        ? parsedSpells && !parsedSpells.ok
          ? parsedSpells.errors
          : null
        : kind === "classes"
          ? parsedClasses && !parsedClasses.ok
            ? parsedClasses.errors
            : null
          : kind === "raças"
            ? parsedRaces && !parsedRaces.ok
              ? parsedRaces.errors
              : null
            : parsedItems && !parsedItems.ok
              ? parsedItems.errors
              : null;

  const progressPercent =
    progress && progress.totalItems > 0
      ? Math.round((progress.processedItems / progress.totalItems) * 100)
      : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isImporting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-primary" />
            Importar Compendium (JSON)
          </DialogTitle>
          <DialogDescription>
            {kind === "monstros" ? (
              <>
                Importe monstros em lote. Registros com mesmo{" "}
                <code className="font-mono text-xs">id</code> ou{" "}
                <code className="font-mono text-xs">name</code> são atualizados
                (upsert) e habilidades novas em{" "}
                <code className="font-mono text-xs">traits</code> são criadas
                automaticamente.
              </>
            ) : kind === "feitiços" ? (
              <>
                Importe feitiços em lote com suporte a múltiplas classes/níveis
                em <code className="font-mono text-xs">classes</code>. Registros
                com mesmo <code className="font-mono text-xs">id</code> ou{" "}
                <code className="font-mono text-xs">name</code> são atualizados
                (upsert).
              </>
            ) : kind === "classes" ? (
              <>
                Importe classes em lote com progressão de níveis e habilidades
                embutidas em{" "}
                <code className="font-mono text-xs">abilities</code>. As
                habilidades são criadas/atualizadas automaticamente em{" "}
                <code className="font-mono text-xs">habilidades</code> e
                duplicatas legadas são removidas.
              </>
            ) : kind === "raças" ? (
              <>
                Importe raças em lote com modificadores, idiomas, visão e
                habilidades raciais embutidas em{" "}
                <code className="font-mono text-xs">abilities</code>. As
                habilidades são criadas/atualizadas automaticamente em{" "}
                <code className="font-mono text-xs">habilidades</code> e
                vinculadas à raça.
              </>
            ) : (
              <>
                Importe itens mundanos e tesouros mágicos em lote (incluindo
                preço em ouro, EV, efeito e qualidade). Registros com mesmo{" "}
                <code className="font-mono text-xs">id</code> ou{" "}
                <code className="font-mono text-xs">name</code> são atualizados
                (upsert).
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Seletor de categoria do lote */}
          <Tabs
            value={kind}
            onValueChange={(value) => {
              if (isImporting) return;
              setKind(value as CompendiumImportKind);
            }}
          >
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto">
              <TabsTrigger
                value="monstros"
                disabled={isImporting}
                className="gap-1.5 cursor-pointer"
              >
                <Skull className="h-4 w-4" />
                Monstros
              </TabsTrigger>
              <TabsTrigger
                value="feitiços"
                disabled={isImporting}
                className="gap-1.5 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Feitiços
              </TabsTrigger>
              <TabsTrigger
                value="classes"
                disabled={isImporting}
                className="gap-1.5 cursor-pointer"
              >
                <Shield className="h-4 w-4" />
                Classes
              </TabsTrigger>
              <TabsTrigger
                value="raças"
                disabled={isImporting}
                className="gap-1.5 cursor-pointer"
              >
                <Users className="h-4 w-4" />
                Raças
              </TabsTrigger>
              <TabsTrigger
                value="itens"
                disabled={isImporting}
                className="gap-1.5 cursor-pointer"
              >
                <Package className="h-4 w-4" />
                Itens
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Ações de arquivo e modelo */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Carregar arquivo .json
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isImporting}
                onClick={() => void handleCopyTemplate()}
                className="gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar modelo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isImporting}
                onClick={handleDownloadTemplate}
                className="gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar modelo
              </Button>
            </div>

            {isAdmin ? (
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="import-compendium-scope"
                  className="text-xs text-muted-foreground"
                >
                  Destino:
                </Label>
                <Select
                  value={selectedScope}
                  disabled={isImporting}
                  onValueChange={(value) =>
                    setSelectedScope(value as "global" | "user")
                  }
                >
                  <SelectTrigger
                    id="import-compendium-scope"
                    className="h-8 w-36 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="global">Global (todos)</SelectItem>
                    <SelectItem value="user">Pessoal (conta)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <Badge variant="secondary" className="text-xs">
                Destino: Pessoal
              </Badge>
            )}
          </div>

          {/* Textarea JSON */}
          <div className="space-y-1.5">
            <Label htmlFor="compendium-import-json" className="text-xs">
              {kind === "monstros" ? (
                <>
                  Conteúdo JSON (array <code className="font-mono">[...]</code>{" "}
                  ou{" "}
                  <code className="font-mono">{`{ "monsters": [...] }`}</code>)
                </>
              ) : kind === "feitiços" ? (
                <>
                  Conteúdo JSON (array <code className="font-mono">[...]</code>{" "}
                  ou <code className="font-mono">{`{ "spells": [...] }`}</code>)
                </>
              ) : kind === "classes" ? (
                <>
                  Conteúdo JSON (array <code className="font-mono">[...]</code>{" "}
                  ou <code className="font-mono">{`{ "classes": [...] }`}</code>
                  )
                </>
              ) : kind === "raças" ? (
                <>
                  Conteúdo JSON (array <code className="font-mono">[...]</code>{" "}
                  ou <code className="font-mono">{`{ "races": [...] }`}</code>)
                </>
              ) : (
                <>
                  Conteúdo JSON (array <code className="font-mono">[...]</code>{" "}
                  ou <code className="font-mono">{`{ "items": [...] }`}</code>)
                </>
              )}
            </Label>
            <Textarea
              id="compendium-import-json"
              value={jsonText}
              disabled={isImporting}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={
                kind === "monstros"
                  ? '[{"name": "Ciclope", "level": 9, "ac": 15, "hp": 45, "savingThrow": "físico", ...}]'
                  : kind === "feitiços"
                    ? '[{"name": "Bola de Fogo", "classes": [{"type": "mago", "level": 3}], "shortDescription": "...", ...}]'
                    : kind === "classes"
                      ? '[{"name": "Bárbaro", "hitDice": "d12", "primaryAttribute": "Constituição", "levels": [...], "abilities": [...]}]'
                      : kind === "raças"
                        ? '[{"name": "Anão", "size": "Pequeno", "movement": "6 metros (20ft)", "attributes": "+1 Constituição, -1 Destreza", "abilities": [...]}]'
                        : '[{"name": "Espada Longa", "type": "arma", "effect": "1d8", "gold": 15, "ev": 3, ...}]'
              }
              className="min-h-44 font-mono text-xs"
              spellCheck={false}
            />
          </div>

          {/* Erros de validação */}
          {activeErrors && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 space-y-1.5 text-xs text-destructive">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {activeErrors.length}{" "}
                  {activeErrors.length === 1
                    ? "erro encontrado"
                    : "erros encontrados"}{" "}
                  na validação
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 max-h-36 overflow-y-auto">
                {activeErrors.slice(0, 12).map((err) => (
                  <li key={`${err.index}-${err.message}`}>{err.message}</li>
                ))}
                {activeErrors.length > 12 && (
                  <li>
                    ... e mais {activeErrors.length - 12} erros. Corrija os
                    itens acima para importar.
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Preview de Monstros */}
          {kind === "monstros" && parsedMonsters?.ok && monsterPreviewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {monsterPreviewStats.total}{" "}
                    {monsterPreviewStats.total === 1
                      ? "monstro pronto"
                      : "monstros prontos"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {monsterPreviewStats.batchCount}{" "}
                  {monsterPreviewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {monsterPreviewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {monsterPreviewStats.newCount} novos
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {monsterPreviewStats.updateCount} atualizações (upsert)
                </Badge>
                {monsterPreviewStats.newTraitsCount > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    +{monsterPreviewStats.newTraitsCount} novas habilidades
                  </Badge>
                )}
              </div>

              {parsedMonsters.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedMonsters.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedMonsters.monsters.slice(0, 8).map((m, idx) => (
                  <Badge
                    key={`${m.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Skull className="h-3 w-3 text-muted-foreground" />
                    <span>{m.name}</span>
                    <span className="text-muted-foreground font-mono">
                      DV {m.level} · CA {m.ac} · PV {m.hp}
                    </span>
                  </Badge>
                ))}
                {parsedMonsters.monsters.length > 8 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedMonsters.monsters.length - 8} monstros
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Preview de Feitiços */}
          {kind === "feitiços" && parsedSpells?.ok && spellPreviewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {spellPreviewStats.total}{" "}
                    {spellPreviewStats.total === 1
                      ? "feitiço pronto"
                      : "feitiços prontos"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {spellPreviewStats.batchCount}{" "}
                  {spellPreviewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {spellPreviewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {spellPreviewStats.newCount} novos
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {spellPreviewStats.updateCount} atualizações (upsert)
                </Badge>
                {spellPreviewStats.multiClassCount > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    {spellPreviewStats.multiClassCount} multi-classe
                  </Badge>
                )}
              </div>

              {parsedSpells.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedSpells.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedSpells.spells.slice(0, 8).map((s, idx) => (
                  <Badge
                    key={`${s.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Sparkles className="h-3 w-3 text-muted-foreground" />
                    <span>{s.name}</span>
                    <span className="text-muted-foreground font-mono">
                      {s.classes
                        .map((c) => `${SPELL_TYPE_LABELS[c.type]} ${c.level}º`)
                        .join(", ")}
                    </span>
                  </Badge>
                ))}
                {parsedSpells.spells.length > 8 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedSpells.spells.length - 8} feitiços
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Preview de Classes */}
          {kind === "classes" && parsedClasses?.ok && classPreviewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {classPreviewStats.total}{" "}
                    {classPreviewStats.total === 1
                      ? "classe pronta"
                      : "classes prontas"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {classPreviewStats.batchCount}{" "}
                  {classPreviewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {classPreviewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {classPreviewStats.newCount} novas
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {classPreviewStats.updateCount} atualizações (upsert)
                </Badge>
                {classPreviewStats.totalAbilities > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    {classPreviewStats.totalAbilities} habilidades (
                    {classPreviewStats.newAbilitiesCount} novas /{" "}
                    {classPreviewStats.updatedAbilitiesCount} atualizações)
                  </Badge>
                )}
              </div>

              {parsedClasses.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedClasses.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedClasses.classes.slice(0, 14).map((c, idx) => (
                  <Badge
                    key={`${c.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Shield className="h-3 w-3 text-muted-foreground" />
                    <span>{c.name}</span>
                    <span className="text-muted-foreground font-mono">
                      {c.hitDice} · {c.levels.length} nvs · {c.abilities.length}{" "}
                      hab
                    </span>
                  </Badge>
                ))}
                {parsedClasses.classes.length > 14 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedClasses.classes.length - 14} classes
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Preview de Raças */}
          {kind === "raças" && parsedRaces?.ok && racePreviewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {racePreviewStats.total}{" "}
                    {racePreviewStats.total === 1
                      ? "raça pronta"
                      : "raças prontas"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {racePreviewStats.batchCount}{" "}
                  {racePreviewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {racePreviewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {racePreviewStats.newCount} novas
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {racePreviewStats.updateCount} atualizações (upsert)
                </Badge>
                {racePreviewStats.totalAbilities > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    {racePreviewStats.totalAbilities} habilidades (
                    {racePreviewStats.newAbilitiesCount} novas /{" "}
                    {racePreviewStats.updatedAbilitiesCount} atualizações)
                  </Badge>
                )}
              </div>

              {parsedRaces.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedRaces.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedRaces.races.slice(0, 12).map((r, idx) => (
                  <Badge
                    key={`${r.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Users className="h-3 w-3 text-muted-foreground" />
                    <span>{r.name}</span>
                    <span className="text-muted-foreground font-mono">
                      {r.size} · {r.abilities.length} hab
                    </span>
                  </Badge>
                ))}
                {parsedRaces.races.length > 12 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedRaces.races.length - 12} raças
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Preview de Itens */}
          {kind === "itens" && parsedItems?.ok && itemPreviewStats && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {itemPreviewStats.total}{" "}
                    {itemPreviewStats.total === 1
                      ? "item pronto"
                      : "itens prontos"}{" "}
                    para importar
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {itemPreviewStats.batchCount}{" "}
                  {itemPreviewStats.batchCount === 1 ? "lote" : "lotes"} · ~
                  {itemPreviewStats.estimatedWrites} escritas no Firestore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-[11px]">
                  {itemPreviewStats.newCount} novos
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {itemPreviewStats.updateCount} atualizações (upsert)
                </Badge>
                {itemPreviewStats.treasureCount > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    {itemPreviewStats.treasureCount} tesouros mágicos
                  </Badge>
                )}
              </div>

              {parsedItems.warnings.length > 0 && (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                  {parsedItems.warnings.slice(0, 5).map((warn) => (
                    <p key={warn}>{warn}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                {parsedItems.items.slice(0, 10).map((it, idx) => (
                  <Badge
                    key={`${it.name}-${idx}`}
                    variant="outline"
                    className="gap-1 font-normal text-[11px] bg-background"
                  >
                    <Package className="h-3 w-3 text-muted-foreground" />
                    <span>{it.name}</span>
                    <span className="text-muted-foreground font-mono">
                      {ITEM_TYPE_LABELS[it.type]} · {it.gold} po
                    </span>
                  </Badge>
                ))}
                {parsedItems.items.length > 10 && (
                  <Badge variant="secondary" className="text-[11px]">
                    +{parsedItems.items.length - 10} itens
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Barra de progresso por lote */}
          {isImporting && progress && (
            <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium tabular-nums">
                <span>
                  Enviando lote {progress.currentBatch} de{" "}
                  {progress.totalBatches}...
                </span>
                <span>
                  {progress.processedItems}/{progress.totalItems} (
                  {progressPercent}%)
                </span>
              </div>
              <Progress value={progressPercent} />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isImporting}
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={isImporting || !isReady}
            onClick={() =>
              void (kind === "monstros"
                ? handleImportMonsters()
                : kind === "feitiços"
                  ? handleImportSpells()
                  : kind === "classes"
                    ? handleImportClasses()
                    : kind === "raças"
                      ? handleImportRaces()
                      : handleImportItems())
            }
            className="gap-1.5 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {isImporting
              ? "Importando..."
              : kind === "monstros"
                ? monsterPreviewStats
                  ? `Importar ${monsterPreviewStats.total} ${monsterPreviewStats.total === 1 ? "monstro" : "monstros"}`
                  : "Importar Monstros"
                : kind === "feitiços"
                  ? spellPreviewStats
                    ? `Importar ${spellPreviewStats.total} ${spellPreviewStats.total === 1 ? "feitiço" : "feitiços"}`
                    : "Importar Feitiços"
                  : kind === "classes"
                    ? classPreviewStats
                      ? `Importar ${classPreviewStats.total} ${classPreviewStats.total === 1 ? "classe" : "classes"}`
                      : "Importar Classes"
                    : kind === "raças"
                      ? racePreviewStats
                        ? `Importar ${racePreviewStats.total} ${racePreviewStats.total === 1 ? "raça" : "raças"}`
                        : "Importar Raças"
                      : itemPreviewStats
                        ? `Importar ${itemPreviewStats.total} ${itemPreviewStats.total === 1 ? "item" : "itens"}`
                        : "Importar Itens"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
