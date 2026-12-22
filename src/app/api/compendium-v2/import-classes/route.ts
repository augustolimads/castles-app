import { revalidateTag } from "next/cache";
import { getServerUser } from "@/lib/firebase/server-auth";
import { importClassesBatch } from "@/modules/compendium-v2/data/repository";
import {
  MAX_CLASSES_PER_API_BATCH,
  parseClassImportJson,
} from "@/modules/compendium-v2/domain/class-import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    let body: {
      classes?: unknown;
      targetScope?: "global" | "user";
    };

    try {
      body = (await request.json()) as {
        classes?: unknown;
        targetScope?: "global" | "user";
      };
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = parseClassImportJson(body.classes ?? body);
    if (!parsed.ok) {
      return Response.json(
        {
          error: parsed.errors[0]?.message ?? "Payload de classes inválido.",
          errors: parsed.errors.slice(0, 20),
        },
        { status: 400 },
      );
    }

    if (parsed.classes.length > MAX_CLASSES_PER_API_BATCH) {
      return Response.json(
        {
          error: `Cada requisição pode enviar no máximo ${MAX_CLASSES_PER_API_BATCH} classes. Divida em lotes menores.`,
        },
        { status: 400 },
      );
    }

    const result = await importClassesBatch(user, parsed.classes, {
      targetScope: body.targetScope,
    });

    if (result.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("[compendium-v2/import-classes][POST]", error);
    return Response.json(
      { error: "Falha ao importar lote de classes." },
      { status: 500 },
    );
  }
}
