/**
 * Codificador e decodificador nativo do formato TaleSpire Slab v2.
 *
 * Estrutura binária (little-endian, compactada em Gzip + Base64):
 * - Header (10 bytes):
 *   - 0..3: uint32LE magic (0xD1CEFACE)
 *   - 4..5: uint16LE version (2)
 *   - 6..7: uint16LE assetCount (quantidade de UUIDs distintos)
 *   - 8..9: uint16LE creatureCount (0)
 * - Asset Layouts (assetCount × 20 bytes):
 *   - 0..15: GUID .NET (mixed-endian: d1 u32LE, d2 u16LE, d3 u16LE, d4 2B BE, d5 6B BE)
 *   - 16..17: uint16LE instanceCount
 *   - 18..19: uint16LE reserved (0)
 * - Placements (sum(instanceCount) × 8 bytes):
 *   - uint64LE empacotado em bits:
 *     - bits  0..17 (18 bits): Math.round(x * 100)  [0 .. 2621.43]
 *     - bits 18..35 (18 bits): Math.round(y * 100)  [0 .. 2621.43] (altura vertical)
 *     - bits 36..53 (18 bits): Math.round(z * 100)  [0 .. 2621.43]
 *     - bits 54..58 ( 5 bits): Math.round(rot / 15) [0 .. 23] (incrementos de 15°)
 */

export const TALESPIRE_SLAB_MAGIC = 0xd1ceface;
export const TALESPIRE_SLAB_VERSION = 2;
/** Limite prático do clipboard de Slab no TaleSpire (~30 KB) */
export const TALESPIRE_SLAB_MAX_BYTES = 30_720;

const MAX_COORD_FIXED = 0x3ffff; // 262_143 -> 2621.43 tiles
const MAX_INSTANCES_PER_LAYOUT = 0xffff;

export interface TaleSpirePlacement {
  /** Posição X em tiles do TaleSpire (1 tile = 5ft) */
  x: number;
  /** Elevação vertical Y em tiles */
  y: number;
  /** Posição Z (profundidade/linha 2D) em tiles */
  z: number;
  /** Rotação no eixo vertical em graus (múltiplo de 15°, ex.: 0, 90, 180, 270) */
  rotation: number;
}

export interface TaleSpireAssetPlacement extends TaleSpirePlacement {
  uuid: string;
}

export interface DecodedTaleSpireAssetGroup {
  uuid: string;
  placements: TaleSpirePlacement[];
}

export interface DecodedTaleSpireSlab {
  version: number;
  creatureCount: number;
  assets: DecodedTaleSpireAssetGroup[];
  totalPieces: number;
}

export interface ExtractedSlabAssetSummary {
  uuid: string;
  count: number;
  minY: number;
  maxY: number;
  rotations: number[];
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(uuid: string): boolean {
  return UUID_REGEX.test(uuid.trim());
}

export function normalizeUuid(uuid: string): string {
  return uuid.trim().toLowerCase();
}

/**
 * Escreve um UUID padrão em formato GUID .NET (mixed-endian, 16 bytes).
 */
function writeDotNetGuid(
  view: DataView,
  bytes: Uint8Array,
  offset: number,
  uuid: string,
): void {
  const clean = normalizeUuid(uuid);
  if (!isValidUuid(clean)) {
    throw new Error(`UUID inválido para TaleSpire: "${uuid}"`);
  }
  const parts = clean.split("-");
  const d1 = Number.parseInt(parts[0], 16);
  const d2 = Number.parseInt(parts[1], 16);
  const d3 = Number.parseInt(parts[2], 16);

  view.setUint32(offset, d1, true);
  view.setUint16(offset + 4, d2, true);
  view.setUint16(offset + 6, d3, true);

  const tailHex = parts[3] + parts[4];
  for (let i = 0; i < 8; i++) {
    bytes[offset + 8 + i] = Number.parseInt(
      tailHex.slice(i * 2, i * 2 + 2),
      16,
    );
  }
}

/**
 * Lê um GUID .NET (mixed-endian, 16 bytes) para string UUID canônica.
 */
function readDotNetGuid(
  view: DataView,
  bytes: Uint8Array,
  offset: number,
): string {
  const d1 = view.getUint32(offset, true).toString(16).padStart(8, "0");
  const d2 = view
    .getUint16(offset + 4, true)
    .toString(16)
    .padStart(4, "0");
  const d3 = view
    .getUint16(offset + 6, true)
    .toString(16)
    .padStart(4, "0");

  let d4 = "";
  for (let i = 0; i < 2; i++) {
    d4 += bytes[offset + 8 + i].toString(16).padStart(2, "0");
  }
  let d5 = "";
  for (let i = 2; i < 8; i++) {
    d5 += bytes[offset + 8 + i].toString(16).padStart(2, "0");
  }
  return `${d1}-${d2}-${d3}-${d4}-${d5}`;
}

function writePackedPlacement(
  view: DataView,
  offset: number,
  p: TaleSpirePlacement,
): void {
  const xFixed = Math.max(0, Math.min(MAX_COORD_FIXED, Math.round(p.x * 100)));
  const yFixed = Math.max(0, Math.min(MAX_COORD_FIXED, Math.round(p.y * 100)));
  const zFixed = Math.max(0, Math.min(MAX_COORD_FIXED, Math.round(p.z * 100)));
  const rotNorm = ((Math.round(p.rotation / 15) % 24) + 24) % 24;

  // Empacotamento little-endian de 64 bits em dois uint32 (low: bits 0..31, high: bits 32..63)
  const low = (xFixed | ((yFixed & 0x3fff) << 18)) >>> 0;
  const high =
    (((yFixed >>> 14) & 0xf) |
      ((zFixed & 0x3ffff) << 4) |
      ((rotNorm & 0x1f) << 22)) >>>
    0;

  view.setUint32(offset, low, true);
  view.setUint32(offset + 4, high, true);
}

function readPackedPlacement(
  view: DataView,
  offset: number,
): TaleSpirePlacement {
  const low = view.getUint32(offset, true);
  const high = view.getUint32(offset + 4, true);

  const xFixed = low & 0x3ffff;
  const yFixed = ((low >>> 18) & 0x3fff) | ((high & 0xf) << 14);
  const zFixed = (high >>> 4) & 0x3ffff;
  const rotNorm = (high >>> 22) & 0x1f;

  return {
    x: xFixed / 100,
    y: yFixed / 100,
    z: zFixed / 100,
    rotation: rotNorm * 15,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, "");
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(cleaned, "base64"));
  }
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function gzipCompress(input: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") {
    throw new Error(
      "Seu navegador não suporta CompressionStream (Gzip) para gerar Slabs do TaleSpire.",
    );
  }
  const payload = new Uint8Array(input.byteLength);
  payload.set(input);
  // pipeThrough + Response.arrayBuffer consome leitura e escrita em paralelo,
  // evitando o deadlock de backpressure do CompressionStream em payloads grandes no browser.
  const compressedStream = new Blob([payload])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const buffer = await new Response(compressedStream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function gzipDecompress(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "Seu navegador não suporta DecompressionStream (Gzip) para ler Slabs do TaleSpire.",
    );
  }
  const payload = new Uint8Array(input.byteLength);
  payload.set(input);
  const decompressedStream = new Blob([payload])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const buffer = await new Response(decompressedStream).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Monta o buffer binário (descompactado) de um TaleSpire Slab v2.
 * Normaliza X e Z para começar em 0 (TaleSpire exige coordenadas >= 0).
 */
export function buildTaleSpireSlabBinary(
  placements: TaleSpireAssetPlacement[],
  options?: { normalizeOrigin?: boolean },
): Uint8Array {
  if (placements.length === 0) {
    throw new Error("Não há nenhuma peça para exportar no Slab.");
  }

  const normalizeOrigin = options?.normalizeOrigin !== false;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;

  for (const p of placements) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.z < minZ) minZ = p.z;
  }

  const shiftX = normalizeOrigin ? minX : minX < 0 ? minX : 0;
  const shiftY = minY < 0 ? minY : 0;
  const shiftZ = normalizeOrigin ? minZ : minZ < 0 ? minZ : 0;

  // Agrupa por UUID preservando ordem determinística e dividindo lotes > 65535
  const byUuid = new Map<string, TaleSpirePlacement[]>();
  for (const item of placements) {
    const uuid = normalizeUuid(item.uuid);
    const list = byUuid.get(uuid);
    const normalized: TaleSpirePlacement = {
      x: item.x - shiftX,
      y: item.y - shiftY,
      z: item.z - shiftZ,
      rotation: item.rotation,
    };
    if (list) {
      list.push(normalized);
    } else {
      byUuid.set(uuid, [normalized]);
    }
  }

  const layoutChunks: Array<{ uuid: string; items: TaleSpirePlacement[] }> = [];
  for (const [uuid, items] of byUuid.entries()) {
    for (let i = 0; i < items.length; i += MAX_INSTANCES_PER_LAYOUT) {
      layoutChunks.push({
        uuid,
        items: items.slice(i, i + MAX_INSTANCES_PER_LAYOUT),
      });
    }
  }

  const totalInstances = placements.length;
  const headerSize = 10;
  const layoutsSize = layoutChunks.length * 20;
  const placementsSize = totalInstances * 8;
  const totalBytes = headerSize + layoutsSize + placementsSize;

  const buffer = new ArrayBuffer(totalBytes);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Header
  view.setUint32(0, TALESPIRE_SLAB_MAGIC, true);
  view.setUint16(4, TALESPIRE_SLAB_VERSION, true);
  view.setUint16(6, layoutChunks.length, true);
  view.setUint16(8, 0, true); // creatureCount

  // Layouts
  let offset = headerSize;
  for (const chunk of layoutChunks) {
    writeDotNetGuid(view, bytes, offset, chunk.uuid);
    view.setUint16(offset + 16, chunk.items.length, true);
    view.setUint16(offset + 18, 0, true);
    offset += 20;
  }

  // Placements
  for (const chunk of layoutChunks) {
    for (const item of chunk.items) {
      writePackedPlacement(view, offset, item);
      offset += 8;
    }
  }

  return bytes;
}

/**
 * Codifica peças em uma string TaleSpire Slab v2 pronta para colar (Ctrl+V) no TaleSpire.
 */
export async function encodeTaleSpireSlab(
  placements: TaleSpireAssetPlacement[],
  options?: { normalizeOrigin?: boolean },
): Promise<string> {
  const binary = buildTaleSpireSlabBinary(placements, options);
  const compressed = await gzipCompress(binary);
  return bytesToBase64(compressed);
}

/**
 * Decodifica uma string TaleSpire Slab v2 (Base64 + Gzip) em grupos de assets e coordenadas.
 */
export async function decodeTaleSpireSlab(
  slabString: string,
): Promise<DecodedTaleSpireSlab> {
  const trimmed = slabString
    .trim()
    .replace(/^```[\w]*\s*|\s*```$/g, "")
    .trim();
  if (!trimmed) {
    throw new Error("Cole um código Slab do TaleSpire.");
  }

  let compressed: Uint8Array;
  try {
    compressed = base64ToBytes(trimmed);
  } catch {
    throw new Error("Código Base64 inválido.");
  }

  let binary: Uint8Array;
  try {
    binary = await gzipDecompress(compressed);
  } catch {
    throw new Error(
      "Não foi possível descompactar o Slab (formato Gzip inválido).",
    );
  }

  if (binary.byteLength < 10) {
    throw new Error("Slab truncado ou inválido.");
  }

  const view = new DataView(
    binary.buffer,
    binary.byteOffset,
    binary.byteLength,
  );
  const magic = view.getUint32(0, true);
  if (magic !== TALESPIRE_SLAB_MAGIC) {
    throw new Error(
      "Assinatura inválida: este texto não é um Slab do TaleSpire.",
    );
  }

  const version = view.getUint16(4, true);
  if (version !== 2) {
    throw new Error(
      `Versão de Slab não suportada (v${version}). Apenas Slab v2 é suportado.`,
    );
  }

  const assetCount = view.getUint16(6, true);
  const creatureCount = view.getUint16(8, true);

  let offset = 10;
  const headerMeta: Array<{ uuid: string; count: number }> = [];
  for (let i = 0; i < assetCount; i++) {
    if (offset + 20 > binary.byteLength) {
      throw new Error("Slab corrompido ao ler cabeçalho de assets.");
    }
    const uuid = readDotNetGuid(view, binary, offset);
    const count = view.getUint16(offset + 16, true);
    headerMeta.push({ uuid, count });
    offset += 20;
  }

  const assets: DecodedTaleSpireAssetGroup[] = [];
  let totalPieces = 0;

  for (const meta of headerMeta) {
    const placements: TaleSpirePlacement[] = [];
    for (let i = 0; i < meta.count; i++) {
      if (offset + 8 > binary.byteLength) {
        throw new Error("Slab corrompido ao ler coordenadas das peças.");
      }
      placements.push(readPackedPlacement(view, offset));
      offset += 8;
    }
    assets.push({ uuid: meta.uuid, placements });
    totalPieces += placements.length;
  }

  return { version, creatureCount, assets, totalPieces };
}

/**
 * Extrai o resumo de UUIDs únicos de um Slab de referência copiado do TaleSpire,
 * útil para inspecionar e trocar peças de um tileset/preset.
 */
export async function extractAssetUuidsFromSlab(
  slabString: string,
): Promise<ExtractedSlabAssetSummary[]> {
  const decoded = await decodeTaleSpireSlab(slabString);
  const grouped = new Map<
    string,
    { count: number; minY: number; maxY: number; rotations: Set<number> }
  >();

  for (const group of decoded.assets) {
    let acc = grouped.get(group.uuid);
    if (!acc) {
      acc = {
        count: 0,
        minY: Number.POSITIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
        rotations: new Set(),
      };
      grouped.set(group.uuid, acc);
    }
    for (const p of group.placements) {
      acc.count += 1;
      if (p.y < acc.minY) acc.minY = p.y;
      if (p.y > acc.maxY) acc.maxY = p.y;
      acc.rotations.add(p.rotation);
    }
  }

  return Array.from(grouped.entries())
    .map(([uuid, info]) => ({
      uuid,
      count: info.count,
      minY: Number.isFinite(info.minY) ? info.minY : 0,
      maxY: Number.isFinite(info.maxY) ? info.maxY : 0,
      rotations: Array.from(info.rotations).sort((a, b) => a - b),
    }))
    .sort((a, b) => b.count - a.count);
}
