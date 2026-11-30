import { getServerUser } from "@/lib/firebase/server-auth";
import {
  listUserDungeons,
  upsertDungeon,
} from "@/modules/dungeon/data/repository";
import type { DungeonMap } from "@/modules/dungeon/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ maps: [] });
    }

    const maps = await listUserDungeons(user.uid);
    return Response.json({ maps });
  } catch (error) {
    console.error("[api/dungeons][GET]", error);
    return Response.json({ error: "Falha ao carregar mapas" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ error: "Não autenticado" }, { status: 401 });
    }

    let body: Partial<DungeonMap>;
    try {
      body = (await request.json()) as Partial<DungeonMap>;
    } catch {
      return Response.json({ error: "JSON inválido" }, { status: 400 });
    }

    const result = await upsertDungeon(user, body);
    if (result.forbidden) {
      return Response.json(
        { error: "Apenas o autor pode editar este mapa." },
        { status: 403 },
      );
    }

    return Response.json(result.map, { status: 201 });
  } catch (error) {
    console.error("[api/dungeons][POST]", error);
    return Response.json({ error: "Falha ao criar mapa" }, { status: 500 });
  }
}
