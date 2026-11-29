import { revalidateTag } from "next/cache";
import { getServerUser } from "@/lib/firebase/server-auth";
import {
  deleteCompendiumEntry,
  getCompendiumEntryDetail,
  toggleEntityListTag,
  updateCompendiumEntry,
} from "@/modules/compendium-v2/data/repository";
import type { CompendiumUpsertInput } from "@/modules/compendium-v2/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await getServerUser(request);

    const detail = await getCompendiumEntryDetail(user?.uid ?? null, id);

    if (!detail) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    return Response.json(detail);
  } catch (error) {
    console.error("[compendium-v2][GET by id]", error);
    return Response.json(
      { error: "Failed to load compendium item" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await getServerUser(request);

    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    let body: Partial<CompendiumUpsertInput> & {
      toggleListTag?: { tag: string; include: boolean };
    };

    try {
      body = (await request.json()) as typeof body;
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (body.toggleListTag?.tag) {
      const updated = await toggleEntityListTag(
        user,
        id,
        body.toggleListTag.tag,
        Boolean(body.toggleListTag.include),
      );

      if (!updated) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (updated.scope === "global") {
        revalidateTag("compendium:global", "max");
      } else {
        revalidateTag(`compendium:user:${user.uid}`, "max");
      }

      return Response.json(updated);
    }

    const updated = await updateCompendiumEntry(user, id, body);

    if (!updated) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    if (updated.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json(updated);
  } catch (error) {
    console.error("[compendium-v2][PATCH]", error);
    return Response.json(
      { error: "Failed to update compendium item" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await getServerUser(request);

    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    const result = await deleteCompendiumEntry(user, id);

    if (result.forbidden) {
      return Response.json(
        { error: "Apenas administradores podem excluir itens globais." },
        { status: 403 },
      );
    }

    if (!result.deleted) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    if (result.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json({
      success: true,
      restoredOriginal: result.restoredOriginal,
    });
  } catch (error) {
    console.error("[compendium-v2][DELETE]", error);
    return Response.json(
      { error: "Failed to delete compendium item" },
      { status: 500 },
    );
  }
}
