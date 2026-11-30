import { resolveThumbnailSrc } from "@/modules/compendium-v2/domain/types";
import type { Item as CatalogItem } from "@/modules/itens/use-items";

export type SheetEntryKind = "equipment" | "weapon" | "item";

const FALLBACK_ICONS: Record<SheetEntryKind, string> = {
  equipment: "/icons/armor.svg",
  weapon: "/icons/weapon.svg",
  item: "/icons/torch.webp",
};

/**
 * Resolve a imagem de um equipamento, arma ou item da ficha:
 * 1. Usa `entry.icon` se definido.
 * 2. Caso contrário (fichas antigas sem ícone salvo), busca pelo nome no catálogo do Compendium.
 * 3. Fallback temático por tipo.
 */
export function resolveSheetEntryIcon(
  entry: { name?: string; icon?: string },
  catalogItems: CatalogItem[],
  kind: SheetEntryKind,
): string {
  const direct = resolveThumbnailSrc(entry.icon);
  if (direct) return direct;

  const normalizedName = entry.name?.trim().toLowerCase();
  if (normalizedName) {
    const match = catalogItems.find(
      (item) => item.name.trim().toLowerCase() === normalizedName,
    );
    const fromCatalog = resolveThumbnailSrc(match?.image || match?.icon);
    if (fromCatalog) return fromCatalog;
  }

  return FALLBACK_ICONS[kind];
}

export function extractACFromEffect(effect?: string): number {
  if (!effect) return 0;
  const match = effect.match(/CA\s*\+?\s*(\d+)/i);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export function extractDamageFromEffect(effect?: string): string {
  if (!effect) return "";
  const match = effect.match(/dano\s+([^\s/,;]+)/i);
  return match ? match[1] : "";
}
