"use client";

import { Crown, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { IconPickerButton } from "@/components/icon-picker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useConfig } from "@/hooks/use-config";
import { useCompendiumRacesAndClasses } from "@/modules/compendium-v2/data/use-compendium-catalog";
import {
  findCompendiumClass,
  resolveClassSelectState,
  resolveRaceSelectState,
} from "@/modules/fichas/race-class-utils";
import {
  saveCharacter,
  useCharacterStore,
} from "@/modules/fichas/stores/character";
import { TaleSpireMiniControl } from "@/modules/fichas/ui/shared/talespire-mini-control";
import { TaleSpireMiniThumbnail } from "@/modules/fichas/ui/shared/talespire-mini-thumbnail";
import {
  getActiveMiniBoardAssetId,
  invokeTaleSpireMini,
} from "@/modules/talespire";

const OFFICIAL_DISPOSITIONS = [
  "Leal/Bom",
  "Neutro/Bom",
  "Caótico/Bom",
  "Leal/Neutro",
  "Neutro",
  "Caótico/Neutro",
  "Leal/Mau",
  "Neutro/Mau",
  "Caótico/Mau",
] as const;

const NONE_DISPOSITION_VALUE = "__none__";

function Header() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const { races: compendiumRaces, classes: charClasses } =
    useCompendiumRacesAndClasses();
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );
  const [mounted, setMounted] = useState(false);
  const [isInvokingMini, setIsInvokingMini] = useState(false);

  const { options: raceOptions, selectedValue: selectedRaceValue } = useMemo(
    () => resolveRaceSelectState(character.info.race, compendiumRaces),
    [character.info.race, compendiumRaces],
  );
  const { options: classOptions, selectedValue: selectedClassValue } = useMemo(
    () => resolveClassSelectState(character.info.charClass, charClasses),
    [character.info.charClass, charClasses],
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleQuickInvokeMini = async () => {
    const mini = character.taleSpireMini;
    if (!mini) return;
    setIsInvokingMini(true);
    try {
      const result = await invokeTaleSpireMini(mini, {
        name: character.name,
        hp: character.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.syncedWithSheet && result.blueprintUrl !== mini.blueprintUrl) {
        updateCharacter({
          taleSpireMini: {
            ...mini,
            blueprintUrl: result.blueprintUrl,
          },
        });
        saveCharacter();
      }
      if (result.syncError) {
        toast.warning(
          "Miniatura enviada, mas não foi possível atualizar Nome/PV",
          {
            description: result.syncError,
          },
        );
      } else {
        toast.success("Miniatura enviada ao TaleSpire!", {
          description: result.syncedWithSheet
            ? `${character.name || "Personagem"} · PV ${character.hp.current}/${character.hp.max}`
            : undefined,
        });
      }
    } finally {
      setIsInvokingMini(false);
    }
  };

  useEffect(() => {
    const { charClass, level, nextLevel } = character.info;

    if (!charClass || !level) {
      return;
    }

    const characterClass = findCompendiumClass(charClass, charClasses);

    if (!characterClass) {
      return;
    }

    const nextLevelData = characterClass.levels.find(
      (data) => data.level === level + 1,
    );

    if (nextLevelData && nextLevelData.experience !== nextLevel) {
      updateCharacter({
        info: {
          ...character.info,
          nextLevel: nextLevelData.experience,
        },
      });
    }
  }, [character.info, updateCharacter, charClasses]);

  function updateInfoField(
    id:
      | "name"
      | "title"
      | "portrait"
      | "race"
      | "charClass"
      | "disposition"
      | "level"
      | "xp"
      | "nextLevel",
    value: string | number,
  ) {
    if (id === "name") {
      updateCharacter({ name: String(value) });
      saveCharacter();
      return;
    }

    if (id === "portrait") {
      updateCharacter({ portrait: String(value) });
      saveCharacter();
      return;
    }

    updateCharacter({
      info: {
        ...character.info,
        [id]: value,
      },
    });
    saveCharacter();
  }

  const currentDisposition = character.info.disposition?.trim() || "";
  const dispositionOptions = useMemo(() => {
    const base = [...OFFICIAL_DISPOSITIONS] as string[];
    if (currentDisposition && !base.includes(currentDisposition)) {
      base.unshift(currentDisposition);
    }
    return base;
  }, [currentDisposition]);

  const characterTitle = character.name || "Ficha sem nome";
  const characterHonorific = character.info.title?.trim() || "";
  const characterSubtitle =
    [
      selectedClassValue || character.info.charClass,
      selectedRaceValue || character.info.race,
      `NV ${character.info.level}`,
      currentDisposition,
    ]
      .filter(Boolean)
      .join(" · ") || "Dados básicos não configurados";
  const characterXPProgress =
    (character.info.xp / character.info.nextLevel) * 100;

  return (
    <div className="border bg-card p-2 mt-2 rounded-lg flex justify-between items-center gap-4">
      <SidebarTrigger size="lg" />
      <Dialog>
        <DialogTrigger asChild>
          <button
            className="flex min-w-0 items-center gap-4 flex-1"
            type="button"
          >
            <TaleSpireMiniThumbnail
              portrait={character.portrait}
              boardAssetId={getActiveMiniBoardAssetId(character.taleSpireMini)}
              size={44}
              className="h-10 w-10 shrink-0 rounded-full border"
              fallback={
                <Avatar size="lg">
                  <AvatarImage src={character.portrait} />
                  <AvatarFallback>
                    {characterTitle.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              }
            />
            <div className="flex-1 flex flex-col gap-2 min-w-0 items-start">
              <div className="flex-1 min-w-0 text-left w-full">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="truncate font-semibold">{characterTitle}</h1>
                  {characterHonorific && (
                    <Badge
                      variant="secondary"
                      className="gap-1 px-1.5 py-0 h-5 text-[11px] font-medium shrink-0 max-w-[45%] truncate"
                      title={characterHonorific}
                    >
                      <Crown className="h-3 w-3 text-amber-500 shrink-0" />
                      <span className="truncate">{characterHonorific}</span>
                    </Badge>
                  )}
                </div>
                <div className="flex-1 flex gap-2 w-full items-center">
                  <span className="text-xs text-muted-foreground w-2/3">
                    {characterSubtitle}
                  </span>
                  <Progress className="w-1/3" value={characterXPProgress} />
                </div>
              </div>
            </div>
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Informações do personagem</DialogTitle>
            <DialogDescription>
              Ajuste os dados básicos da ficha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="character-name">Nome do personagem</Label>
                <Input
                  id="character-name"
                  value={character.name}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    updateInfoField("name", event.target.value)
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="character-title">Título</Label>
                <Input
                  id="character-title"
                  value={character.info.title ?? ""}
                  placeholder="Ex.: Cavaleiro da Ordem, Campeão..."
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    updateInfoField("title", event.target.value)
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="character-portrait">
                URL da imagem do avatar
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="character-portrait"
                  type="text"
                  value={character.portrait}
                  placeholder="https://... ou /new-icons/..."
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    updateInfoField("portrait", event.target.value)
                  }
                />
                <IconPickerButton
                  value={character.portrait}
                  onSelect={(iconPath) => updateInfoField("portrait", iconPath)}
                  modalTitle="Escolher avatar"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="character-race">Raça</Label>
                <Select
                  value={selectedRaceValue}
                  onValueChange={(value) => updateInfoField("race", value)}
                >
                  <SelectTrigger id="character-race" className="w-full">
                    <SelectValue placeholder="Selecione uma raça" />
                  </SelectTrigger>
                  <SelectContent>
                    {raceOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="character-class">Classe</Label>
                <Select
                  value={selectedClassValue}
                  onValueChange={(value) => updateInfoField("charClass", value)}
                >
                  <SelectTrigger id="character-class" className="w-full">
                    <SelectValue placeholder="Selecione uma classe" />
                  </SelectTrigger>
                  <SelectContent>
                    {classOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="character-disposition">Disposição</Label>
              <Select
                value={currentDisposition || NONE_DISPOSITION_VALUE}
                onValueChange={(value) =>
                  updateInfoField(
                    "disposition",
                    value === NONE_DISPOSITION_VALUE ? "" : value,
                  )
                }
              >
                <SelectTrigger id="character-disposition" className="w-full">
                  <SelectValue placeholder="Selecione uma disposição" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_DISPOSITION_VALUE}>
                    Não definida
                  </SelectItem>
                  {dispositionOptions.map((disp) => (
                    <SelectItem key={disp} value={disp}>
                      {disp}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="character-level">Nível</Label>
                <Input
                  id="character-level"
                  type="number"
                  min={1}
                  max={24}
                  value={character.info.level}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    updateInfoField(
                      "level",
                      Math.max(1, Number(event.target.value) || 1),
                    )
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="character-current-xp">XP atual</Label>
                <Input
                  id="character-current-xp"
                  type="number"
                  min={0}
                  value={character.info.xp}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    updateInfoField(
                      "xp",
                      Math.max(0, Number(event.target.value) || 0),
                    )
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="character-max-xp">XP máximo</Label>
                <Input
                  id="character-max-xp"
                  type="number"
                  min={0}
                  value={character.info.nextLevel}
                  onFocus={(event) => event.target.select()}
                  disabled
                />
              </div>
            </div>

            <TaleSpireMiniControl variant="inline" />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button">Salvar</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {mounted &&
        enableTaleSpireSymbiote &&
        character.taleSpireMini?.blueprintUrl && (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            disabled={isInvokingMini}
            onClick={() => void handleQuickInvokeMini()}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title="Invocar miniatura no TaleSpire"
            aria-label="Invocar miniatura no TaleSpire"
          >
            <UserPlus className="h-4 w-4" />
          </Button>
        )}
    </div>
  );
}

export default Header;
