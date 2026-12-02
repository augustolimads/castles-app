"use client";

import {
  BrickWall,
  Circle,
  Copy,
  DoorOpen,
  Eraser,
  Eye,
  EyeOff,
  Hash,
  LassoSelect,
  Layers,
  PaintBucket,
  Paintbrush,
  RotateCw,
  Ruler,
  ShieldAlert,
  Slash,
  Sparkles,
  Square,
  Trash2,
  Type,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { INK_PALETTE, TERRAIN_PALETTE } from "../domain/themes";
import {
  DUNGEON_TOKEN_MAP,
  DUNGEON_TOKENS,
  TOKEN_CATEGORIES,
  type TokenCategoryId,
} from "../domain/tokens";
import type {
  DividerKind,
  DungeonToolCategory,
  FloorPattern,
  Rotation,
  StructureKind,
  WallToolMode,
} from "../domain/types";

export interface EditorToolState {
  category: DungeonToolCategory;
  wallMode: WallToolMode;
  wallDiagonalOnly: boolean;
  doorKind: DividerKind;
  terrainMode: "brush" | "bucket";
  floorColor: string;
  floorPattern: FloorPattern;
  structureKind: StructureKind;
  tokenCategory: TokenCategoryId | "usados";
  tokenId: string;
  inkColor: string;
  rotation: Rotation;
  textSize: "sm" | "md" | "lg";
  gmToolMode: "fog-add" | "fog-remove" | "gm-only-toggle";
  gmOnlyNew: boolean;
}

interface DungeonToolbarProps {
  state: EditorToolState;
  usedTokenIds: string[];
  hasSelection: boolean;
  hasClipboard: boolean;
  onChange: (patch: Partial<EditorToolState>) => void;
  onAutoNumberRooms: () => void;
  onCopySelection: () => void;
  onPasteSelection: () => void;
  onDeleteSelection: () => void;
}

const MAIN_TABS: Array<{
  id: DungeonToolCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "walls", label: "Paredes", icon: BrickWall },
  { id: "doors", label: "Portas", icon: DoorOpen },
  { id: "terrain", label: "Terreno", icon: PaintBucket },
  { id: "structures", label: "Estruturas", icon: Layers },
  { id: "tokens", label: "Tokens", icon: Sparkles },
  { id: "text", label: "Texto", icon: Type },
  { id: "select", label: "Seleção", icon: LassoSelect },
  { id: "gm", label: "Mestre / Névoa", icon: ShieldAlert },
  { id: "measure", label: "Medir", icon: Ruler },
];

const DOOR_OPTIONS: Array<{ kind: DividerKind; label: string }> = [
  { kind: "door", label: "Porta" },
  { kind: "double-door", label: "Dupla" },
  { kind: "secret-door", label: "Secreta (S)" },
  { kind: "locked-door", label: "Trancada" },
  { kind: "arch", label: "Arco" },
  { kind: "bars", label: "Grades" },
  { kind: "window", label: "Janela" },
  { kind: "curtain", label: "Cortina" },
];

const STRUCTURE_OPTIONS: Array<{ kind: StructureKind; label: string }> = [
  { kind: "stairs-straight", label: "Escada Reta" },
  { kind: "stairs-spiral", label: "Escada Espiral" },
  { kind: "pillar-round", label: "Pilar Redondo" },
  { kind: "pillar-square", label: "Pilar Quadrado" },
  { kind: "altar", label: "Altar" },
  { kind: "statue", label: "Estátua" },
  { kind: "chest", label: "Baú" },
  { kind: "trap", label: "Armadilha" },
  { kind: "fire", label: "Fogueira" },
  { kind: "pit", label: "Poço" },
];

function TokenIconPreview({
  iconId,
  color,
}: {
  iconId: string;
  color: string;
}) {
  const def = DUNGEON_TOKEN_MAP.get(iconId);
  if (!def) return null;
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      {def.paths.map((d) => (
        <path
          key={d}
          d={d}
          fill={def.strokeOnly ? "none" : color}
          stroke={def.strokeOnly ? color : "none"}
          strokeWidth={def.strokeOnly ? 2 : 0}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export function DungeonToolbar({
  state,
  usedTokenIds,
  hasSelection,
  hasClipboard,
  onChange,
  onAutoNumberRooms,
  onCopySelection,
  onPasteSelection,
  onDeleteSelection,
}: DungeonToolbarProps) {
  const rotate90 = () => {
    const next = ((state.rotation + 90) % 360) as Rotation;
    onChange({ rotation: next });
  };

  const visibleTokens =
    state.tokenCategory === "usados"
      ? usedTokenIds
          .map((id) => DUNGEON_TOKEN_MAP.get(id))
          .filter((item): item is NonNullable<typeof item> => Boolean(item))
      : DUNGEON_TOKENS.filter((t) => t.category === state.tokenCategory);

  return (
    <div className="border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      {/* Linha 1: Categorias principais estilo Mipui */}
      <div className="flex items-center gap-1 overflow-x-auto px-2 py-1.5 border-b">
        {MAIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = state.category === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={active ? "default" : "ghost"}
              onClick={() => onChange({ category: tab.id })}
              className="h-8 gap-1.5 px-2.5 text-xs shrink-0 cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </Button>
          );
        })}

        <div className="ml-auto flex items-center gap-1.5 pl-2 shrink-0">
          {(state.category === "structures" ||
            state.category === "tokens" ||
            state.category === "text") && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={rotate90}
              title="Rotacionar 90° (atalho: R)"
              className="h-7 gap-1 px-2 text-xs cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>{state.rotation}°</span>
            </Button>
          )}

          {(state.category === "doors" ||
            state.category === "structures" ||
            state.category === "tokens" ||
            state.category === "text") && (
            <Button
              type="button"
              size="sm"
              variant={state.gmOnlyNew ? "default" : "outline"}
              onClick={() => onChange({ gmOnlyNew: !state.gmOnlyNew })}
              title="Novos elementos visíveis apenas para o Mestre"
              className="h-7 gap-1 px-2 text-xs cursor-pointer"
            >
              {state.gmOnlyNew ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{state.gmOnlyNew ? "Só Mestre" : "Público"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Linha 2: Sub-barra contextual */}
      <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 text-xs min-h-10">
        {state.category === "walls" && (
          <>
            <Button
              type="button"
              size="sm"
              variant={state.wallMode === "auto-brush" ? "secondary" : "ghost"}
              onClick={() => onChange({ wallMode: "auto-brush" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Parede Automática
            </Button>
            <Button
              type="button"
              size="sm"
              variant={state.wallMode === "auto-rect" ? "secondary" : "ghost"}
              onClick={() => onChange({ wallMode: "auto-rect" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Square className="h-3.5 w-3.5" />
              Sala Retangular
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                state.wallMode === "auto-ellipse" ? "secondary" : "ghost"
              }
              onClick={() => onChange({ wallMode: "auto-ellipse" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Circle className="h-3.5 w-3.5" />
              Sala Elíptica
            </Button>
            <div className="h-4 w-px bg-border mx-1" />
            <Button
              type="button"
              size="sm"
              variant={state.wallMode === "manual-wall" ? "secondary" : "ghost"}
              onClick={() => onChange({ wallMode: "manual-wall" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <BrickWall className="h-3.5 w-3.5" />
              Parede Manual
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                state.wallMode === "manual-wall-thin" ? "secondary" : "ghost"
              }
              onClick={() => onChange({ wallMode: "manual-wall-thin" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              Parede Fina
            </Button>
            {(state.wallMode === "manual-wall" ||
              state.wallMode === "manual-wall-thin") && (
              <Button
                type="button"
                size="sm"
                variant={state.wallDiagonalOnly ? "default" : "outline"}
                onClick={() =>
                  onChange({ wallDiagonalOnly: !state.wallDiagonalOnly })
                }
                title="Travar somente em diagonais (\ e /). Desativado: bordas desenham reta e o centro desenha diagonal."
                className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
              >
                <Slash className="h-3.5 w-3.5" />
                {state.wallDiagonalOnly ? "Só Diagonal" : "Diagonal"}
              </Button>
            )}
            <div className="h-4 w-px bg-border mx-1" />
            <Button
              type="button"
              size="sm"
              variant={state.wallMode === "eraser" ? "destructive" : "ghost"}
              onClick={() => onChange({ wallMode: "eraser" })}
              className="h-7 gap-1.5 px-2.5 text-xs cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              Borracha
            </Button>
            <span className="text-muted-foreground ml-auto hidden lg:inline">
              {state.wallMode === "manual-wall" ||
              state.wallMode === "manual-wall-thin"
                ? state.wallDiagonalOnly
                  ? "Modo diagonal ativo (\\ e /) • Botão direito apaga"
                  : "Bordas: reta • Interior: diagonal • Botão direito apaga"
                : "Dica: botão direito apaga rapidamente"}
            </span>
          </>
        )}

        {state.category === "doors" && (
          <>
            {DOOR_OPTIONS.map((opt) => (
              <Button
                key={opt.kind}
                type="button"
                size="sm"
                variant={state.doorKind === opt.kind ? "secondary" : "ghost"}
                onClick={() => onChange({ doorKind: opt.kind })}
                className="h-7 px-2.5 text-xs cursor-pointer"
              >
                {opt.label}
              </Button>
            ))}
            <span className="text-muted-foreground ml-auto hidden lg:inline">
              Clique na borda entre dois quadrados
            </span>
          </>
        )}

        {state.category === "terrain" && (
          <>
            <Button
              type="button"
              size="sm"
              variant={state.terrainMode === "brush" ? "secondary" : "ghost"}
              onClick={() => onChange({ terrainMode: "brush" })}
              className="h-7 gap-1 px-2 text-xs cursor-pointer"
            >
              <Paintbrush className="h-3.5 w-3.5" />
              Pincel
            </Button>
            <Button
              type="button"
              size="sm"
              variant={state.terrainMode === "bucket" ? "secondary" : "ghost"}
              onClick={() => onChange({ terrainMode: "bucket" })}
              className="h-7 gap-1 px-2 text-xs cursor-pointer"
            >
              <PaintBucket className="h-3.5 w-3.5" />
              Balde
            </Button>
            <div className="h-4 w-px bg-border mx-1" />
            <div className="flex flex-wrap items-center gap-1">
              {TERRAIN_PALETTE.map((swatch) => {
                const selected =
                  state.floorColor === swatch.color &&
                  state.floorPattern === swatch.pattern;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    onClick={() =>
                      onChange({
                        floorColor: swatch.color,
                        floorPattern: swatch.pattern,
                      })
                    }
                    className={cn(
                      "flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] cursor-pointer transition",
                      selected
                        ? "border-primary bg-primary/10 font-medium"
                        : "border-border hover:bg-accent",
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-black/20 shrink-0"
                      style={{ backgroundColor: swatch.color }}
                    />
                    <span className="hidden xl:inline">{swatch.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {state.category === "structures" &&
          STRUCTURE_OPTIONS.map((opt) => (
            <Button
              key={opt.kind}
              type="button"
              size="sm"
              variant={state.structureKind === opt.kind ? "secondary" : "ghost"}
              onClick={() => onChange({ structureKind: opt.kind })}
              className="h-7 px-2.5 text-xs cursor-pointer"
            >
              {opt.label}
            </Button>
          ))}

        {state.category === "tokens" && (
          <div className="flex flex-col gap-1.5 w-full">
            <div className="flex flex-wrap items-center gap-1">
              {TOKEN_CATEGORIES.map((cat) => (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={
                    state.tokenCategory === cat.id ? "secondary" : "ghost"
                  }
                  onClick={() => onChange({ tokenCategory: cat.id })}
                  className="h-6 px-2 text-[11px] cursor-pointer"
                >
                  {cat.label}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant={
                  state.tokenCategory === "usados" ? "secondary" : "ghost"
                }
                onClick={() => onChange({ tokenCategory: "usados" })}
                className="h-6 px-2 text-[11px] gap-1 cursor-pointer"
              >
                Usados
                <Badge variant="outline" className="h-4 px-1 text-[10px]">
                  {usedTokenIds.length}
                </Badge>
              </Button>

              <div className="ml-auto flex items-center gap-1">
                {INK_PALETTE.map((ink) => (
                  <button
                    key={ink.color}
                    type="button"
                    title={ink.label}
                    onClick={() => onChange({ inkColor: ink.color })}
                    className={cn(
                      "h-5 w-5 rounded-full border cursor-pointer transition",
                      state.inkColor === ink.color
                        ? "ring-2 ring-primary ring-offset-1"
                        : "border-border",
                    )}
                    style={{ backgroundColor: ink.color }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {visibleTokens.length === 0 ? (
                <span className="text-muted-foreground py-0.5">
                  Nenhum token usado ainda neste mapa.
                </span>
              ) : (
                visibleTokens.map((tok) => (
                  <button
                    key={tok.id}
                    type="button"
                    title={tok.label}
                    onClick={() => onChange({ tokenId: tok.id })}
                    className={cn(
                      "flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] cursor-pointer transition",
                      state.tokenId === tok.id
                        ? "border-primary bg-primary/10 font-medium"
                        : "border-border hover:bg-accent",
                    )}
                  >
                    <TokenIconPreview iconId={tok.id} color={state.inkColor} />
                    <span>{tok.label}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {state.category === "text" && (
          <>
            <span className="text-muted-foreground">Tamanho:</span>
            {(["sm", "md", "lg"] as const).map((sz) => (
              <Button
                key={sz}
                type="button"
                size="sm"
                variant={state.textSize === sz ? "secondary" : "ghost"}
                onClick={() => onChange({ textSize: sz })}
                className="h-7 px-2 text-xs uppercase cursor-pointer"
              >
                {sz}
              </Button>
            ))}
            <div className="h-4 w-px bg-border mx-1" />
            <div className="flex items-center gap-1">
              {INK_PALETTE.map((ink) => (
                <button
                  key={ink.color}
                  type="button"
                  title={ink.label}
                  onClick={() => onChange({ inkColor: ink.color })}
                  className={cn(
                    "h-5 w-5 rounded-full border cursor-pointer",
                    state.inkColor === ink.color
                      ? "ring-2 ring-primary ring-offset-1"
                      : "border-border",
                  )}
                  style={{ backgroundColor: ink.color }}
                />
              ))}
            </div>
            <div className="h-4 w-px bg-border mx-1" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onAutoNumberRooms}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <Hash className="h-3.5 w-3.5" />
              Numerar salas automaticamente
            </Button>
            <span className="text-muted-foreground ml-auto hidden lg:inline">
              Clique em qualquer quadrado para escrever
            </span>
          </>
        )}

        {state.category === "select" && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasSelection}
              onClick={onCopySelection}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar (Ctrl+C)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasClipboard}
              onClick={onPasteSelection}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              Colar na seleção (Ctrl+V)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={!hasSelection}
              onClick={onDeleteSelection}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Apagar seleção (Del)
            </Button>
            <span className="text-muted-foreground ml-auto hidden lg:inline">
              Arraste no mapa para selecionar uma área
            </span>
          </>
        )}

        {state.category === "gm" && (
          <>
            <Button
              type="button"
              size="sm"
              variant={state.gmToolMode === "fog-add" ? "secondary" : "ghost"}
              onClick={() => onChange({ gmToolMode: "fog-add" })}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Cobrir com Névoa
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                state.gmToolMode === "fog-remove" ? "secondary" : "ghost"
              }
              onClick={() => onChange({ gmToolMode: "fog-remove" })}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Revelar Névoa
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                state.gmToolMode === "gm-only-toggle" ? "secondary" : "ghost"
              }
              onClick={() => onChange({ gmToolMode: "gm-only-toggle" })}
              className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Alternar &ldquo;Só Mestre&rdquo;
            </Button>
            <span className="text-muted-foreground ml-auto hidden lg:inline">
              Células cobertas ou &ldquo;Só Mestre&rdquo; ficam ocultas no link
              público dos jogadores
            </span>
          </>
        )}

        {state.category === "measure" && (
          <span className="text-muted-foreground">
            Clique e arraste entre dois quadrados para medir distância em
            quadrados, pés e metros.
          </span>
        )}
      </div>
    </div>
  );
}
