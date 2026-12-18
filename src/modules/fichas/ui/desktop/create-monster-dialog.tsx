"use client";

import { Plus, Search, Skull, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useCompendiumMonsters } from "@/modules/compendium-v2/data/use-compendium-catalog";
import {
  type AbilityEntity,
  type MonsterEntity,
  resolveThumbnailSrc,
} from "@/modules/compendium-v2/domain/types";
import { getActiveMiniBoardAssetId } from "@/modules/talespire";
import { createMonsterSheetFromCompendium } from "../../monster-factory";
import { TaleSpireMiniThumbnail } from "../shared/talespire-mini-thumbnail";

export function CreateMonsterDialog() {
  const router = useRouter();
  const { monsters, abilitiesById, loading } = useCompendiumMonsters();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMonsterId, setSelectedMonsterId] = useState<string | null>(
    null,
  );
  const [customName, setCustomName] = useState("");

  const selectedMonster = useMemo<MonsterEntity | null>(() => {
    if (!selectedMonsterId) return null;
    return monsters.find((m) => m.id === selectedMonsterId) ?? null;
  }, [monsters, selectedMonsterId]);

  const filteredMonsters = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return monsters.slice(0, 40);

    return monsters
      .filter(
        (m) =>
          m.name.toLowerCase().includes(term) ||
          m.biome.toLowerCase().includes(term) ||
          m.shortDescription.toLowerCase().includes(term) ||
          m.tags.some((t) => t.toLowerCase().includes(term)),
      )
      .slice(0, 40);
  }, [monsters, search]);

  const resetState = () => {
    setSearch("");
    setSelectedMonsterId(null);
    setCustomName("");
  };

  const handleSelectMonster = (monster: MonsterEntity) => {
    if (selectedMonsterId === monster.id) {
      setSelectedMonsterId(null);
      setCustomName("");
      return;
    }
    setSelectedMonsterId(monster.id);
    setCustomName(monster.name);
  };

  const createAndNavigate = (monster?: MonsterEntity) => {
    const resolvedTraits: AbilityEntity[] = (monster?.traits ?? [])
      .map((traitId) => abilitiesById.get(traitId))
      .filter((t): t is AbilityEntity => Boolean(t));

    const newSheetId = createMonsterSheetFromCompendium({
      monster,
      resolvedTraits,
      customName: customName.trim() || undefined,
    });

    toast.success(
      monster
        ? `Ficha de monstro criada a partir de "${monster.name}"!`
        : "Nova ficha de monstro criada!",
    );
    resetState();
    setOpen(false);
    router.push(`/fichas/${newSheetId}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAndNavigate(selectedMonster ?? undefined);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) resetState();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" className="gap-1.5 cursor-pointer">
          <Skull className="h-4 w-4" />
          Novo monstro
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 min-h-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Skull className="h-5 w-5 text-primary" />
              Novo Monstro
            </DialogTitle>
            <DialogDescription>
              Escolha um monstro do Compêndio para puxar todos os parâmetros
              (editáveis na ficha) ou crie um monstro em branco.
            </DialogDescription>
          </DialogHeader>

          {/* Nome da ficha */}
          <div className="space-y-1.5">
            <Label htmlFor="new-monster-name">
              Nome na ficha{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (opcional — ex.: Goblin #1)
              </span>
            </Label>
            <Input
              id="new-monster-name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={
                selectedMonster?.name ||
                "Ex.: Goblin Arqueiro, Dragão Vermelho..."
              }
            />
          </div>

          {/* Busca no Compêndio */}
          <div className="space-y-2 min-h-0 flex flex-col">
            <Label htmlFor="monster-compendium-search">
              Usar monstro do Compêndio como base
            </Label>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
              <Input
                id="monster-compendium-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar monstro por nome, bioma ou tag..."
                className="pl-9 pr-8"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="rounded-lg border divide-y max-h-60 overflow-y-auto bg-background">
              {loading ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  Carregando monstros do Compêndio...
                </p>
              ) : filteredMonsters.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  Nenhum monstro encontrado no Compêndio. Você pode criar um
                  monstro em branco abaixo.
                </p>
              ) : (
                filteredMonsters.map((monster) => {
                  const isSelected = selectedMonsterId === monster.id;
                  const thumbSrc = resolveThumbnailSrc(monster.thumbnail);
                  const miniAssetId = getActiveMiniBoardAssetId(
                    monster.taleSpireMini,
                  );

                  return (
                    <button
                      key={monster.id}
                      type="button"
                      onClick={() => handleSelectMonster(monster)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 text-left transition cursor-pointer hover:bg-accent/60",
                        isSelected &&
                          "bg-primary/10 ring-1 ring-inset ring-primary/40",
                      )}
                    >
                      <TaleSpireMiniThumbnail
                        portrait={thumbSrc}
                        boardAssetId={miniAssetId}
                        size={36}
                        className="h-9 w-9 shrink-0 rounded border"
                        fallback={
                          thumbSrc ? (
                            // biome-ignore lint/performance/noImgElement: thumbnail rápida da lista
                            <img
                              src={thumbSrc}
                              alt={monster.name}
                              className="h-9 w-9 shrink-0 rounded border object-cover bg-muted/40"
                            />
                          ) : (
                            <div className="h-9 w-9 shrink-0 rounded border bg-muted/50 flex items-center justify-center text-muted-foreground">
                              <Skull className="h-4 w-4" />
                            </div>
                          )
                        }
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium">
                            {monster.name}
                          </span>
                          {monster.taleSpireMini?.blueprintUrl && (
                            <Badge
                              variant="outline"
                              className="h-4 gap-0.5 px-1 text-[9px] border-primary/40 text-primary shrink-0"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              Mini
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>DV {monster.level}</span>
                          <span>•</span>
                          <span>CA {monster.ac}</span>
                          <span>•</span>
                          <span>PV {monster.hp}</span>
                          {monster.biome && (
                            <>
                              <span>•</span>
                              <span className="truncate">{monster.biome}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => createAndNavigate(undefined)}
              className="gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Monstro em branco
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!selectedMonster && !customName.trim()}
                className="cursor-pointer"
              >
                {selectedMonster
                  ? `Usar ${selectedMonster.name}`
                  : "Criar Monstro"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
