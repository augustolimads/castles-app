export type HexTerrainId =
  | "grama"
  | "floresta"
  | "floresta-tropical"
  | "floresta-artico"
  | "floresta-morta"
  | "colinas"
  | "montanhas"
  | "agua"
  | "pantano"
  | "manguezal"
  | "deserto"
  | "arido"
  | "badlands"
  | "farmlands";

export interface HexTerrainDef {
  id: HexTerrainId;
  label: string;
  imageSrc: string;
  fallbackColor: string;
}

export const HEX_TERRAINS: HexTerrainDef[] = [
  {
    id: "grama",
    label: "Planície / Grama",
    imageSrc: "/terrenos/grama.png",
    fallbackColor: "#8ec65c",
  },
  {
    id: "farmlands",
    label: "Fazendas",
    imageSrc: "/terrenos/farmlands.png",
    fallbackColor: "#c5b358",
  },
  {
    id: "floresta",
    label: "Floresta",
    imageSrc: "/terrenos/floresta.png",
    fallbackColor: "#4f8a4b",
  },
  {
    id: "floresta-tropical",
    label: "Floresta Tropical",
    imageSrc: "/terrenos/floresta-tropical.png",
    fallbackColor: "#2d7a4f",
  },
  {
    id: "floresta-artico",
    label: "Floresta Ártica",
    imageSrc: "/terrenos/floresta-artico.png",
    fallbackColor: "#b8d0d8",
  },
  {
    id: "floresta-morta",
    label: "Floresta Morta",
    imageSrc: "/terrenos/floresta-morta.png",
    fallbackColor: "#6d6a5c",
  },
  {
    id: "colinas",
    label: "Colinas",
    imageSrc: "/terrenos/colinas.png",
    fallbackColor: "#b79b52",
  },
  {
    id: "montanhas",
    label: "Montanhas",
    imageSrc: "/terrenos/montanhas.png",
    fallbackColor: "#9c7424",
  },
  {
    id: "agua",
    label: "Água / Mar",
    imageSrc: "/terrenos/agua.png",
    fallbackColor: "#4b8ec2",
  },
  {
    id: "pantano",
    label: "Pântano",
    imageSrc: "/terrenos/pantano.png",
    fallbackColor: "#5e7256",
  },
  {
    id: "manguezal",
    label: "Manguezal",
    imageSrc: "/terrenos/manguezal.png",
    fallbackColor: "#4c6c5a",
  },
  {
    id: "deserto",
    label: "Deserto",
    imageSrc: "/terrenos/deserto.png",
    fallbackColor: "#e0c27d",
  },
  {
    id: "arido",
    label: "Árido / Estepe",
    imageSrc: "/terrenos/arido.png",
    fallbackColor: "#c9a86b",
  },
  {
    id: "badlands",
    label: "Terras Áridas",
    imageSrc: "/terrenos/badlands.png",
    fallbackColor: "#b06c49",
  },
];

export const HEX_TERRAIN_MAP: Record<HexTerrainId, HexTerrainDef> =
  Object.fromEntries(HEX_TERRAINS.map((t) => [t.id, t])) as Record<
    HexTerrainId,
    HexTerrainDef
  >;

export type HexLandmarkId =
  | "cidade"
  | "vila"
  | "castelo"
  | "torre"
  | "templo"
  | "acampamento"
  | "caverna"
  | "dungeon"
  | "covil"
  | "mina"
  | "tumba"
  | "industria";

export interface HexLandmarkDef {
  id: HexLandmarkId;
  label: string;
  imageSrc: string;
}

export const HEX_LANDMARKS: HexLandmarkDef[] = [
  {
    id: "cidade",
    label: "Cidade",
    imageSrc: "/pontos-referencia/cidade.webp",
  },
  {
    id: "vila",
    label: "Vila",
    imageSrc: "/pontos-referencia/vila.webp",
  },
  {
    id: "castelo",
    label: "Castelo",
    imageSrc: "/pontos-referencia/castelo.webp",
  },
  {
    id: "torre",
    label: "Torre",
    imageSrc: "/pontos-referencia/torre.webp",
  },
  {
    id: "templo",
    label: "Templo",
    imageSrc: "/pontos-referencia/templo.webp",
  },
  {
    id: "acampamento",
    label: "Acampamento",
    imageSrc: "/pontos-referencia/acampamento.webp",
  },
  {
    id: "caverna",
    label: "Caverna",
    imageSrc: "/pontos-referencia/caverna.webp",
  },
  {
    id: "dungeon",
    label: "Dungeon",
    imageSrc: "/pontos-referencia/dungeon.webp",
  },
  {
    id: "covil",
    label: "Covil",
    imageSrc: "/pontos-referencia/covil.webp",
  },
  {
    id: "mina",
    label: "Mina",
    imageSrc: "/pontos-referencia/mina.webp",
  },
  {
    id: "tumba",
    label: "Tumba",
    imageSrc: "/pontos-referencia/tumba.webp",
  },
  {
    id: "industria",
    label: "Indústria / Oficina",
    imageSrc: "/pontos-referencia/industria.webp",
  },
];

export type HexTokenId =
  | "pin"
  | "exercito"
  | "criatura"
  | "plebeu"
  | "sarcedote";

export interface HexTokenDef {
  id: HexTokenId;
  label: string;
  imageSrc: string;
}

export const HEX_TOKENS: HexTokenDef[] = [
  {
    id: "pin",
    label: "Pin / Grupo",
    imageSrc: "/token-mapa/pin.webp",
  },
  {
    id: "exercito",
    label: "Exército",
    imageSrc: "/token-mapa/exercito.webp",
  },
  {
    id: "criatura",
    label: "Criatura",
    imageSrc: "/token-mapa/criatura.webp",
  },
  {
    id: "plebeu",
    label: "Plebeu / Caravana",
    imageSrc: "/token-mapa/plebeu.webp",
  },
  {
    id: "sarcedote",
    label: "Sacerdote / Emissário",
    imageSrc: "/token-mapa/sarcedote.webp",
  },
];

export const HEX_LANDMARK_MAP: Record<HexLandmarkId, HexLandmarkDef> =
  Object.fromEntries(HEX_LANDMARKS.map((l) => [l.id, l])) as Record<
    HexLandmarkId,
    HexLandmarkDef
  >;

export const HEX_TOKEN_MAP: Record<HexTokenId, HexTokenDef> =
  Object.fromEntries(HEX_TOKENS.map((t) => [t.id, t])) as Record<
    HexTokenId,
    HexTokenDef
  >;

export type HexLinkKind = "wiki" | "dungeon" | "sheet" | "external";

export interface HexLink {
  id: string;
  label: string;
  href: string;
  kind: HexLinkKind;
}

export interface HexCellData {
  terrain: HexTerrainId;
  title?: string;
  notes?: string;
  links?: HexLink[];
}

export type HexMarkerKind = "landmark" | "token";

export interface HexMarker {
  id: string;
  kind: HexMarkerKind;
  iconId: HexLandmarkId | HexTokenId;
  col: number;
  row: number;
  name: string;
  notes: string;
  links: HexLink[];
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface HexZone {
  id: string;
  name: string;
  borderColor: string;
  fillColor: string;
  fillOpacity: number;
  /** Lista de coordenadas de hexágonos pertencentes à zona (ex: ["2,3", "2,4"]) */
  hexKeys: string[];
  notes: string;
  links: HexLink[];
}

export interface HexExpansionDelta {
  north?: number;
  south?: number;
  east?: number;
  west?: number;
}

export interface HexcrawlMap {
  id: string;
  name: string;
  description: string;
  cols: number;
  rows: number;
  colParity: 0 | 1;
  defaultTerrain: HexTerrainId;
  hexScaleLabel: string;
  cells: Record<string, HexCellData>;
  markers: HexMarker[];
  zones: HexZone[];
  /** Segmentos de estrada entre centros de hexágonos adjacentes: "c1,r1|c2,r2" */
  roads: string[];
  /** Segmentos de rio ao longo das arestas entre hexágonos: "c1,r1|c2,r2" */
  rivers: string[];
  /** Se true, o Fog of War começa cobrindo todo o mapa */
  fogDefaultCovered: boolean;
  /** Sobrescritas de fog por hexKey ("c,r"): true = coberto, false = revelado */
  fogOverrides: Record<string, boolean>;
  showZones: boolean;
  showGrid: boolean;
  showCoords: boolean;
  masterMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HexcrawlSizePreset {
  id: string;
  label: string;
  description: string;
  cols: number;
  rows: number;
}

export const HEXCRAWL_SIZE_PRESETS: HexcrawlSizePreset[] = [
  {
    id: "pequeno",
    label: "Pequeno",
    description: "12 × 10 hexágonos (vale ou região local)",
    cols: 12,
    rows: 10,
  },
  {
    id: "medio",
    label: "Médio",
    description: "20 × 15 hexágonos (condado ou fronteira)",
    cols: 20,
    rows: 15,
  },
  {
    id: "grande",
    label: "Grande",
    description: "32 × 24 hexágonos (reino inteiro)",
    cols: 32,
    rows: 24,
  },
  {
    id: "enorme",
    label: "Enorme",
    description: "45 × 32 hexágonos (continente / campanha épica)",
    cols: 45,
    rows: 32,
  },
];

export type HexcrawlTool =
  | "select"
  | "brush"
  | "bucket"
  | "landmark"
  | "token"
  | "road"
  | "river"
  | "zone"
  | "fog"
  | "pan";

export const MIN_HEX_COLS = 4;
export const MAX_HEX_COLS = 80;
export const MIN_HEX_ROWS = 4;
export const MAX_HEX_ROWS = 80;

export function generateHexEntityId(
  prefix: "hexmap" | "marker" | "zone" | "link",
): string {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${suffix}`;
}

export function isHexCellCoveredByFog(
  map: Pick<HexcrawlMap, "fogDefaultCovered" | "fogOverrides">,
  key: string,
): boolean {
  const override = map.fogOverrides[key];
  if (override !== undefined) return override;
  return map.fogDefaultCovered;
}

export function hasHexCellContent(cell?: HexCellData): boolean {
  if (!cell) return false;
  return Boolean(
    cell.title?.trim() ||
      cell.notes?.trim() ||
      (cell.links && cell.links.length > 0),
  );
}

export function getMarkerIconSrc(
  marker: Pick<HexMarker, "kind" | "iconId">,
): string {
  if (marker.kind === "landmark") {
    return (
      HEX_LANDMARK_MAP[marker.iconId as HexLandmarkId]?.imageSrc ??
      "/pontos-referencia/cidade.webp"
    );
  }
  return (
    HEX_TOKEN_MAP[marker.iconId as HexTokenId]?.imageSrc ??
    "/token-mapa/pin.webp"
  );
}

export function getMarkerDefaultLabel(
  kind: HexMarkerKind,
  iconId: HexLandmarkId | HexTokenId,
): string {
  if (kind === "landmark") {
    return HEX_LANDMARK_MAP[iconId as HexLandmarkId]?.label ?? "Ponto";
  }
  return HEX_TOKEN_MAP[iconId as HexTokenId]?.label ?? "Token";
}
