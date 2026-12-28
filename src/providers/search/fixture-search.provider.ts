import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import {
  DEMO_FIXTURE_BRANDS,
  DEMO_FIXTURE_PRODUCTS,
} from "@/features/catalog/data/fixtures";
import {
  filterAndSortProducts,
  fixtureToDiscoveryItem,
  paginateItems,
} from "@/features/catalog/utils/catalog-query";
import type {
  DiscoverySearchResponse,
  ParsedDiscoveryQuery,
  PopularSearchTerm,
  SearchProvider,
  SearchSuggestionItem,
  SearchSuggestionsResult,
} from "@/providers/search/search-provider";

const DEFAULT_FIXTURE_POPULAR_TERMS: readonly PopularSearchTerm[] = [
  { queryText: "oxford shirt", searchCount: 1 },
  { queryText: "court sneakers", searchCount: 1 },
  { queryText: "loafers", searchCount: 1 },
  { queryText: "sunscreen", searchCount: 1 },
];

/**
 * Fallback discovery adapter explicitly marking every record as a UI fixture
 * when PostgreSQL credentials are absent (e.g., build-time / unconfigured CI).
 */
export class FixtureSearchProvider implements SearchProvider {
  public readonly providerId = "fixture-search";

  public async searchCatalog(
    query: ParsedDiscoveryQuery,
  ): Promise<DiscoverySearchResponse> {
    const filtered = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      q: query.q,
      department: query.department,
      category: query.category,
      brand: query.brand,
      minPriceInr: query.minPrice,
      maxPriceInr: query.maxPrice,
      minDiscountPercent: query.minDiscount,
      maxDiscountPercent: query.maxDiscount,
      marketplace: query.marketplace,
      availability: query.availability,
      size: query.size,
      color: query.color,
      minRating: query.minRating,
      sort: query.sort,
    });

    const paginated = paginateItems(filtered, query.page, query.limit);

    const activeGroup = query.department
      ? STOREFRONT_CATEGORIES.find((c) => c.slug === query.department)
      : undefined;

    const categoryFacets = activeGroup
      ? activeGroup.subcategories.map((sub) => ({
          value: sub.slug,
          label: sub.name,
        }))
      : STOREFRONT_CATEGORIES.flatMap((g) =>
          g.subcategories.map((sub) => ({
            value: sub.slug,
            label: sub.name,
          })),
        );

    const brandFacets = (
      query.department
        ? DEMO_FIXTURE_BRANDS.filter((b) => b.department === query.department)
        : DEMO_FIXTURE_BRANDS
    ).map((b) => ({
      value: b.slug,
      label: b.name,
    }));

    const sizeSet = new Set<string>();
    for (const p of DEMO_FIXTURE_PRODUCTS) {
      if (!query.department || p.department === query.department) {
        for (const s of p.sizes) {
          sizeSet.add(s);
        }
      }
    }

    return {
      dataMode: "fixture",
      items: paginated.items.map(fixtureToDiscoveryItem),
      totalItems: paginated.totalItems,
      currentPage: paginated.currentPage,
      totalPages: paginated.totalPages,
      pageSize: paginated.pageSize,
      facets: {
        categories: categoryFacets,
        brands: brandFacets,
        marketplaces: [],
        sizes: Array.from(sizeSet),
        colors: [],
        hasRatedProducts: DEMO_FIXTURE_PRODUCTS.some((p) => p.fixtureRating !== null),
      },
    };
  }

  public async getSuggestions(params: { q: string }): Promise<SearchSuggestionsResult> {
    const clean = params.q.trim().toLowerCase();
    const suggestions: SearchSuggestionItem[] = [];

    if (clean.length > 0) {
      for (const product of DEMO_FIXTURE_PRODUCTS) {
        if (
          product.title.toLowerCase().includes(clean) ||
          product.brand.toLowerCase().includes(clean)
        ) {
          suggestions.push({
            type: "product",
            label: product.title,
            subLabel: `${product.brand} • ${product.subcategoryLabel}`,
            href: `/product/${product.slug}`,
          });
        }
        if (suggestions.length >= 6) break;
      }

      for (const group of STOREFRONT_CATEGORIES) {
        for (const sub of group.subcategories) {
          if (sub.name.toLowerCase().includes(clean)) {
            suggestions.push({
              type: "category",
              label: sub.name,
              subLabel: group.name,
              href: sub.href,
            });
          }
        }
      }
    }

    return {
      suggestions: suggestions.slice(0, 8),
      popularSearches: DEFAULT_FIXTURE_POPULAR_TERMS,
      recentSearches: [],
    };
  }

  public async getPopularSearches(limit = 8): Promise<readonly PopularSearchTerm[]> {
    return DEFAULT_FIXTURE_POPULAR_TERMS.slice(0, limit);
  }
}
