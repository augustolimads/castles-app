"use client";

import {
  Footprints,
  Heart,
  Shield,
  Skull,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfig } from "@/hooks/use-config";
import { invokeTaleSpireMini } from "@/modules/talespire";
import {
  loadCharacterData,
  saveCharacterToStorage,
} from "../../stores/character";
import type { CharacterSheet } from "../../types";
import { TaleSpireMiniThumbnail } from "../shared/talespire-mini-thumbnail";

interface SheetCardProps {
  sheet: CharacterSheet;
  onDelete: (id: string) => void;
  onDragStart: (sheetId: string) => void;
  onDragEnd: () => void;
}

export function SheetCard({
  sheet,
  onDelete,
  onDragStart,
  onDragEnd,
}: SheetCardProps) {
  const router = useRouter();
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );
  const [mounted, setMounted] = useState(false);
  const [isInvoking, setIsInvoking] = useState(false);
  const [fallbackStats, setFallbackStats] = useState<{
    ac?: number;
    hpCurrent?: number;
    hpMax?: number;
    hpTemp?: number;
    speed?: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const needsFallback =
      sheet.ac === undefined ||
      sheet.hpCurrent === undefined ||
      sheet.hpMax === undefined ||
      sheet.speed === undefined;

    if (!needsFallback) {
      setFallbackStats(null);
      return;
    }

    const fullData = loadCharacterData(sheet.id);
    if (!fullData?.character) {
      setFallbackStats(null);
      return;
    }

    setFallbackStats({
      ac: fullData.character.ac?.main,
      hpCurrent: fullData.character.hp?.current,
      hpMax: fullData.character.hp?.max,
      hpTemp: fullData.character.hp?.temp,
      speed: fullData.character.stats?.speed,
    });
  }, [sheet.id, sheet.ac, sheet.hpCurrent, sheet.hpMax, sheet.speed]);

  const handleCardClick = () => {
    router.push(`/fichas/${sheet.id}`);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Deseja realmente excluir a ficha de ${sheet.name}?`)) {
      onDelete(sheet.id);
    }
  };

  const handleInvokeMini = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const fullData = loadCharacterData(sheet.id);
    const mini = fullData?.character?.taleSpireMini;
    if (!fullData || !mini?.blueprintUrl) {
      toast.error(
        "Esta ficha não possui uma miniatura do TaleSpire vinculada.",
      );
      return;
    }

    setIsInvoking(true);
    try {
      const result = await invokeTaleSpireMini(mini, {
        name: fullData.character.name,
        hp: fullData.character.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (result.syncedWithSheet && result.blueprintUrl !== mini.blueprintUrl) {
        saveCharacterToStorage(
          {
            ...fullData.character,
            taleSpireMini: {
              ...mini,
              blueprintUrl: result.blueprintUrl,
            },
          },
          fullData.spells,
          fullData.inventory,
        );
      }

      if (result.syncError) {
        toast.warning(
          `Miniatura de ${sheet.name} enviada, mas não foi possível atualizar Nome/PV`,
          { description: result.syncError },
        );
      } else {
        toast.success(`Miniatura de ${sheet.name} enviada ao TaleSpire!`, {
          description: result.syncedWithSheet
            ? `PV ${fullData.character.hp.current}/${fullData.character.hp.max}`
            : undefined,
        });
      }
    } finally {
      setIsInvoking(false);
    }
  };

  const canInvokeMini =
    mounted && enableTaleSpireSymbiote && Boolean(sheet.hasTaleSpireMini);
  const isMonster = sheet.type === "monstro";

  const resolvedAc = sheet.ac ?? fallbackStats?.ac;
  const resolvedHpMax = sheet.hpMax ?? fallbackStats?.hpMax;
  const resolvedHpCurrent =
    sheet.hpCurrent ?? fallbackStats?.hpCurrent ?? resolvedHpMax;
  const resolvedHpTemp = sheet.hpTemp ?? fallbackStats?.hpTemp ?? 0;
  const resolvedSpeed = (sheet.speed ?? fallbackStats?.speed)?.trim();

  return (
    <article
      draggable
      onDragStart={() => onDragStart(sheet.id)}
      onDragEnd={onDragEnd}
      className="rounded-lg border bg-card p-3 cursor-grab active:cursor-grabbing"
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={handleCardClick}
          className="flex items-center gap-3 text-left shrink-0 cursor-pointer"
        >
          <TaleSpireMiniThumbnail
            portrait={sheet.portrait}
            boardAssetId={sheet.taleSpireMiniAssetId}
            size={48}
            className="h-12 w-12 shrink-0 rounded-md border"
            fallback={
              <div
                className="h-12 w-12 shrink-0 rounded-md bg-cover bg-center border"
                style={{
                  backgroundImage: `url(${sheet.portrait || "/placeholder-portrait.jpg"})`,
                  backgroundColor: "#ccc",
                }}
              />
            }
          />
        </button>

        <div className="min-w-0 flex-1 space-y-1.5">
          <button
            onClick={handleCardClick}
            type="button"
            className="flex w-full min-w-0 flex-col text-left cursor-pointer"
          >
            <p className="truncate text-sm font-semibold leading-tight">
              {sheet.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {isMonster
                ? sheet.race || "Ficha de Monstro"
                : `${sheet.race || "Sem raça"} - ${sheet.class || "Sem classe"}`}
            </p>
          </button>

          {/* Resumo de combate: PV, CA e Velocidade */}
          {(resolvedHpMax !== undefined ||
            resolvedAc !== undefined ||
            Boolean(resolvedSpeed)) && (
            <button
              type="button"
              onClick={handleCardClick}
              className="flex w-full flex-wrap items-center gap-1 text-left cursor-pointer"
            >
              {resolvedHpMax !== undefined && (
                <Badge
                  variant="secondary"
                  className="h-5 gap-1 px-1.5 text-[11px] font-medium tabular-nums"
                  title="Pontos de Vida (atual/máximo)"
                >
                  <Heart className="h-3 w-3 shrink-0 text-rose-500" />
                  <span>
                    {resolvedHpCurrent ?? resolvedHpMax}/{resolvedHpMax}
                    {resolvedHpTemp > 0 && (
                      <span className="text-sky-600 dark:text-sky-400">
                        +{resolvedHpTemp}
                      </span>
                    )}
                  </span>
                </Badge>
              )}

              {resolvedAc !== undefined && (
                <Badge
                  variant="secondary"
                  className="h-5 gap-1 px-1.5 text-[11px] font-medium tabular-nums"
                  title="Classe de Armadura"
                >
                  <Shield className="h-3 w-3 shrink-0 text-sky-500" />
                  <span>CA {resolvedAc}</span>
                </Badge>
              )}

              {resolvedSpeed && (
                <Badge
                  variant="secondary"
                  className="h-5 gap-1 px-1.5 text-[11px] font-medium tabular-nums"
                  title="Velocidade de movimento"
                >
                  <Footprints className="h-3 w-3 shrink-0 text-amber-500" />
                  <span>{resolvedSpeed}</span>
                </Badge>
              )}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1">
            {isMonster ? (
              <Badge
                variant="outline"
                className="h-6 gap-1 shrink-0 text-[11px]"
              >
                <Skull className="h-3 w-3" />
                DV {sheet.level}
              </Badge>
            ) : (
              <Badge variant="outline" className="h-6 shrink-0">
                Nv. {sheet.level}
              </Badge>
            )}

            {canInvokeMini && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isInvoking}
                onClick={(e) => void handleInvokeMini(e)}
                className="h-7 gap-1 px-2 text-xs cursor-pointer"
                title="Invocar miniatura no TaleSpire"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Invocar</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive cursor-pointer ml-auto"
              title="Excluir ficha"
            >
              <Trash2 size={15} />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
