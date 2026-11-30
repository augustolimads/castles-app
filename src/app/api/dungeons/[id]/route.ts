import { getServerUser } from "@/lib/firebase/server-auth";
import {
  deleteDungeon,
  getDungeonById,
  upsertDungeon,
} from "@/modules/dungeon/data/repository";
import type { DungeonMap } from "@/modules/dungeon/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await getServerUser(request);
    const result = await getDungeonById(id, user);

    if (!result) {
      return Response.json({ error: "Mapa não encontrado" }, { status: 404 });
    }

    return Response.json(result);
  } catch (error) {
    console.error("[api/dungeons/[id]][GET]", error);
    return Response.json({ error: "Falha ao carregar mapa" }, { status: 500 });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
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

    const result = await upsertDungeon(user, { ...body, id });
    if (result.forbidden) {
      return Response.json(
        { error: "Apenas o autor pode editar este mapa." },
        { status: 403 },
      );
    }

    return Response.json(result.map);
  } catch (error) {
    console.error("[api/dungeons/[id]][PUT]", error);
    return Response.json({ error: "Falha ao salvar mapa" }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ error: "Não autenticado" }, { status: 401 });
    }

    const result = await deleteDungeon(user, id);
    if (result.forbidden) {
      return Response.json(
        { error: "Apenas o autor pode excluir este mapa." },
        { status: 403 },
      );
    }

    if (!result.deleted) {
      return Response.json({ error: "Mapa não encontrado" }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("[api/dungeons/[id]][DELETE]", error);
    return Response.json({ error: "Falha ao excluir mapa" }, { status: 500 });
  }
}
