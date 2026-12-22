import { revalidateTag } from "next/cache";
import { getServerUser } from "@/lib/firebase/server-auth";
import { importItemsBatch } from "@/modules/compendium-v2/data/repository";
import {
  MAX_ITEMS_PER_API_BATCH,
  parseItemImportJson,
} from "@/modules/compendium-v2/domain/item-import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    let body: {
      items?: unknown;
      targetScope?: "global" | "user";
    };

    try {
      body = (await request.json()) as {
        items?: unknown;
        targetScope?: "global" | "user";
      };
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = parseItemImportJson(body.items ?? body);
    if (!parsed.ok) {
      return Response.json(
        {
          error: parsed.errors[0]?.message ?? "Payload de itens inválido.",
          errors: parsed.errors.slice(0, 20),
        },
        { status: 400 },
      );
    }

    if (parsed.items.length > MAX_ITEMS_PER_API_BATCH) {
      return Response.json(
        {
          error: `Cada requisição pode enviar no máximo ${MAX_ITEMS_PER_API_BATCH} itens. Divida em lotes menores.`,
        },
        { status: 400 },
      );
    }

    const result = await importItemsBatch(user, parsed.items, {
      targetScope: body.targetScope,
    });

    if (result.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("[compendium-v2/import-itens][POST]", error);
    return Response.json(
      { error: "Falha ao importar lote de itens." },
      { status: 500 },
    );
  }
}
