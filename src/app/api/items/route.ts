import { getServerUser } from "@/lib/firebase/server-auth";
import { itemEntityToStoreItem } from "@/modules/compendium-v2/data/adapters";
import { listCompendiumEntries } from "@/modules/compendium-v2/data/repository";
import type { ItemEntity } from "@/modules/compendium-v2/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);
    const { searchParams } = new URL(request.url);
    const listTag = searchParams.get("listTag") ?? undefined;

    const result = await listCompendiumEntries(user?.uid ?? null, {
      page: 1,
      perPage: 500,
      category: "itens",
      listTag,
      sort: "name_asc",
    });

    const items = result.items
      .filter((entry): entry is ItemEntity => entry.category === "itens")
      .map(itemEntityToStoreItem);

    return Response.json(items);
  } catch (error) {
    console.error("[api/items][GET]", error);
    return Response.json({ error: "Failed to load items" }, { status: 500 });
  }
}
