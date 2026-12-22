import {
  type AbilityEntity,
  resolveThumbnailSrc,
  type SpellEntity,
  slugify,
} from "@/modules/compendium-v2/domain/types";
import type { Item as CatalogItem } from "@/modules/itens/use-items";

export type SheetEntryKind = "equipment" | "weapon" | "consumable" | "item";

const FALLBACK_ICONS: Record<SheetEntryKind, string> = {
  equipment: "/icons/armor.svg",
  weapon: "/icons/weapon.svg",
  consumable: "/icons/torch.webp",
  item: "/icons/torch.webp",
};

const FALLBACK_ABILITY_ICON = "/new-icons/magic/symbols/runes-star-orange.webp";
const FALLBACK_SPELL_ICON =
  "/new-icons/magic/lightning/orb-ball-spiral-blue.webp";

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

/**
 * Resolve a imagem de uma habilidade da ficha:
 * 1. Usa `ability.icon` se definido.
 * 2. Caso contrário (fichas antigas sem ícone salvo), busca pelo título no catálogo de habilidades do Compendium.
 * 3. Fallback temático de habilidade.
 */
export function resolveAbilityIcon(
  ability: { title?: string; icon?: string },
  catalogAbilities: Pick<AbilityEntity, "name" | "thumbnail">[],
): string {
  const direct = resolveThumbnailSrc(ability.icon);
  if (direct) return direct;

  const normalizedTitle = slugify(ability.title?.trim() ?? "");
  if (normalizedTitle) {
    const match = catalogAbilities.find(
      (item) => slugify(item.name.trim()) === normalizedTitle,
    );
    const fromCatalog = resolveThumbnailSrc(match?.thumbnail);
    if (fromCatalog) return fromCatalog;
  }

  return FALLBACK_ABILITY_ICON;
}

/**
 * Resolve a imagem de um feitiço da ficha:
 * 1. Usa `spell.icon` se definido.
 * 2. Caso contrário, busca pelo ID ou nome no catálogo de feitiços do Compendium.
 * 3. Fallback temático de magia.
 */
export function resolveSpellIcon(
  spell: { name?: string; icon?: string; sourceSpellId?: string },
  catalogSpells: Pick<SpellEntity, "id" | "name" | "thumbnail">[],
): string {
  const direct = resolveThumbnailSrc(spell.icon);
  if (direct) return direct;

  if (spell.sourceSpellId) {
    const byId = catalogSpells.find((item) => item.id === spell.sourceSpellId);
    const fromId = resolveThumbnailSrc(byId?.thumbnail);
    if (fromId) return fromId;
  }

  const normalizedName = slugify(spell.name?.trim() ?? "");
  if (normalizedName) {
    const match = catalogSpells.find(
      (item) => slugify(item.name.trim()) === normalizedName,
    );
    const fromCatalog = resolveThumbnailSrc(match?.thumbnail);
    if (fromCatalog) return fromCatalog;
  }

  return FALLBACK_SPELL_ICON;
}

export function extractACFromEffect(effect?: string): number {
  if (!effect) return 0;
  const match =
    effect.match(/CA\s*\+?\s*(\d+)/i) ?? effect.match(/\+\s*(\d+)\s*CA\b/i);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export function extractDamageFromEffect(effect?: string): string {
  if (!effect) return "";
  const match = effect.match(/dano\s+([^\s/,;]+)/i);
  return match ? match[1] : "";
}
