import { revalidateTag } from "next/cache";
import { getServerUser } from "@/lib/firebase/server-auth";
import { importRacesBatch } from "@/modules/compendium-v2/data/repository";
import {
  MAX_RACES_PER_API_BATCH,
  parseRaceImportJson,
} from "@/modules/compendium-v2/domain/race-import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    let body: {
      races?: unknown;
      racas?: unknown;
      targetScope?: "global" | "user";
    };

    try {
      body = (await request.json()) as {
        races?: unknown;
        racas?: unknown;
        targetScope?: "global" | "user";
      };
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = parseRaceImportJson(body.races ?? body.racas ?? body);
    if (!parsed.ok) {
      return Response.json(
        {
          error: parsed.errors[0]?.message ?? "Payload de raças inválido.",
          errors: parsed.errors.slice(0, 20),
        },
        { status: 400 },
      );
    }

    if (parsed.races.length > MAX_RACES_PER_API_BATCH) {
      return Response.json(
        {
          error: `Cada requisição pode enviar no máximo ${MAX_RACES_PER_API_BATCH} raças. Divida em lotes menores.`,
        },
        { status: 400 },
      );
    }

    const result = await importRacesBatch(user, parsed.races, {
      targetScope: body.targetScope,
    });

    if (result.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("[compendium-v2/import-racas][POST]", error);
    return Response.json(
      { error: "Falha ao importar lote de raças." },
      { status: 500 },
    );
  }
}
