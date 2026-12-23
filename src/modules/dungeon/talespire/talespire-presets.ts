import { isValidUuid, normalizeUuid } from "./talespire-slab-codec";

export type TaleSpireAssetRole =
  | "floor"
  | "floor2x2"
  | "wall"
  | "wall2x1"
  | "corner"
  | "door"
  | "doorJamb"
  | "pillar";

export interface TaleSpireAssetSlotMeta {
  role: TaleSpireAssetRole;
  label: string;
  description: string;
  defaultY: number;
  optional?: boolean;
}

export const TALESPIRE_ASSET_SLOTS: TaleSpireAssetSlotMeta[] = [
  {
    role: "floor",
    label: "Piso (1×1)",
    description: "Bloco de chão caminhável (y = 0)",
    defaultY: 0,
  },
  {
    role: "floor2x2",
    label: "Piso (2×2) — opcional",
    description: "Substitui blocos 2×2 de piso 1×1 para economizar peças",
    defaultY: 0,
    optional: true,
  },
  {
    role: "wall",
    label: "Parede (1×1)",
    description: "Parede reta de 1 tile (rotações 0/90/180/270°)",
    defaultY: 0,
  },
  {
    role: "wall2x1",
    label: "Parede (2×1) — opcional",
    description: "Agrupa pares de paredes retas seguidas para economizar peças",
    defaultY: 0,
    optional: true,
  },
  {
    role: "corner",
    label: "Canto de Parede (1×1)",
    description: "Quina externa de 90° unindo duas paredes",
    defaultY: 0,
  },
  {
    role: "door",
    label: "Porta",
    description: "Folha/moldura de porta posicionada sobre o piso (y = 0.25)",
    defaultY: 0.25,
  },
  {
    role: "doorJamb",
    label: "Batente / Fim de Parede",
    description: "Peça de acabamento lateral ao lado das portas",
    defaultY: 0,
  },
  {
    role: "pillar",
    label: "Pilar / Arco",
    description: "Pilar interno e detalhe lateral de arcos (y = 0.5)",
    defaultY: 0.5,
  },
];

export type TaleSpireCoreAssetRole =
  | "floor"
  | "wall"
  | "corner"
  | "door"
  | "doorJamb"
  | "pillar";

export type TaleSpireTileSetAssets = Record<TaleSpireCoreAssetRole, string> & {
  floor2x2?: string;
  wall2x1?: string;
};

export interface DungeonTalespirePreset {
  id: string;
  name: string;
  description: string;
  assets: TaleSpireTileSetAssets;
  /** Elevações padrão (em tiles) por papel */
  elevations: {
    floor: number;
    floor2x2?: number;
    wall: number;
    wall2x1?: number;
    corner: number;
    door: number;
    doorJamb: number;
    pillar: number;
  };
  /** Offset de rotação em graus (múltiplo de 90°) por papel, para tilesets cuja malha tem orientação diferente */
  rotationOffsets?: Partial<Record<TaleSpireAssetRole, number>>;
  /** Varia rotação aleatória determinística nos pisos (0/90/180/270°) para textura natural */
  randomizeFloorRotation: boolean;
}

/**
 * Tileset padrão Dungeon Cellar verificado a partir de um Slab real do TaleSpire.
 */
export const CLASSIC_STONE_DUNGEON_PRESET: DungeonTalespirePreset = {
  id: "dungeon-cellar",
  name: "Dungeon Cellar",
  description:
    "Tileset Dungeon Cellar padrão do TaleSpire (pisos 1×1 e 2×2, paredes 1×1 e 2×1, cantos, portas, batentes e pilares).",
  assets: {
    floor: "d5900784-9510-4cf7-b017-f369448d0d52",
    floor2x2: "bdd9483a-3d7c-4f06-bfdd-145765045c0d",
    wall: "ed0ad169-3248-411a-9eb0-4aada656fb61",
    wall2x1: "6b269536-d48e-4b90-999f-a8bdb80addce",
    corner: "fdd3c8dc-9c94-4a63-a7d9-10ae36d07fe7",
    door: "a9759b32-9ad0-4157-ba8f-7d7e73a1f00c",
    doorJamb: "7e51a34b-b25f-485c-b1c0-a937a936e4c2",
    pillar: "cec14f2e-faf2-4a9a-bd96-909c16b92197",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    wall2x1: 0,
    corner: 0,
    door: 0.25,
    doorJamb: 0,
    pillar: 0.5,
  },
  randomizeFloorRotation: true,
};

/**
 * Tileset Tavern verificado a partir de um Slab real do TaleSpire.
 * A parede de taverna tem malha rotacionada em -90° (+270°) em relação ao Dungeon Cellar.
 */
export const TAVERN_PRESET: DungeonTalespirePreset = {
  id: "tavern",
  name: "Tavern",
  description:
    "Tileset Tavern do TaleSpire (assoalho de madeira 1×1 e 2×2 alinhado, paredes, cantos, portas e pilares).",
  assets: {
    floor: "cf6063bb-5c6e-4107-b3e9-9c0c5ac75768",
    floor2x2: "e62c6746-cecf-46bf-8b20-f81738f1d220",
    wall: "05b8b832-e457-4ea7-88d5-25fa44037f39",
    corner: "ff6b5a27-a041-4ba1-ad33-01d82c77bb34",
    door: "a9759b32-9ad0-4157-ba8f-7d7e73a1f00c",
    doorJamb: "05b8b832-e457-4ea7-88d5-25fa44037f39",
    pillar: "fb04f74e-fd7a-4243-92ba-30cdaba18574",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  rotationOffsets: {
    wall: 270,
    doorJamb: 270,
  },
  randomizeFloorRotation: false,
};

export const RURAL_PRESET: DungeonTalespirePreset = {
  id: "rural",
  name: "Rural",
  description:
    "Tileset Rural do TaleSpire (pisos 1×1 e 2×2, paredes 1×1 e 2×1, cantos, portas e pilares).",
  assets: {
    floor: "654a2e59-a5cf-439c-a897-59578264f3e8",
    floor2x2: "6e8cee0f-afe4-4538-b0df-b339ab42bebb",
    wall: "ecc47cd7-0da1-429a-8a5a-3668f8f3b3cd",
    wall2x1: "94aee0af-4148-4afa-99e6-8ea47258cf46",
    corner: "632ac7be-4a35-4249-a561-53b250d91293",
    door: "a6ebe880-6994-4dd7-8f4e-83ba4d57ce61",
    doorJamb: "ecc47cd7-0da1-429a-8a5a-3668f8f3b3cd",
    pillar: "6db20a42-b868-43af-93eb-290a880a1afa",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    wall2x1: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  rotationOffsets: {
    wall: 270,
    wall2x1: 270,
    doorJamb: 270,
  },
  randomizeFloorRotation: true,
};

export const MEGADUNGEON_PRESET: DungeonTalespirePreset = {
  id: "megadungeon",
  name: "Megadungeon",
  description:
    "Tileset Megadungeon do TaleSpire (pisos 1×1 e 2×2, paredes, cantos, portas e pilares).",
  assets: {
    floor: "940d013f-c982-43e7-922a-0317cc1c74db",
    floor2x2: "a3645a02-ba42-4711-9959-0bee2bf1bb82",
    wall: "c8312af8-8bfb-41e1-bb6e-30280686b168",
    corner: "0820791e-c1a8-4a1e-b690-f34b0cb276ba",
    door: "fa777637-f260-4d29-8448-979e8a8bb29e",
    doorJamb: "c8312af8-8bfb-41e1-bb6e-30280686b168",
    pillar: "bb8e7378-44da-4556-bac5-92420f766815",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  randomizeFloorRotation: true,
};

export const MARBLE_PALACE_PRESET: DungeonTalespirePreset = {
  id: "marble-palace",
  name: "Marble Palace",
  description:
    "Tileset Marble Palace do TaleSpire (pisos de mármore 1×1 e 2×2, paredes, cantos, portas e colunas).",
  assets: {
    floor: "50088ced-62b1-4fc7-bee3-7d5595cb9879",
    floor2x2: "c5822a83-1bcc-45af-94cb-c4b12d213925",
    wall: "d5792cf1-56aa-48ae-8c94-e50ea984f8c7",
    corner: "f96be2eb-2443-4686-97b6-08490ef14e43",
    door: "78c166cc-8b34-4940-ae95-120f6a7d1942",
    doorJamb: "d5792cf1-56aa-48ae-8c94-e50ea984f8c7",
    pillar: "ec854329-507b-4923-a6c9-14cb8864e369",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  randomizeFloorRotation: false,
};

export const DESERT_VILLAGE_PRESET: DungeonTalespirePreset = {
  id: "desert-village",
  name: "Desert Village",
  description:
    "Tileset Desert Village do TaleSpire (pisos 1×1 e 2×2, paredes 1×1 e 2×1, cantos, portas e pilares).",
  assets: {
    floor: "35a4af95-4afc-45a8-a657-a5601f4ad879",
    floor2x2: "9536a8fb-ab44-4b73-a430-6d17fd6316d4",
    wall: "2c70d1ce-d76e-44cf-980d-d69dd521204b",
    wall2x1: "f1df0fec-badf-432b-8cf8-154f938aa755",
    corner: "af2a956b-85f1-48a3-b077-777373fedc85",
    door: "a9759b32-9ad0-4157-ba8f-7d7e73a1f00c",
    doorJamb: "2c70d1ce-d76e-44cf-980d-d69dd521204b",
    pillar: "b89a6234-5f9a-4351-8bee-a9e2d611e28e",
  },
  elevations: {
    floor: 0,
    floor2x2: 0,
    wall: 0,
    wall2x1: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  rotationOffsets: {
    wall: 270,
    wall2x1: 270,
    doorJamb: 270,
  },
  randomizeFloorRotation: true,
};

export const ABERRATION_PRESET: DungeonTalespirePreset = {
  id: "aberration",
  name: "Aberration",
  description:
    "Tileset Aberration do TaleSpire (piso, paredes, cantos, portas e pilares).",
  assets: {
    floor: "d77b4c57-7995-44b0-a6d2-8292a2506da3",
    wall: "1080de7d-4b36-4a2b-8625-3385a23ddf2c",
    corner: "53dec21d-de57-4cc5-b12d-65801f006074",
    door: "68812ded-47c5-4c8d-a2a6-224b74cfa6e7",
    doorJamb: "1080de7d-4b36-4a2b-8625-3385a23ddf2c",
    pillar: "3fff3902-881b-4a9b-b6b3-1f9fc04681b9",
  },
  elevations: {
    floor: 0,
    wall: 0,
    corner: 0,
    door: 0.5,
    doorJamb: 0,
    pillar: 0.5,
  },
  randomizeFloorRotation: true,
};

export const TALESPIRE_BUILTIN_PRESETS: DungeonTalespirePreset[] = [
  CLASSIC_STONE_DUNGEON_PRESET,
  TAVERN_PRESET,
  RURAL_PRESET,
  MEGADUNGEON_PRESET,
  MARBLE_PALACE_PRESET,
  DESERT_VILLAGE_PRESET,
  ABERRATION_PRESET,
];

const CUSTOM_OVERRIDES_STORAGE_KEY = "castles-talespire-preset-overrides-v1";

export function resolvePresetWithOverrides(
  preset: DungeonTalespirePreset,
  overrides?: Partial<TaleSpireTileSetAssets>,
): DungeonTalespirePreset {
  if (!overrides) return preset;
  const merged: TaleSpireTileSetAssets = { ...preset.assets };
  for (const slot of TALESPIRE_ASSET_SLOTS) {
    const candidate = overrides[slot.role];
    if (candidate && isValidUuid(candidate)) {
      merged[slot.role] = normalizeUuid(candidate);
    }
  }
  return {
    ...preset,
    assets: merged,
  };
}

export function loadSavedAssetOverrides(): Partial<TaleSpireTileSetAssets> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Partial<TaleSpireTileSetAssets> = {};
    for (const slot of TALESPIRE_ASSET_SLOTS) {
      const val = parsed[slot.role];
      if (typeof val === "string" && isValidUuid(val)) {
        clean[slot.role] = normalizeUuid(val);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveAssetOverrides(
  overrides: Partial<TaleSpireTileSetAssets>,
): void {
  if (typeof window === "undefined") return;
  try {
    const clean: Partial<TaleSpireTileSetAssets> = {};
    for (const slot of TALESPIRE_ASSET_SLOTS) {
      const val = overrides[slot.role];
      if (typeof val === "string" && isValidUuid(val)) {
        clean[slot.role] = normalizeUuid(val);
      }
    }
    if (Object.keys(clean).length === 0) {
      window.localStorage.removeItem(CUSTOM_OVERRIDES_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        CUSTOM_OVERRIDES_STORAGE_KEY,
        JSON.stringify(clean),
      );
    }
  } catch {
    // ignore storage quota errors
  }
}
