import { readdir } from "node:fs/promises";
import path from "node:path";
import type {
  NewIconCategory,
  NewIconSubcategory,
  NewIconsCatalog,
} from "@/lib/new-icons";

export const runtime = "nodejs";
export const dynamic = "force-static";

const IMAGE_EXTENSION_RE = /\.(webp|png|jpe?g|svg|gif|avif)$/i;

async function scanNewIconsDirectory(): Promise<NewIconsCatalog> {
  const rootDir = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    "public",
    "new-icons",
  );
  let rawEntries: string[];

  try {
    rawEntries = await readdir(rootDir, { recursive: true });
  } catch {
    return { categories: [], totalCount: 0 };
  }

  const categoryMap = new Map<string, Map<string, string[]>>();

  for (const rawEntry of rawEntries) {
    const normalized = rawEntry.replace(/\\/g, "/");
    const segments = normalized.split("/").filter(Boolean);
    if (segments.length === 0) continue;
    if (segments.some((seg) => seg.startsWith("."))) continue;

    const fileName = segments[segments.length - 1];
    if (!IMAGE_EXTENSION_RE.test(fileName)) continue;

    let category = "";
    let subcategory = "";
    let file = fileName;

    if (segments.length === 2) {
      category = segments[0];
      file = segments[1];
    } else if (segments.length >= 3) {
      category = segments[0];
      subcategory = segments[1];
      file = segments.slice(2).join("/");
    }

    let subMap = categoryMap.get(category);
    if (!subMap) {
      subMap = new Map<string, string[]>();
      categoryMap.set(category, subMap);
    }

    let files = subMap.get(subcategory);
    if (!files) {
      files = [];
      subMap.set(subcategory, files);
    }
    files.push(file);
  }

  const categories: NewIconCategory[] = [];

  for (const [catName, subMap] of categoryMap.entries()) {
    const subcategories: NewIconSubcategory[] = [];

    for (const [subName, files] of subMap.entries()) {
      files.sort((a, b) => a.localeCompare(b));
      subcategories.push({ name: subName, files });
    }

    subcategories.sort((a, b) => {
      if (a.name === "") return -1;
      if (b.name === "") return 1;
      return a.name.localeCompare(b.name);
    });

    const count = subcategories.reduce((sum, sub) => sum + sub.files.length, 0);
    if (count > 0) {
      categories.push({
        name: catName,
        subcategories,
        count,
      });
    }
  }

  categories.sort((a, b) => {
    if (a.name === "") return -1;
    if (b.name === "") return 1;
    return a.name.localeCompare(b.name);
  });

  const totalCount = categories.reduce((sum, cat) => sum + cat.count, 0);
  return { categories, totalCount };
}

export async function GET() {
  try {
    const catalog = await scanNewIconsDirectory();
    return Response.json(catalog, {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("[api/new-icons][GET]", error);
    return Response.json(
      { error: "Falha ao listar ícones de /new-icons" },
      { status: 500 },
    );
  }
}
