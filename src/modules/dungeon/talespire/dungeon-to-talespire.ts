import { cellKey, type DividerKind, type DungeonMap } from "../domain/types";
import {
  CLASSIC_STONE_DUNGEON_PRESET,
  type DungeonTalespirePreset,
  resolvePresetWithOverrides,
  type TaleSpireAssetRole,
  type TaleSpireTileSetAssets,
} from "./talespire-presets";
import {
  encodeTaleSpireSlab,
  TALESPIRE_SLAB_MAX_BYTES,
  type TaleSpireAssetPlacement,
} from "./talespire-slab-codec";

export type SecretDoorExportMode = "wall" | "door";

/**
 * Escala de conversão:
 * - 2 (Padrão 10ft): cada quadrado do /dungeon = 2×2 tiles caminháveis no TaleSpire (10ft × 10ft)
 * - 1 (Compacto 5ft): cada quadrado do /dungeon = 1×1 tile caminhável (útil em mapas gigantes)
 */
export type TaleSpireGridScale = 1 | 2;

export interface DungeonToTaleSpireOptions {
  /** Tileset/preset base (padrão: Dungeon Cellar) */
  preset?: DungeonTalespirePreset;
  /** Sobrescritas opcionais de UUIDs por papel */
  assetOverrides?: Partial<TaleSpireTileSetAssets>;
  /** Escala de piso caminhável por quadrado do /dungeon (padrão: 2 = 10ft) */
  scale?: TaleSpireGridScale;
  /** Incluir salas/elementos marcados como "Só Mestre" (padrão: false) */
  includeGmOnly?: boolean;
  /** Como exportar portas secretas: parede sólida (padrão) ou porta normal */
  secretDoorMode?: SecretDoorExportMode;
}

export interface DungeonToTaleSpireResult {
  slab: string;
  slabBytes: number;
  maxBytes: number;
  exceedsLimit: boolean;
  pieceCount: number;
  widthTiles: number;
  heightTiles: number;
  scale: TaleSpireGridScale;
  countsByRole: Record<TaleSpireAssetRole, number>;
  placements: TaleSpireAssetPlacement[];
}

type SemanticTile =
  | "empty"
  | "floor"
  | "wall"
  | "junction"
  | "door-h"
  | "door-v";

type EdgeSide = "N" | "S" | "W" | "E";
type VertexKey = "NW" | "NE" | "SW" | "SE";

interface CandidateShape {
  kind: "wall" | "corner";
  rotation: number;
  edges: EdgeSide[];
}

/**
 * Formas 1×1 do tileset TaleSpire com suas arestas físicas de pedra verificadas:
 * - WALL:   rot 0 = N, rot 90 = W, rot 180 = S, rot 270 = E
 * - CORNER: rot 0 = N+W, rot 90 = W+S, rot 180 = S+E, rot 270 = E+N
 */
const WALL_SHAPES: CandidateShape[] = [
  { kind: "wall", rotation: 0, edges: ["N"] },
  { kind: "wall", rotation: 90, edges: ["W"] },
  { kind: "wall", rotation: 180, edges: ["S"] },
  { kind: "wall", rotation: 270, edges: ["E"] },
  { kind: "corner", rotation: 0, edges: ["N", "W"] },
  { kind: "corner", rotation: 90, edges: ["W", "S"] },
  { kind: "corner", rotation: 180, edges: ["S", "E"] },
  { kind: "corner", rotation: 270, edges: ["E", "N"] },
];

function hashFloorRotation(gx: number, gz: number): number {
  const h = Math.imul(gx + 17, 73856093) ^ Math.imul(gz + 31, 19349663);
  return ((h >>> 0) % 4) * 90;
}

function isWalkable(tile: SemanticTile | undefined): boolean {
  return tile === "floor" || tile === "door-h" || tile === "door-v";
}

function isDoorTile(tile: SemanticTile | undefined): boolean {
  return tile === "door-h" || tile === "door-v";
}

function isWallLike(tile: SemanticTile | undefined): boolean {
  return (
    tile === "wall" ||
    tile === "junction" ||
    tile === "door-h" ||
    tile === "door-v"
  );
}

function edgeToRotation(edge: EdgeSide): number {
  switch (edge) {
    case "N":
      return 0;
    case "W":
      return 90;
    case "S":
      return 180;
    case "E":
      return 270;
  }
}

function vertexCoveredByEdges(v: VertexKey, edges: EdgeSide[]): boolean {
  switch (v) {
    case "NW":
      return edges.includes("N") || edges.includes("W");
    case "NE":
      return edges.includes("N") || edges.includes("E");
    case "SW":
      return edges.includes("S") || edges.includes("W");
    case "SE":
      return edges.includes("S") || edges.includes("E");
  }
}

/**
 * Determina o comportamento efetivo de uma divisória considerando gmOnly e secretDoorMode.
 */
function resolveEffectiveDivider(
  divider: DividerKind | undefined,
  gmOnly: boolean | undefined,
  includeGmOnly: boolean,
  secretDoorMode: SecretDoorExportMode,
  touchesVisibleFloor: boolean,
  separatesHiddenGmFloor: boolean,
): "none" | "wall" | "door" | "double-door" | "arch" {
  if (!divider) {
    if (separatesHiddenGmFloor && touchesVisibleFloor) {
      return "wall";
    }
    return "none";
  }

  // Porta secreta é tratada pela opção explícita antes do filtro genérico de gmOnly,
  // pois no /dungeon toda porta secreta já recebe gmOnly=true por padrão.
  if (divider === "secret-door") {
    return secretDoorMode === "door" ? "door" : "wall";
  }

  if (gmOnly && !includeGmOnly) {
    if (touchesVisibleFloor && separatesHiddenGmFloor) {
      return "wall";
    }
    return "none";
  }

  switch (divider) {
    case "wall":
    case "wall-thin":
    case "window":
      return "wall";
    case "door":
    case "locked-door":
      return "door";
    case "double-door":
      return "double-door";
    case "arch":
    case "bars":
    case "curtain":
      return "arch";
    default:
      return "wall";
  }
}

/**
 * Constrói a lista de peças 3D do TaleSpire a partir de um DungeonMap 2D.
 *
 * Geometria em grid inteiro sem clipping (stride = scale + 1):
 * - Quadrado primário (pr, pc) -> piso caminhável em [pc*stride+1 .. pc*stride+scale] × [pr*stride+1 .. pr*stride+scale]
 * - Divisória horizontal (2*pr, 2*pc+1) -> gz = pr*stride, gx em [pc*stride+1 .. pc*stride+scale]
 * - Divisória vertical (2*pr+1, 2*pc) -> gx = pc*stride, gz em [pr*stride+1 .. pr*stride+scale]
 * - Junção/Canto (2*pr, 2*pc) -> (pc*stride, pr*stride), resolvido por cobertura exata de vértices
 *   (cantos externos C0..C3, quinas côncavas com piso + coluna de pedra, e junções em T/X sem vãos).
 */
export function buildTaleSpirePlacementsFromDungeon(
  map: DungeonMap,
  options?: DungeonToTaleSpireOptions,
): {
  placements: TaleSpireAssetPlacement[];
  widthTiles: number;
  heightTiles: number;
  countsByRole: Record<TaleSpireAssetRole, number>;
  scale: TaleSpireGridScale;
} {
  const scale: TaleSpireGridScale = options?.scale ?? 2;
  const stride = scale + 1;
  const includeGmOnly = options?.includeGmOnly ?? false;
  const secretDoorMode: SecretDoorExportMode =
    options?.secretDoorMode ?? "wall";

  const preset = resolvePresetWithOverrides(
    options?.preset ?? CLASSIC_STONE_DUNGEON_PRESET,
    options?.assetOverrides,
  );

  const gridW = map.width * stride + 1;
  const gridH = map.height * stride + 1;
  const grid: SemanticTile[] = new Array(gridW * gridH).fill("empty");
  /** Aresta física de pedra de cada segmento reto (parede/porta) já definido */
  const segEdge: Array<EdgeSide | null> = new Array(gridW * gridH).fill(null);

  const getTile = (gx: number, gz: number): SemanticTile => {
    if (gx < 0 || gz < 0 || gx >= gridW || gz >= gridH) return "empty";
    return grid[gz * gridW + gx];
  };
  const setTile = (gx: number, gz: number, val: SemanticTile) => {
    if (gx < 0 || gz < 0 || gx >= gridW || gz >= gridH) return;
    grid[gz * gridW + gx] = val;
  };
  const getEdge = (gx: number, gz: number): EdgeSide | null => {
    if (gx < 0 || gz < 0 || gx >= gridW || gz >= gridH) return null;
    return segEdge[gz * gridW + gx];
  };
  const setEdge = (gx: number, gz: number, edge: EdgeSide) => {
    if (gx < 0 || gz < 0 || gx >= gridW || gz >= gridH) return;
    segEdge[gz * gridW + gx] = edge;
  };

  const isRoomLevelGmHidden = (pr: number, pc: number): boolean => {
    if (pr < 0 || pc < 0 || pr >= map.height || pc >= map.width) return false;
    const cell = map.cells[cellKey(pr * 2 + 1, pc * 2 + 1)];
    if (!cell?.floor || !cell.gmOnly || includeGmOnly) return false;
    // Se a célula possui apenas um marcador de Mestre (texto, token ou baú) dentro
    // de uma sala pública (vizinho ortogonal sem parede é piso público), mantemos
    // o chão para não abrir um buraco no meio da sala no TaleSpire.
    if (cell.text || cell.token || cell.structure) {
      const dirs = [
        { dr: -1, dc: 0, er: -1, ec: 0 },
        { dr: 1, dc: 0, er: 1, ec: 0 },
        { dr: 0, dc: -1, er: 0, ec: -1 },
        { dr: 0, dc: 1, er: 0, ec: 1 },
      ];
      for (const { dr, dc, er, ec } of dirs) {
        const nr = pr + dr;
        const nc = pc + dc;
        if (nr < 0 || nc < 0 || nr >= map.height || nc >= map.width) continue;
        const div = map.cells[cellKey(pr * 2 + 1 + er, pc * 2 + 1 + ec)];
        if (div?.divider) continue;
        const neighbor = map.cells[cellKey(nr * 2 + 1, nc * 2 + 1)];
        if (neighbor?.floor && !neighbor.gmOnly) {
          return false;
        }
      }
    }
    return true;
  };

  const hasVisibleFloor = (pr: number, pc: number): boolean => {
    if (pr < 0 || pc < 0 || pr >= map.height || pc >= map.width) return false;
    const cell = map.cells[cellKey(pr * 2 + 1, pc * 2 + 1)];
    if (!cell?.floor) return false;
    if (isRoomLevelGmHidden(pr, pc)) return false;
    return true;
  };

  const hasHiddenGmFloor = (pr: number, pc: number): boolean => {
    return isRoomLevelGmHidden(pr, pc);
  };

  const extraPillars: Array<{ x: number; z: number }> = [];

  // 1. Preenche quadrados primários (pisos + pilares internos)
  for (let pr = 0; pr < map.height; pr++) {
    for (let pc = 0; pc < map.width; pc++) {
      if (!hasVisibleFloor(pr, pc)) continue;
      const baseX = pc * stride + 1;
      const baseZ = pr * stride + 1;
      for (let dz = 0; dz < scale; dz++) {
        for (let dx = 0; dx < scale; dx++) {
          setTile(baseX + dx, baseZ + dz, "floor");
        }
      }

      const cell = map.cells[cellKey(pr * 2 + 1, pc * 2 + 1)];
      if (
        cell?.structure?.kind === "pillar-round" ||
        cell?.structure?.kind === "pillar-square"
      ) {
        const centerOffset = (scale - 1) / 2;
        extraPillars.push({
          x: baseX + centerOffset,
          z: baseZ + centerOffset,
        });
      }
    }
  }

  // Pré-calcula divisórias efetivas para posicionar portas simples longe de cantos externos em T
  type EffectiveDiv = "none" | "wall" | "door" | "double-door" | "arch";
  const hDivs: EffectiveDiv[][] = [];
  for (let pr = 0; pr <= map.height; pr++) {
    const row: EffectiveDiv[] = [];
    for (let pc = 0; pc < map.width; pc++) {
      const divCell = map.cells[cellKey(pr * 2, pc * 2 + 1)];
      const upVis = hasVisibleFloor(pr - 1, pc);
      const downVis = hasVisibleFloor(pr, pc);
      const upHidden = hasHiddenGmFloor(pr - 1, pc);
      const downHidden = hasHiddenGmFloor(pr, pc);
      row.push(
        resolveEffectiveDivider(
          divCell?.divider,
          divCell?.gmOnly,
          includeGmOnly,
          secretDoorMode,
          upVis || downVis,
          (upVis && downHidden) || (downVis && upHidden),
        ),
      );
    }
    hDivs.push(row);
  }

  const vDivs: EffectiveDiv[][] = [];
  for (let pr = 0; pr < map.height; pr++) {
    const row: EffectiveDiv[] = [];
    for (let pc = 0; pc <= map.width; pc++) {
      const divCell = map.cells[cellKey(pr * 2 + 1, pc * 2)];
      const leftVis = hasVisibleFloor(pr, pc - 1);
      const rightVis = hasVisibleFloor(pr, pc);
      const leftHidden = hasHiddenGmFloor(pr, pc - 1);
      const rightHidden = hasHiddenGmFloor(pr, pc);
      row.push(
        resolveEffectiveDivider(
          divCell?.divider,
          divCell?.gmOnly,
          includeGmOnly,
          secretDoorMode,
          leftVis || rightVis,
          (leftVis && rightHidden) || (rightVis && leftHidden),
        ),
      );
    }
    vDivs.push(row);
  }

  const hasSolidH = (pr: number, pc: number) =>
    pr >= 0 &&
    pr <= map.height &&
    pc >= 0 &&
    pc < map.width &&
    hDivs[pr][pc] !== "none" &&
    hDivs[pr][pc] !== "arch";
  const hasSolidV = (pr: number, pc: number) =>
    pr >= 0 &&
    pr < map.height &&
    pc >= 0 &&
    pc <= map.width &&
    vDivs[pr][pc] !== "none" &&
    vDivs[pr][pc] !== "arch";

  // 2. Processa divisórias horizontais (r par, c ímpar)
  for (let pr = 0; pr <= map.height; pr++) {
    for (let pc = 0; pc < map.width; pc++) {
      const effective = hDivs[pr][pc];
      const upVis = hasVisibleFloor(pr - 1, pc);
      const downVis = hasVisibleFloor(pr, pc);
      const gz = pr * stride;
      const baseX = pc * stride + 1;
      // Parede sul de sala usa aresta S (rot 180); parede norte ou divisória interna usa aresta N (rot 0)
      const hEdge: EdgeSide = upVis && !downVis ? "S" : "N";

      if (effective === "none") {
        if (upVis && downVis) {
          for (let dx = 0; dx < scale; dx++) {
            setTile(baseX + dx, gz, "floor");
          }
        }
      } else if (effective === "wall") {
        for (let dx = 0; dx < scale; dx++) {
          setTile(baseX + dx, gz, "wall");
          setEdge(baseX + dx, gz, hEdge);
        }
      } else if (effective === "door") {
        // Evita colar a folha da porta em um canto T externo quando o outro lado é mais livre
        let doorIdx = 0;
        if (scale === 2) {
          const leftPerp =
            (hasSolidV(pr - 1, pc) ? 1 : 0) + (hasSolidV(pr, pc) ? 1 : 0);
          const rightPerp =
            (hasSolidV(pr - 1, pc + 1) ? 1 : 0) +
            (hasSolidV(pr, pc + 1) ? 1 : 0);
          if (leftPerp > rightPerp) {
            doorIdx = 1;
          }
        }
        for (let dx = 0; dx < scale; dx++) {
          setTile(baseX + dx, gz, dx === doorIdx ? "door-h" : "wall");
          setEdge(baseX + dx, gz, hEdge);
        }
      } else if (effective === "double-door") {
        for (let dx = 0; dx < scale; dx++) {
          setTile(baseX + dx, gz, "door-h");
          setEdge(baseX + dx, gz, hEdge);
        }
      } else if (effective === "arch") {
        for (let dx = 0; dx < scale; dx++) {
          setTile(baseX + dx, gz, "floor");
        }
        extraPillars.push({ x: baseX - 0.5, z: gz });
        extraPillars.push({ x: baseX + scale - 0.5, z: gz });
      }
    }
  }

  // 3. Processa divisórias verticais (r ímpar, c par)
  for (let pr = 0; pr < map.height; pr++) {
    for (let pc = 0; pc <= map.width; pc++) {
      const effective = vDivs[pr][pc];
      const leftVis = hasVisibleFloor(pr, pc - 1);
      const rightVis = hasVisibleFloor(pr, pc);
      const gx = pc * stride;
      const baseZ = pr * stride + 1;
      // Parede leste de sala usa aresta E (rot 270); parede oeste ou divisória interna usa aresta W (rot 90)
      const vEdge: EdgeSide = leftVis && !rightVis ? "E" : "W";

      if (effective === "none") {
        if (leftVis && rightVis) {
          for (let dz = 0; dz < scale; dz++) {
            setTile(gx, baseZ + dz, "floor");
          }
        }
      } else if (effective === "wall") {
        for (let dz = 0; dz < scale; dz++) {
          setTile(gx, baseZ + dz, "wall");
          setEdge(gx, baseZ + dz, vEdge);
        }
      } else if (effective === "door") {
        // Evita colar a folha da porta em um canto T externo quando o outro lado é mais livre
        let doorIdx = 0;
        if (scale === 2) {
          const topPerp =
            (hasSolidH(pr, pc - 1) ? 1 : 0) + (hasSolidH(pr, pc) ? 1 : 0);
          const botPerp =
            (hasSolidH(pr + 1, pc - 1) ? 1 : 0) +
            (hasSolidH(pr + 1, pc) ? 1 : 0);
          if (topPerp > botPerp) {
            doorIdx = 1;
          }
        }
        for (let dz = 0; dz < scale; dz++) {
          setTile(gx, baseZ + dz, dz === doorIdx ? "door-v" : "wall");
          setEdge(gx, baseZ + dz, vEdge);
        }
      } else if (effective === "double-door") {
        for (let dz = 0; dz < scale; dz++) {
          setTile(gx, baseZ + dz, "door-v");
          setEdge(gx, baseZ + dz, vEdge);
        }
      } else if (effective === "arch") {
        for (let dz = 0; dz < scale; dz++) {
          setTile(gx, baseZ + dz, "floor");
        }
        extraPillars.push({ x: gx, z: baseZ - 0.5 });
        extraPillars.push({ x: gx, z: baseZ + scale - 0.5 });
      }
    }
  }

  // 4. Classifica junções/cantos (r par, c par)
  for (let pr = 0; pr <= map.height; pr++) {
    for (let pc = 0; pc <= map.width; pc++) {
      const gx = pc * stride;
      const gz = pr * stride;

      const tN = getTile(gx, gz - 1);
      const tS = getTile(gx, gz + 1);
      const tW = getTile(gx - 1, gz);
      const tE = getTile(gx + 1, gz);

      const hasWallOrDoorAdj =
        isWallLike(tN) || isWallLike(tS) || isWallLike(tW) || isWallLike(tE);

      if (hasWallOrDoorAdj) {
        setTile(gx, gz, "junction");
      } else {
        // Canto no interior de uma sala aberta: preenche com piso contínuo
        const floorCount =
          (tN === "floor" ? 1 : 0) +
          (tS === "floor" ? 1 : 0) +
          (tW === "floor" ? 1 : 0) +
          (tE === "floor" ? 1 : 0);
        if (floorCount >= 2) {
          setTile(gx, gz, "floor");
        }
      }
    }
  }

  // 5. Emite placements com orientação exata verificada no TaleSpire
  const placements: TaleSpireAssetPlacement[] = [];
  const countsByRole: Record<TaleSpireAssetRole, number> = {
    floor: 0,
    wall: 0,
    corner: 0,
    door: 0,
    doorJamb: 0,
    pillar: 0,
  };

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  const pushAsset = (
    role: TaleSpireAssetRole,
    x: number,
    z: number,
    rotation: number,
  ) => {
    const rotOffset = preset.rotationOffsets?.[role] ?? 0;
    const finalRotation = (((rotation + rotOffset) % 360) + 360) % 360;
    placements.push({
      uuid: preset.assets[role],
      x,
      y: preset.elevations[role],
      z,
      rotation: finalRotation,
    });
    countsByRole[role] += 1;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };

  for (let gz = 0; gz < gridH; gz++) {
    for (let gx = 0; gx < gridW; gx++) {
      const tile = getTile(gx, gz);
      if (tile === "empty") continue;

      if (tile === "floor") {
        const rot = preset.randomizeFloorRotation
          ? hashFloorRotation(gx, gz)
          : 0;
        pushAsset("floor", gx, gz, rot);
        continue;
      }

      if (tile === "door-h" || tile === "door-v") {
        pushAsset("floor", gx, gz, 0);
        pushAsset("door", gx, gz, tile === "door-h" ? 0 : 90);
        continue;
      }

      if (tile === "wall") {
        const edge = getEdge(gx, gz) ?? "N";
        const rot = edgeToRotation(edge);
        const isHorizontal = edge === "N" || edge === "S";
        const adjDoorSameAxis = isHorizontal
          ? isDoorTile(getTile(gx - 1, gz)) || isDoorTile(getTile(gx + 1, gz))
          : isDoorTile(getTile(gx, gz - 1)) || isDoorTile(getTile(gx, gz + 1));
        pushAsset(adjDoorSameAxis ? "doorJamb" : "wall", gx, gz, rot);
        continue;
      }

      // tile === "junction": resolve por cobertura exata dos vértices das arestas vizinhas
      const eN = getEdge(gx, gz - 1);
      const eS = getEdge(gx, gz + 1);
      const eW = getEdge(gx - 1, gz);
      const eE = getEdge(gx + 1, gz);

      const fN = isWalkable(getTile(gx, gz - 1));
      const fS = isWalkable(getTile(gx, gz + 1));
      const fW = isWalkable(getTile(gx - 1, gz));
      const fE = isWalkable(getTile(gx + 1, gz));

      const dN = isDoorTile(getTile(gx, gz - 1));
      const dS = isDoorTile(getTile(gx, gz + 1));
      const dW = isDoorTile(getTile(gx - 1, gz));
      const dE = isDoorTile(getTile(gx + 1, gz));

      // Coleta os vértices exatos onde as paredes vizinhas encostam neste tile 1×1
      const requiredVertices = new Set<VertexKey>();
      if (eN === "W") requiredVertices.add("NW");
      if (eN === "E") requiredVertices.add("NE");
      if (eS === "W") requiredVertices.add("SW");
      if (eS === "E") requiredVertices.add("SE");
      if (eW === "N") requiredVertices.add("NW");
      if (eW === "S") requiredVertices.add("SW");
      if (eE === "N") requiredVertices.add("NE");
      if (eE === "S") requiredVertices.add("SE");

      const hasHorizontalNeighbor = Boolean(eW || eE);
      const hasVerticalNeighbor = Boolean(eN || eS);

      // A) Quina interna côncava: exatamente 1 parede/porta vertical + 1 horizontal que já se encontram
      //    no mesmo vértice externo do tile, deixando o tile em si como piso caminhável + coluna na quina!
      if (
        requiredVertices.size === 1 &&
        hasHorizontalNeighbor &&
        hasVerticalNeighbor
      ) {
        const onlyVertex = Array.from(requiredVertices)[0];
        const hasInteriorFloor =
          (onlyVertex === "NW" && (fS || fE)) ||
          (onlyVertex === "NE" && (fS || fW)) ||
          (onlyVertex === "SW" && (fN || fE)) ||
          (onlyVertex === "SE" && (fN || fW));

        if (hasInteriorFloor) {
          const rot = preset.randomizeFloorRotation
            ? hashFloorRotation(gx, gz)
            : 0;
          pushAsset("floor", gx, gz, rot);
          const px = onlyVertex === "NE" || onlyVertex === "SE" ? gx + 0.5 : gx;
          const pz = onlyVertex === "SW" || onlyVertex === "SE" ? gz + 0.5 : gz;
          pushAsset("pillar", px, pz, 0);
          continue;
        }
      }

      // B) Arestas obrigatórias quando uma parede reta atravessa continuamente a junção
      const mandatoryEdges = new Set<EdgeSide>();
      if (eW === "N" && eE === "N") mandatoryEdges.add("N");
      if (eW === "S" && eE === "S") mandatoryEdges.add("S");
      if (eN === "W" && eS === "W") mandatoryEdges.add("W");
      if (eN === "E" && eS === "E") mandatoryEdges.add("E");

      // Preferência por arestas já usadas pelos vizinhos (desempate entre cantos opostos)
      const edgeVotes: Record<EdgeSide, number> = { N: 0, S: 0, W: 0, E: 0 };
      if (eW) edgeVotes[eW] += 1;
      if (eE) edgeVotes[eE] += 1;
      if (eN) edgeVotes[eN] += 1;
      if (eS) edgeVotes[eS] += 1;

      const verticesList = Array.from(requiredVertices);
      let bestShape: CandidateShape | null = null;
      let bestScore = Number.NEGATIVE_INFINITY;

      for (const shape of WALL_SHAPES) {
        let valid = true;
        for (const mEdge of mandatoryEdges) {
          if (!shape.edges.includes(mEdge)) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;

        for (const v of verticesList) {
          if (!vertexCoveredByEdges(v, shape.edges)) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;

        // Prefere parede simples (1 aresta) sobre canto (2 arestas) quando já cobre tudo sem vãos,
        // e desempatando pelo alinhamento com as arestas dos vizinhos.
        const voteSum = shape.edges.reduce((acc, e) => acc + edgeVotes[e], 0);
        const simplicityBonus = shape.kind === "wall" ? 10 : 0;
        const score = simplicityBonus + voteSum * 3;
        if (score > bestScore) {
          bestScore = score;
          bestShape = shape;
        }
      }

      if (bestShape) {
        if (bestShape.kind === "corner") {
          pushAsset("corner", gx, gz, bestShape.rotation);
        } else {
          const singleEdge = bestShape.edges[0];
          const isHorizontal = singleEdge === "N" || singleEdge === "S";
          const adjDoorSameAxis = isHorizontal ? dW || dE : dN || dS;
          pushAsset(
            adjDoorSameAxis ? "doorJamb" : "wall",
            gx,
            gz,
            bestShape.rotation,
          );
        }
      } else {
        // Caso raro: interseção com 3+ arestas incompatíveis (ex.: ponta de parede fina de 1 quadrado)
        // Combina canto principal + parede complementar para garantir vedação completa
        const primaryEdge: EdgeSide = eW ?? eE ?? (fN && !fS ? "S" : "N");
        const secondaryEdge: EdgeSide = eN ?? eS ?? (fW && !fE ? "E" : "W");
        pushAsset("wall", gx, gz, edgeToRotation(primaryEdge));
        pushAsset("wall", gx, gz, edgeToRotation(secondaryEdge));
      }
    }
  }

  // 6. Pilares internos e detalhes laterais de arcos
  for (const pillar of extraPillars) {
    pushAsset("pillar", pillar.x, pillar.z, 0);
  }

  const widthTiles = placements.length > 0 ? Math.ceil(maxX - minX) + 1 : 0;
  const heightTiles = placements.length > 0 ? Math.ceil(maxZ - minZ) + 1 : 0;

  return {
    placements,
    widthTiles,
    heightTiles,
    countsByRole,
    scale,
  };
}

/**
 * Converte um DungeonMap em uma string TaleSpire Slab v2 pronta para Ctrl+V.
 */
export async function exportDungeonToTaleSpireSlab(
  map: DungeonMap,
  options?: DungeonToTaleSpireOptions,
): Promise<DungeonToTaleSpireResult> {
  const built = buildTaleSpirePlacementsFromDungeon(map, options);

  if (built.placements.length === 0) {
    return {
      slab: "",
      slabBytes: 0,
      maxBytes: TALESPIRE_SLAB_MAX_BYTES,
      exceedsLimit: false,
      pieceCount: 0,
      widthTiles: 0,
      heightTiles: 0,
      scale: built.scale,
      countsByRole: built.countsByRole,
      placements: [],
    };
  }

  const slab = await encodeTaleSpireSlab(built.placements, {
    normalizeOrigin: true,
  });
  const slabBytes = slab.length;

  return {
    slab,
    slabBytes,
    maxBytes: TALESPIRE_SLAB_MAX_BYTES,
    exceedsLimit: slabBytes > TALESPIRE_SLAB_MAX_BYTES,
    pieceCount: built.placements.length,
    widthTiles: built.widthTiles,
    heightTiles: built.heightTiles,
    scale: built.scale,
    countsByRole: built.countsByRole,
    placements: built.placements,
  };
}
