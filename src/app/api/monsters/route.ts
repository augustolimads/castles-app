import { getServerUser } from "@/lib/firebase/server-auth";
import { monsterEntityToLegacyMonster } from "@/modules/compendium-v2/data/adapters";
import { listCompendiumEntries } from "@/modules/compendium-v2/data/repository";
import type { MonsterEntity } from "@/modules/compendium-v2/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);

    const result = await listCompendiumEntries(user?.uid ?? null, {
      page: 1,
      perPage: 500,
      category: "monstros",
      sort: "name_asc",
    });

    const monsters = result.items
      .filter((entry): entry is MonsterEntity => entry.category === "monstros")
      .map(monsterEntityToLegacyMonster);

    return Response.json(monsters);
  } catch (error) {
    console.error("[api/monsters][GET]", error);
    return Response.json({ error: "Failed to load monsters" }, { status: 500 });
  }
}
