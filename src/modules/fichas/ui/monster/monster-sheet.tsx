"use client";

import {
  Dices,
  ExternalLink,
  FileText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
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
import {
  getActiveMiniBoardAssetId,
  invokeTaleSpireMini,
  type TaleSpireMiniData,
} from "@/modules/talespire";
import { TaleSpireMiniField } from "@/modules/talespire/ui/talespire-mini-field";
import { handleInputChange } from "../../appChanges";
import {
  DEFAULT_MONSTER_STATS,
  saveCharacter,
  useCharacterStore,
} from "../../stores/character";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";
import type { MonsterSheetStats } from "../../types";
import Combat from "../desktop/combat";
import { GroupNavigationFooter } from "../mobile/group-navigation-footer";
import Hp from "../mobile/hp";
import Abilities from "../shared/abilities";
import Notes from "../shared/notes";
import { TaleSpireMiniThumbnail } from "../shared/talespire-mini-thumbnail";

interface MonsterSheetProps {
  currentSheetId: string;
}

export function MonsterSheet({ currentSheetId }: MonsterSheetProps) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );

  const [mounted, setMounted] = useState(false);
  const [selectedTab, setSelectedTab] = useState("stats");
  const [isInvokingMini, setIsInvokingMini] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const monster: MonsterSheetStats = {
    ...DEFAULT_MONSTER_STATS,
    ...character.monster,
  };

  const isTaleSpireActive = mounted && enableTaleSpireSymbiote;
  const mini = character.taleSpireMini;
  const miniAssetId = getActiveMiniBoardAssetId(mini);

  const updateMonsterStats = (patch: Partial<MonsterSheetStats>) => {
    handleInputChange();
    const nextMonster: MonsterSheetStats = {
      ...monster,
      ...patch,
    };
    updateCharacter({
      sheetType: "monstro",
      monster: nextMonster,
      ...(patch.level !== undefined
        ? {
            info: { ...character.info, level: patch.level },
            stats: { ...character.stats, bth: patch.level },
          }
        : {}),
      ...(patch.biome !== undefined
        ? { info: { ...character.info, race: patch.biome } }
        : {}),
    });
    saveCharacter();
  };

  const updateField = (
    field: "name" | "portrait" | "ac" | "speed" | "disposition",
    value: string | number,
  ) => {
    handleInputChange();
    if (field === "name") {
      updateCharacter({ name: String(value) });
    } else if (field === "portrait") {
      updateCharacter({ portrait: String(value) });
    } else if (field === "ac") {
      updateCharacter({
        ac: { ...character.ac, main: Number(value) || 0 },
      });
    } else if (field === "speed") {
      updateCharacter({
        stats: { ...character.stats, speed: String(value) },
      });
    } else if (field === "disposition") {
      updateCharacter({
        info: { ...character.info, disposition: String(value) },
      });
    }
    saveCharacter();
  };

  const handleMiniChange = (nextMini: TaleSpireMiniData | undefined) => {
    handleInputChange();
    updateCharacter({ taleSpireMini: nextMini });
    saveCharacter();
  };

  const handleQuickInvokeMini = async () => {
    if (!mini) return;
    setIsInvokingMini(true);
    try {
      const current = useCharacterStore.getState();
      const result = await invokeTaleSpireMini(mini, {
        name: current.name,
        hp: current.hp,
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
          { description: result.syncError },
        );
      } else {
        toast.success("Miniatura enviada ao TaleSpire!", {
          description: result.syncedWithSheet
            ? `${current.name || "Monstro"} · PV ${current.hp.current}/${current.hp.max}`
            : undefined,
        });
      }
    } finally {
      setIsInvokingMini(false);
    }
  };

  const handleRollCheck = (label: string) => {
    const formula = buildD20Formula(monster.level);
    setRollDice(formula, `${character.name || "Monstro"} (${label})`);
  };

  const monsterTitle = character.name.trim() || "Monstro sem nome";
  const monsterSubtitle =
    monster.shortDescription.trim() ||
    [monster.biome, character.info.disposition].filter(Boolean).join(" · ") ||
    "Ficha de Monstro";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 pt-2 pb-24">
      {/* Cabeçalho do Monstro */}
      <div className="border bg-card p-2.5 rounded-lg flex items-center justify-between gap-3">
        <SidebarTrigger size="lg" />

        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
            >
              <TaleSpireMiniThumbnail
                portrait={character.portrait}
                boardAssetId={miniAssetId}
                size={44}
                className="h-11 w-11 shrink-0 rounded-full border"
                fallback={
                  <Avatar size="lg">
                    <AvatarImage src={character.portrait} />
                    <AvatarFallback>
                      {monsterTitle.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                }
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1 className="truncate font-bold text-base sm:text-lg">
                    {monsterTitle}
                  </h1>
                  <Badge
                    variant="secondary"
                    className="gap-1 text-[10px] shrink-0"
                  >
                    <Skull className="h-3 w-3" />
                    Monstro
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {monsterSubtitle}
                </p>
              </div>
            </button>
          </DialogTrigger>

          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Skull className="h-4 w-4 text-primary" />
                Dados do Monstro
              </DialogTitle>
              <DialogDescription>
                Edite o nome, subtítulo, retrato e miniatura TaleSpire.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="monster-sheet-name">Nome do Monstro</Label>
                <Input
                  id="monster-sheet-name"
                  value={character.name}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="Ex.: Goblin Arqueiro #1"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="monster-sheet-short-desc">
                  Subtítulo / Descrição curta
                </Label>
                <Input
                  id="monster-sheet-short-desc"
                  value={monster.shortDescription}
                  onChange={(e) =>
                    updateMonsterStats({ shortDescription: e.target.value })
                  }
                  placeholder="Ex.: Humanoide pequeno, covarde"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="monster-sheet-portrait">
                  URL do Retrato / Ícone
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="monster-sheet-portrait"
                    value={character.portrait}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => updateField("portrait", e.target.value)}
                    placeholder="https://... ou /new-icons/..."
                  />
                  <IconPickerButton
                    value={character.portrait}
                    onSelect={(iconPath) => updateField("portrait", iconPath)}
                    modalTitle="Escolher retrato do monstro"
                  />
                </div>
              </div>

              {isTaleSpireActive && (
                <div className="space-y-2 border-t pt-3">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span>Miniatura TaleSpire</span>
                  </div>
                  <TaleSpireMiniField
                    value={mini}
                    onChange={handleMiniChange}
                    snapshot={{
                      name: character.name,
                      hp: character.hp,
                    }}
                    defaultIsUnique={false}
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" className="cursor-pointer">
                  Fechar
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="flex items-center gap-1.5 shrink-0">
          {monster.sourceMonsterId && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-9 w-9 cursor-pointer"
              title="Ver monstro original no Compêndio"
            >
              <Link href={`/compendium/${monster.sourceMonsterId}`}>
                <ExternalLink className="h-4 w-4" />
              </Link>
            </Button>
          )}

          {isTaleSpireActive && mini?.blueprintUrl && (
            <Button
              type="button"
              size="sm"
              disabled={isInvokingMini}
              onClick={() => void handleQuickInvokeMini()}
              className="gap-1.5 cursor-pointer"
              title="Invocar miniatura no TaleSpire com Nome e PV atuais"
            >
              <UserPlus className="h-4 w-4" />
              <span className="hidden sm:inline">Invocar</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de PV interativa */}
      <Hp />

      {/* Bloco rápido de combate editável (DV, CA, RM, JP, Movimento) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="rounded-lg border bg-card p-2.5 flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => handleRollCheck("Ataque / DV")}
            title={`Rolar 1d20+${monster.level}`}
            className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary cursor-pointer"
          >
            <Dices className="h-3 w-3" />
            Nível (DV)
          </button>
          <Input
            type="number"
            aria-label="Nível (DV)"
            value={monster.level}
            onFocus={(e) => e.target.select()}
            onChange={(e) =>
              updateMonsterStats({ level: Number(e.target.value) || 0 })
            }
            className="h-9 text-center font-bold text-lg tabular-nums"
          />
        </div>

        <div className="rounded-lg border bg-card p-2.5 flex flex-col items-center gap-1">
          <Label
            htmlFor="monster-ac-main"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            CA
          </Label>
          <Input
            id="monster-ac-main"
            type="number"
            value={character.ac.main}
            onFocus={(e) => e.target.select()}
            onChange={(e) => updateField("ac", Number(e.target.value) || 0)}
            className="h-9 text-center font-bold text-lg tabular-nums"
          />
        </div>

        <div className="rounded-lg border bg-card p-2.5 flex flex-col items-center gap-1">
          <Label
            htmlFor="monster-mr-val"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            RM
          </Label>
          <Input
            id="monster-mr-val"
            type="number"
            value={monster.mr}
            onFocus={(e) => e.target.select()}
            onChange={(e) =>
              updateMonsterStats({ mr: Number(e.target.value) || 0 })
            }
            className="h-9 text-center font-bold text-lg tabular-nums"
          />
        </div>

        <div className="rounded-lg border bg-card p-2.5 flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => handleRollCheck(`JP ${monster.savingThrow}`)}
            title={`Rolar Jogada de Proteção (1d20+${monster.level})`}
            className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary cursor-pointer"
          >
            <Dices className="h-3 w-3" />
            JP
          </button>
          <Select
            value={monster.savingThrow}
            onValueChange={(value) =>
              updateMonsterStats({
                savingThrow: value === "mental" ? "mental" : "físico",
              })
            }
          >
            <SelectTrigger className="h-9 w-full text-xs font-semibold capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="físico">Físico</SelectItem>
              <SelectItem value="mental">Mental</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-lg border bg-card p-2.5 flex flex-col items-center gap-1">
          <Label
            htmlFor="monster-speed-val"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Movimento
          </Label>
          <Input
            id="monster-speed-val"
            value={character.stats.speed}
            onChange={(e) => updateField("speed", e.target.value)}
            placeholder="30ft"
            className="h-9 text-center font-semibold text-sm"
          />
        </div>
      </div>

      {/* Abas da Ficha de Monstro */}
      <Tabs
        value={selectedTab}
        onValueChange={setSelectedTab}
        className="space-y-3"
      >
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="stats" className="gap-1.5 text-xs cursor-pointer">
            <Shield className="h-3.5 w-3.5" />
            <span>Stats</span>
          </TabsTrigger>
          <TabsTrigger
            value="combat"
            className="gap-1.5 text-xs cursor-pointer"
          >
            <Swords className="h-3.5 w-3.5" />
            <span>Ataques</span>
          </TabsTrigger>
          <TabsTrigger
            value="abilities"
            className="gap-1.5 text-xs cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Habilidades</span>
          </TabsTrigger>
          <TabsTrigger value="notes" className="gap-1.5 text-xs cursor-pointer">
            <FileText className="h-3.5 w-3.5" />
            <span>Notas</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stats" className="space-y-4 m-0">
          <div className="rounded-xl border bg-card p-4 space-y-4">
            <h2 className="text-sm font-semibold">Parâmetros do Monstro</h2>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ms-int" className="text-xs">
                  Inteligência
                </Label>
                <Input
                  id="ms-int"
                  value={monster.inteligencia}
                  onChange={(e) =>
                    updateMonsterStats({ inteligencia: e.target.value })
                  }
                  placeholder="Ex.: Baixa, Média, Alta"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-disposition" className="text-xs">
                  Disposição
                </Label>
                <Input
                  id="ms-disposition"
                  value={character.info.disposition}
                  onChange={(e) => updateField("disposition", e.target.value)}
                  placeholder="Ex.: Caótico/Mau"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-sanity" className="text-xs">
                  Sanidade
                </Label>
                <Input
                  id="ms-sanity"
                  value={monster.sanity}
                  onChange={(e) =>
                    updateMonsterStats({ sanity: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-weather" className="text-xs">
                  Clima
                </Label>
                <Input
                  id="ms-weather"
                  value={monster.weather}
                  onChange={(e) =>
                    updateMonsterStats({ weather: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-biome" className="text-xs">
                  Bioma
                </Label>
                <Input
                  id="ms-biome"
                  value={monster.biome}
                  onChange={(e) =>
                    updateMonsterStats({ biome: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-qty" className="text-xs">
                  Quantidade
                </Label>
                <Input
                  id="ms-qty"
                  value={monster.quantity}
                  onChange={(e) =>
                    updateMonsterStats({ quantity: e.target.value })
                  }
                  placeholder="Ex.: 2-12"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-xp" className="text-xs">
                  XP
                </Label>
                <Input
                  id="ms-xp"
                  value={monster.xp}
                  onChange={(e) => updateMonsterStats({ xp: e.target.value })}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ms-treasure" className="text-xs">
                  Tesouro
                </Label>
                <Input
                  id="ms-treasure"
                  value={monster.treasure}
                  onChange={(e) =>
                    updateMonsterStats({ treasure: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          {isTaleSpireActive && (
            <div className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Miniatura do TaleSpire</span>
              </div>
              <TaleSpireMiniField
                value={mini}
                onChange={handleMiniChange}
                snapshot={{
                  name: character.name,
                  hp: character.hp,
                }}
                defaultIsUnique={false}
              />
            </div>
          )}
        </TabsContent>

        <TabsContent value="combat" className="m-0">
          <div className="rounded-xl border bg-card p-4">
            <Combat />
          </div>
        </TabsContent>

        <TabsContent value="abilities" className="m-0">
          <div className="rounded-xl border bg-card p-4">
            <Abilities />
          </div>
        </TabsContent>

        <TabsContent value="notes" className="m-0">
          <div className="rounded-xl border bg-card p-4">
            <Notes />
          </div>
        </TabsContent>
      </Tabs>

      <GroupNavigationFooter currentSheetId={currentSheetId} />
    </div>
  );
}
