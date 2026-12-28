import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";
import type { HomepageSectionKey } from "@/types/domain";

/**
 * Pure domain helper mapping curated section keys onto normalized catalog items
 * while keeping React section renderers completely free of filtering logic.
 */
export function selectProductsForHomepageSection(
  sectionKey: HomepageSectionKey | string,
  items: readonly DiscoveryCatalogItem[],
  maxItems = 4,
  pinnedProductIds: readonly string[] = [],
): DiscoveryCatalogItem[] {
  if (pinnedProductIds.length > 0) {
    const pinnedSet = new Set(pinnedProductIds);
    const pinned = pinnedProductIds
      .map((id) => items.find((item) => item.id === id))
      .filter((entry): entry is DiscoveryCatalogItem => entry !== undefined);
    const remaining = items.filter((item) => !pinnedSet.has(item.id));
    if (pinned.length >= maxItems) {
      return pinned.slice(0, maxItems);
    }
    return [...pinned, ...remaining].slice(0, maxItems);
  }

  const limit = Math.max(1, maxItems);

  switch (sectionKey) {
    case "todays-best-deals":
      return [...items]
        .sort((a, b) => b.discountPercent - a.discountPercent)
        .slice(0, limit);
    case "trending-shirts":
      return items
        .filter(
          (item) =>
            item.categorySlug === "shirts" ||
            item.title.toLowerCase().includes("shirt"),
        )
        .slice(0, limit);
    case "tees-and-essentials":
      return items
        .filter((item) =>
          ["t-shirts", "polo-t-shirts", "hoodies", "innerwear"].includes(
            item.categorySlug,
          ),
        )
        .slice(0, limit);
    case "bottoms":
      return items
        .filter((item) =>
          ["jeans", "trousers", "cargos", "joggers", "shorts"].includes(
            item.categorySlug,
          ),
        )
        .slice(0, limit);
    case "shoes-and-sneakers":
      return items
        .filter(
          (item) =>
            item.department === "shoes" &&
            item.categorySlug !== "formal-shoes" &&
            item.categorySlug !== "loafers",
        )
        .slice(0, limit);
    case "formal-footwear":
      return items
        .filter(
          (item) =>
            item.categorySlug === "formal-shoes" || item.categorySlug === "loafers",
        )
        .slice(0, limit);
    case "accessories":
      return items.filter((item) => item.department === "accessories").slice(0, limit);
    case "grooming":
      return items.filter((item) => item.department === "grooming").slice(0, limit);
    case "recently-added":
      return items.slice(0, limit);
    default:
      return items.slice(0, limit);
  }
}
