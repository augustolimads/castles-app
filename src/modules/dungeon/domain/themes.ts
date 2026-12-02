import type { DungeonThemeId } from "./types";

export interface DungeonTheme {
  id: DungeonThemeId;
  label: string;
  description: string;
  /** Cor de fundo externa (fora das salas) */
  background: string;
  /** Cor padrão do piso ao criar salas com Parede Automática */
  defaultFloor: string;
  /** Cor da grade tática (5ft) */
  gridLine: string;
  /** Cor destacada da grade a cada 10ft (2 quadrados) */
  gridMajorLine: string;
  /** Cor das paredes */
  wallColor: string;
  /** Cor de preenchimento/borda das portas e divisórias */
  doorFill: string;
  doorStroke: string;
  /** Cor padrão das estruturas (escadas, pilares etc.) */
  structureStroke: string;
  structureFill: string;
  /** Cor padrão de texto e tokens */
  defaultInk: string;
  /** Desenhar hachura cruzada estilo Dyson nas áreas externas próximas às paredes */
  crosshatch: boolean;
  crosshatchColor: string;
  /** Ocultar grade por padrão */
  hideGridByDefault?: boolean;
  /** Cor da névoa de guerra */
  fogFill: string;
  fogGmOverlay: string;
}

export const DUNGEON_THEMES: Record<DungeonThemeId, DungeonTheme> = {
  crosshatch: {
    id: "crosshatch",
    label: "Cross Hatch",
    description: "Estilo OSR / Dyson clássico com hachura cruzada nas bordas",
    background: "#f8f7f3",
    defaultFloor: "#ffffff",
    gridLine: "rgba(100, 116, 139, 0.22)",
    gridMajorLine: "rgba(30, 41, 59, 0.52)",
    wallColor: "#1c1917",
    doorFill: "#ffffff",
    doorStroke: "#1c1917",
    structureStroke: "#292524",
    structureFill: "#d6d3d1",
    defaultInk: "#1c1917",
    crosshatch: true,
    crosshatchColor: "rgba(41, 37, 36, 0.42)",
    fogFill: "#262626",
    fogGmOverlay: "rgba(38, 38, 38, 0.38)",
  },
  "graph-paper": {
    id: "graph-paper",
    label: "Papel Quadriculado",
    description: "Papel milimetrado azul clássico de RPG",
    background: "#f0f7ff",
    defaultFloor: "#ffffff",
    gridLine: "rgba(59, 130, 246, 0.24)",
    gridMajorLine: "rgba(29, 78, 216, 0.58)",
    wallColor: "#1e3a8a",
    doorFill: "#ffffff",
    doorStroke: "#1e3a8a",
    structureStroke: "#1e40af",
    structureFill: "#bfdbfe",
    defaultInk: "#1e3a8a",
    crosshatch: false,
    crosshatchColor: "rgba(30, 58, 138, 0.28)",
    fogFill: "#1e3a8a",
    fogGmOverlay: "rgba(30, 58, 138, 0.32)",
  },
  "old-school": {
    id: "old-school",
    label: "Old School (Blueprint)",
    description: "Azul clássico de módulos antigos com traços brancos",
    background: "#1c4d82",
    defaultFloor: "#2765a6",
    gridLine: "rgba(255, 255, 255, 0.2)",
    gridMajorLine: "rgba(255, 255, 255, 0.5)",
    wallColor: "#f8fafc",
    doorFill: "#1c4d82",
    doorStroke: "#f8fafc",
    structureStroke: "#f8fafc",
    structureFill: "rgba(255, 255, 255, 0.28)",
    defaultInk: "#ffffff",
    crosshatch: true,
    crosshatchColor: "rgba(255, 255, 255, 0.28)",
    fogFill: "#0f2c4d",
    fogGmOverlay: "rgba(15, 44, 77, 0.5)",
  },
  parchment: {
    id: "parchment",
    label: "Pergaminho",
    description: "Papel envelhecido com tinta sépia",
    background: "#e7d8be",
    defaultFloor: "#f5ebd6",
    gridLine: "rgba(120, 82, 48, 0.2)",
    gridMajorLine: "rgba(68, 40, 21, 0.52)",
    wallColor: "#442815",
    doorFill: "#f5ebd6",
    doorStroke: "#442815",
    structureStroke: "#442815",
    structureFill: "#c9b392",
    defaultInk: "#3d2210",
    crosshatch: true,
    crosshatchColor: "rgba(68, 40, 21, 0.32)",
    fogFill: "#3d2210",
    fogGmOverlay: "rgba(61, 34, 16, 0.38)",
  },
  dark: {
    id: "dark",
    label: "Escuro",
    description: "Tema noturno confortável para sessões longas",
    background: "#12151c",
    defaultFloor: "#1e2430",
    gridLine: "rgba(148, 163, 184, 0.14)",
    gridMajorLine: "rgba(203, 213, 225, 0.38)",
    wallColor: "#e2e8f0",
    doorFill: "#1e2430",
    doorStroke: "#e2e8f0",
    structureStroke: "#cbd5e1",
    structureFill: "#334155",
    defaultInk: "#f1f5f9",
    crosshatch: false,
    crosshatchColor: "rgba(226, 232, 240, 0.2)",
    fogFill: "#07090d",
    fogGmOverlay: "rgba(7, 9, 13, 0.55)",
  },
  gridless: {
    id: "gridless",
    label: "Minimalista (Sem Grade)",
    description: "Visual limpo ideal para impressão ou VTT",
    background: "#f4f4f5",
    defaultFloor: "#ffffff",
    gridLine: "rgba(0, 0, 0, 0.08)",
    gridMajorLine: "rgba(0, 0, 0, 0.22)",
    wallColor: "#18181b",
    doorFill: "#ffffff",
    doorStroke: "#18181b",
    structureStroke: "#27272a",
    structureFill: "#d4d4d8",
    defaultInk: "#18181b",
    crosshatch: false,
    crosshatchColor: "rgba(24, 24, 27, 0.25)",
    hideGridByDefault: true,
    fogFill: "#18181b",
    fogGmOverlay: "rgba(24, 24, 27, 0.4)",
  },
};

export const DUNGEON_THEME_LIST = Object.values(DUNGEON_THEMES);

export const TERRAIN_PALETTE = [
  {
    id: "stone",
    label: "Pedra Clara",
    color: "#ffffff",
    pattern: "solid" as const,
  },
  {
    id: "stone-gray",
    label: "Pedra Cinza",
    color: "#d6d3d1",
    pattern: "solid" as const,
  },
  { id: "dirt", label: "Terra", color: "#d6b892", pattern: "solid" as const },
  {
    id: "rubble",
    label: "Entulho",
    color: "#cbd5e1",
    pattern: "rubble" as const,
  },
  { id: "water", label: "Água", color: "#93c5fd", pattern: "water" as const },
  {
    id: "deep-water",
    label: "Água Profunda",
    color: "#3b82f6",
    pattern: "water" as const,
  },
  { id: "lava", label: "Lava", color: "#fb923c", pattern: "lava" as const },
  {
    id: "grass",
    label: "Grama / Musgo",
    color: "#a7f3d0",
    pattern: "grass" as const,
  },
  {
    id: "carpet",
    label: "Tapete",
    color: "#fca5a5",
    pattern: "solid" as const,
  },
  { id: "ice", label: "Gelo", color: "#e0f2fe", pattern: "solid" as const },
  { id: "pit", label: "Abismo", color: "#1e293b", pattern: "solid" as const },
] as const;

export const INK_PALETTE = [
  { label: "Padrão", color: "#1c1917" },
  { label: "Vermelho", color: "#dc2626" },
  { label: "Azul", color: "#2563eb" },
  { label: "Verde", color: "#16a34a" },
  { label: "Âmbar", color: "#d97706" },
  { label: "Roxo", color: "#9333ea" },
  { label: "Cinza", color: "#64748b" },
  { label: "Branco", color: "#ffffff" },
] as const;
