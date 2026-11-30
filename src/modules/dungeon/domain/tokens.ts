export type TokenCategoryId =
  | "personagens"
  | "monstros"
  | "masmorra"
  | "armadilhas"
  | "marcadores";

export interface DungeonTokenDef {
  id: string;
  label: string;
  category: TokenCategoryId;
  /** Caminho SVG em viewBox 0 0 24 24 (desenhado como símbolo monocromático estilo Mipui) */
  paths: string[];
  /** Usar stroke em vez de fill para detalhes mais nítidos */
  strokeOnly?: boolean;
}

export const TOKEN_CATEGORIES: Array<{ id: TokenCategoryId; label: string }> = [
  { id: "personagens", label: "Personagens" },
  { id: "monstros", label: "Monstros" },
  { id: "masmorra", label: "Masmorra" },
  { id: "armadilhas", label: "Armadilhas & Tesouro" },
  { id: "marcadores", label: "Marcadores" },
];

export const DUNGEON_TOKENS: DungeonTokenDef[] = [
  // Personagens
  {
    id: "warrior",
    label: "Guerreiro",
    category: "personagens",
    paths: [
      "M14.5 17.5L3 6V3h3l11.5 11.5",
      "M13 19l6-6",
      "M16 16l4 4",
      "M19 21l2-2",
    ],
    strokeOnly: true,
  },
  {
    id: "shield-hero",
    label: "Paladino",
    category: "personagens",
    paths: [
      "M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z",
    ],
  },
  {
    id: "mage",
    label: "Mago",
    category: "personagens",
    paths: [
      "M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z",
    ],
  },
  {
    id: "rogue",
    label: "Ladino",
    category: "personagens",
    paths: [
      "M12 3c-4.5 0-8 4-8 9 0 3 2 5 4 6l4 3 4-3c2-1 4-3 4-6 0-5-3.5-9-8-9zm-3 9a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm6 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z",
    ],
  },
  {
    id: "archer",
    label: "Arqueiro",
    category: "personagens",
    paths: ["M4 20L20 4", "M15 4h5v5", "M6 6c4 0 12 8 12 12", "M6 6l12 12"],
    strokeOnly: true,
  },
  {
    id: "cleric",
    label: "Clérigo",
    category: "personagens",
    paths: ["M9 2h6v7h7v6h-7v7H9v-7H2V9h7V2z"],
  },
  {
    id: "npc",
    label: "NPC",
    category: "personagens",
    paths: [
      "M12 4a4 4 0 100 8 4 4 0 000-8zm-7 16c0-3.3 3.1-6 7-6s7 2.7 7 6H5z",
    ],
  },
  {
    id: "camp",
    label: "Acampamento",
    category: "personagens",
    paths: ["M12 3L2 20h20L12 3zm0 8l3.5 9h-7L12 11z"],
  },

  // Monstros
  {
    id: "skull",
    label: "Morto-Vivo",
    category: "monstros",
    paths: [
      "M12 2C7 2 3 5.8 3 10.5c0 2.7 1.3 5 3.4 6.5V20a1 1 0 001 1h9.2a1 1 0 001-1v-3c2.1-1.5 3.4-3.8 3.4-6.5C21 5.8 17 2 12 2zM8.5 12a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm7 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM10 18v-2h1.5v2H10zm2.5 0v-2H14v2h-1.5z",
    ],
  },
  {
    id: "goblin",
    label: "Goblin / Orc",
    category: "monstros",
    paths: [
      "M2 9l4 2c.5-3 3-5 6-5s5.5 2 6 5l4-2-2 5c-.8 3.5-4 6-8 6s-7.2-2.5-8-6L2 9zm7 3a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm6 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z",
    ],
  },
  {
    id: "dragon",
    label: "Dragão",
    category: "monstros",
    paths: [
      "M3 14c0-5 4-9 9-9l2-3 2 3c3 1 5 4 5 8 0 4-3 7-7 8l-2-2-2 2c-4-1-7-3-7-7zm6-3l2 2 2-2-2-2-2 2z",
    ],
  },
  {
    id: "spider",
    label: "Aranha",
    category: "monstros",
    paths: [
      "M12 7a3 3 0 100 6 3 3 0 000-6zm0 6a4 4 0 100 8 4 4 0 000-8z",
      "M9 10L3 6",
      "M9 12L2 12",
      "M9 14L3 18",
      "M15 10l6-4",
      "M15 12h7",
      "M15 14l6 4",
    ],
    strokeOnly: true,
  },
  {
    id: "beast",
    label: "Fera / Lobo",
    category: "monstros",
    paths: [
      "M5 3l3 5h8l3-5 1 8c0 5-3.6 9-8 10-4.4-1-8-5-8-10l1-8zm4 9a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm6 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z",
    ],
  },
  {
    id: "ghost",
    label: "Espectro",
    category: "monstros",
    paths: [
      "M12 2a8 8 0 00-8 8v11l3-2 2.5 2L12 19l2.5 2 2.5-2 3 2V10a8 8 0 00-8-8zm-3 9a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm6 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z",
    ],
  },
  {
    id: "boss",
    label: "Chefe (Coroa)",
    category: "monstros",
    paths: ["M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8 3 18zm0 2h18v2H3v-2z"],
  },
  {
    id: "eye",
    label: "Observador",
    category: "monstros",
    paths: [
      "M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8zm0-6a2 2 0 100 4 2 2 0 000-4z",
    ],
  },

  // Masmorra / Mobília
  {
    id: "table",
    label: "Mesa",
    category: "masmorra",
    paths: ["M3 6h18v4H3V6zm2 4h2v9H5v-9zm12 0h2v9h-2v-9z"],
  },
  {
    id: "bed",
    label: "Cama",
    category: "masmorra",
    paths: [
      "M3 7h2v10H3V7zm2 4h14a2 2 0 012 2v4h-2v-2H5v2H3v-6h2zm2-3h4v2H7V8z",
    ],
  },
  {
    id: "barrel",
    label: "Barril",
    category: "masmorra",
    paths: [
      "M7 3h10c1.5 3 2 6 2 9s-.5 6-2 9H7c-1.5-3-2-6-2-9s.5-6 2-9zm0 5h10M7 16h10",
    ],
    strokeOnly: true,
  },
  {
    id: "bookshelf",
    label: "Estante",
    category: "masmorra",
    paths: ["M4 3h16v18H4V3zm0 6h16M4 15h16M8 3v6M12 3v6M15 9v6M9 15v6"],
    strokeOnly: true,
  },
  {
    id: "fountain",
    label: "Fonte / Poço",
    category: "masmorra",
    paths: [
      "M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 100 10 5 5 0 000-10zm0 3a2 2 0 100 4 2 2 0 000-4z",
    ],
    strokeOnly: true,
  },
  {
    id: "tree",
    label: "Árvore",
    category: "masmorra",
    paths: ["M12 2L5 11h4l-3 6h5v5h2v-5h5l-3-6h4L12 2z"],
  },
  {
    id: "torch",
    label: "Braseiro / Tocha",
    category: "masmorra",
    paths: [
      "M12 2c2.5 2.5 4 5 4 7.5a4 4 0 11-8 0C8 7 9.5 4.5 12 2zm-1 13h2v7h-2v-7z",
    ],
  },
  {
    id: "throne",
    label: "Trono",
    category: "masmorra",
    paths: ["M6 3h12v10H6V3zm-2 8h2v10H4V11zm14 0h2v10h-2V11zM6 13h12v3H6v-3z"],
  },

  // Armadilhas & Tesouro
  {
    id: "treasure",
    label: "Tesouro",
    category: "armadilhas",
    paths: [
      "M3 8a2 2 0 012-2h14a2 2 0 012 2v11a1 1 0 01-1 1H4a1 1 0 01-1-1V8zm0 4h18M10 10h4v4h-4v-4z",
    ],
    strokeOnly: true,
  },
  {
    id: "key",
    label: "Chave",
    category: "armadilhas",
    paths: [
      "M7 14a4 4 0 114-4 4 4 0 01-4 4zm4-4h10v2h-2v2h-2v-2h-2v3h-2v-3h-2v-2z",
    ],
  },
  {
    id: "spikes",
    label: "Armadilha",
    category: "armadilhas",
    paths: ["M2 20L6 6l4 14L14 6l4 14 4-14v14H2z"],
  },
  {
    id: "potion",
    label: "Poção",
    category: "armadilhas",
    paths: [
      "M9 3h6v2h-1v3.5l5 7.5a2.5 2.5 0 01-2.1 4H7.1A2.5 2.5 0 015 16l5-7.5V5H9V3z",
    ],
  },
  {
    id: "scroll",
    label: "Pergaminho",
    category: "armadilhas",
    paths: [
      "M6 3h11a3 3 0 013 3v12a3 3 0 01-3 3H7a3 3 0 01-3-3V6a3 3 0 012-2.8V3z",
      "M8 8h8",
      "M8 12h8",
      "M8 16h5",
    ],
    strokeOnly: true,
  },
  {
    id: "magic-circle",
    label: "Runa / Portal",
    category: "armadilhas",
    paths: [
      "M12 2a10 10 0 100 20 10 10 0 000-20z",
      "M12 4l6 13H6l6-13z",
      "M12 20L6 7h12l-6 13z",
    ],
    strokeOnly: true,
  },

  // Marcadores
  {
    id: "arrow",
    label: "Seta Direcional",
    category: "marcadores",
    paths: ["M12 3l7 8h-4v10H9V11H5l7-8z"],
  },
  {
    id: "exclamation",
    label: "Alerta (!)",
    category: "marcadores",
    paths: ["M10.5 3h3v12h-3V3zm0 15h3v3h-3v-3z"],
  },
  {
    id: "question",
    label: "Mistério (?)",
    category: "marcadores",
    paths: ["M9 8a3 3 0 115.2 2c-.9.9-2.2 1.4-2.2 3v1", "M12 18h.01"],
    strokeOnly: true,
  },
  {
    id: "flag",
    label: "Objetivo",
    category: "marcadores",
    paths: ["M5 3v18M5 4h12l-2.5 4L17 12H5"],
    strokeOnly: true,
  },
  {
    id: "cross-mark",
    label: "Marcação (X)",
    category: "marcadores",
    paths: ["M5 5l14 14M19 5L5 19"],
    strokeOnly: true,
  },
  {
    id: "dot",
    label: "Ponto",
    category: "marcadores",
    paths: ["M12 6a6 6 0 100 12 6 6 0 000-12z"],
  },
];

export const DUNGEON_TOKEN_MAP = new Map<string, DungeonTokenDef>(
  DUNGEON_TOKENS.map((token) => [token.id, token]),
);
