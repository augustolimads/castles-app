import { getServerUser } from "@/lib/firebase/server-auth";
import { getCompendiumSyncSnapshot } from "@/modules/compendium-v2/data/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);
    const snapshot = await getCompendiumSyncSnapshot(user?.uid ?? null);

    return Response.json({
      ...snapshot,
      syncedAt: Date.now(),
    });
  } catch (error) {
    console.error("[compendium-v2/sync][GET]", error);
    return Response.json(
      { error: "Failed to sync compendium" },
      { status: 500 },
    );
  }
}
