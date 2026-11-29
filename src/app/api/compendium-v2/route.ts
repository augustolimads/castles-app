import { revalidateTag } from "next/cache";
import { getServerUser } from "@/lib/firebase/server-auth";
import {
  type CompendiumListSort,
  createCompendiumEntry,
  listCompendiumEntries,
} from "@/modules/compendium-v2/data/repository";
import {
  type CompendiumUpsertInput,
  isCompendiumCategory,
  parseTagsInput,
} from "@/modules/compendium-v2/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedSorts: CompendiumListSort[] = [
  "updated_desc",
  "name_asc",
  "name_desc",
  "category_asc",
  "category_desc",
];

function isCompendiumListSort(value: string): value is CompendiumListSort {
  return allowedSorts.includes(value as CompendiumListSort);
}

function toPositiveInt(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(parsed) || parsed < 1) return fallback;
  return parsed;
}

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);

    const { searchParams } = new URL(request.url);
    const page = toPositiveInt(searchParams.get("page"), 1);
    const perPage = Math.min(
      toPositiveInt(searchParams.get("perPage"), 50),
      500,
    );
    const search = searchParams.get("search") ?? undefined;
    const categoryParam = searchParams.get("category") ?? undefined;
    const tagsParam = searchParams.get("tags") ?? "";
    const listTag = searchParams.get("listTag") ?? undefined;
    const dmScreenParam = searchParams.get("dmScreen");
    const itemType = searchParams.get("itemType") ?? undefined;
    const spellType = searchParams.get("spellType") ?? undefined;
    const abilityType = searchParams.get("abilityType") ?? undefined;
    const scopeParam = searchParams.get("scope");
    const rawSort = searchParams.get("sort") ?? "name_asc";
    const sort = isCompendiumListSort(rawSort) ? rawSort : "name_asc";
    const tags = tagsParam ? parseTagsInput(tagsParam) : [];

    if (categoryParam && !isCompendiumCategory(categoryParam)) {
      return Response.json({ error: "Invalid category" }, { status: 400 });
    }

    const category =
      categoryParam && isCompendiumCategory(categoryParam)
        ? categoryParam
        : undefined;

    const dmScreen =
      dmScreenParam === "true"
        ? true
        : dmScreenParam === "false"
          ? false
          : undefined;
    const scope =
      scopeParam === "global" || scopeParam === "user" ? scopeParam : undefined;

    const data = await listCompendiumEntries(user?.uid ?? null, {
      page,
      perPage,
      search,
      category,
      tags,
      listTag,
      dmScreen,
      itemType,
      spellType,
      abilityType,
      scope,
      sort,
    });

    return Response.json(data);
  } catch (error) {
    console.error("[compendium-v2][GET]", error);
    return Response.json(
      { error: "Failed to load compendium" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerUser(request);

    if (!user) {
      return Response.json({ error: "Not authenticated" }, { status: 401 });
    }

    let body: Partial<CompendiumUpsertInput>;

    try {
      body = (await request.json()) as Partial<CompendiumUpsertInput>;
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const name = body.name?.trim() ?? "";
    const category = String(body.category ?? "").trim();

    if (!name) {
      return Response.json({ error: "Nome é obrigatório" }, { status: 400 });
    }

    if (!isCompendiumCategory(category)) {
      return Response.json({ error: "Categoria inválida" }, { status: 400 });
    }

    const created = await createCompendiumEntry(user, {
      ...body,
      name,
      category,
    } as CompendiumUpsertInput);

    if (created.scope === "global") {
      revalidateTag("compendium:global", "max");
    } else {
      revalidateTag(`compendium:user:${user.uid}`, "max");
    }

    return Response.json(created, { status: 201 });
  } catch (error) {
    console.error("[compendium-v2][POST]", error);
    return Response.json(
      { error: "Failed to create compendium item" },
      { status: 500 },
    );
  }
}
