import "server-only";

import { getRuntimeSupabasePublicConfig } from "@/config/env.server";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import {
  DEMO_EDITORIAL_COLLECTIONS,
  DEMO_FIXTURE_BRANDS,
  DEMO_FIXTURE_PRODUCTS,
} from "@/features/catalog/data/fixtures";
import {
  fixtureToDiscoveryItem,
  validateComparisonCompatibility,
  type ComparisonCompatibilityResult,
} from "@/features/catalog/utils/catalog-query";
import { getOptionalAuthContext } from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { isDemoFixtureFallbackAllowed } from "@/lib/ops/routing";
import { getEnabledHomepageSections } from "@/config/homepage";
import { selectProductsForHomepageSection } from "@/features/home/utils/homepage-sections";
import {
  uuidSchema,
  type CreateDapperDropFeedbackInput,
} from "@/lib/validation/database.schema";
import { resolveSearchProvider } from "@/providers/search/registry";
import type {
  DiscoveryCatalogItem,
  DiscoverySearchResponse,
  ParsedDiscoveryQuery,
  PopularSearchTerm,
  SearchSuggestionsResult,
} from "@/providers/search/search-provider";
import { discoveryRepository, userRepository } from "@/repositories";
import type {
  DiscoveryBannerRecord,
  DiscoveryBrandSummary,
  DiscoveryCollectionRecord,
  DiscoveryCompareItem,
  DiscoveryHomepageSectionRecord,
  DiscoveryPriceHistoryFeedEntry,
  DiscoveryProductDetail,
  DiscoveryUserFeedbackItem,
} from "@/repositories/discovery.repository";

export function isDatabaseCatalogEnabled(): boolean {
  return isSupabaseAuthConfigured();
}

function buildFixtureProductDetail(slug: string): DiscoveryProductDetail | null {
  const product = DEMO_FIXTURE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) {
    return null;
  }

  const item = fixtureToDiscoveryItem(product);
  const similar = DEMO_FIXTURE_PRODUCTS.filter(
    (candidate) =>
      candidate.id !== product.id &&
      (candidate.subcategory === product.subcategory ||
        candidate.department === product.department),
  )
    .slice(0, 4)
    .map(fixtureToDiscoveryItem);

  const specs = [
    ...product.highlights.map((highlight, idx) => ({
      key: `Highlight ${idx + 1}`,
      value: highlight,
      group: "Fixture Specification",
    })),
    {
      key: "Available Sizes",
      value: product.sizes.join(", "),
      group: "Sizing",
    },
  ];

  const offers = [
    {
      offerId: product.id,
      marketplaceId: "fixture-marketplace",
      marketplaceCode: "fixture",
      marketplaceName: product.retailerLabel,
      sellingPriceMinor: product.salePriceMinor,
      mrpMinor: product.originalPriceMinor,
      discountPercent: item.discountPercent,
      currency: product.currency,
      stockStatus: product.stockStatus,
      sellerName: null,
      sellerRating: null,
      sellerRatingCount: null,
      sourceLastUpdatedAt: null,
      lastCheckedAt: null,
      offerExpiry: null,
      dataSource: "ADMIN_MANUAL" as const,
      isDemo: true,
    },
  ];

  return {
    item,
    images: [],
    variants: product.sizes.map((size) => ({
      id: `${product.id}-${size}`,
      sku: `${product.slug.toUpperCase()}-${size}`,
      label: `Size ${size}`,
      sizeCode: size,
      colorName: null,
      colorHex: null,
      inventoryQuantity: null,
    })),
    offers,
    specifications: specs,
    tags: [...product.tags],
    model3dUrl: null,
    model3dFormat: null,
    priceHistory: [],
    dealEvents: [],
    externalReviews: [],
    userFeedback: [],
    similarProducts: similar,
  };
}

function buildFixtureCompareItem(item: DiscoveryCatalogItem): DiscoveryCompareItem {
  const fixture = DEMO_FIXTURE_PRODUCTS.find(
    (p) => p.id === item.id || p.slug === item.slug,
  );
  return {
    ...item,
    specifications: [
      ...(fixture?.highlights.map((h, idx) => ({
        key: `Key Feature ${idx + 1}`,
        value: h,
        group: "Details",
      })) ?? []),
      {
        key: "Category",
        value: item.categoryName,
        group: "Classification",
      },
      {
        key: "Department",
        value: item.department,
        group: "Classification",
      },
    ],
    offers: [
      {
        offerId: item.id,
        marketplaceId: "fixture-marketplace",
        marketplaceCode: "fixture",
        marketplaceName: item.marketplaceName ?? "Partner Feed Preview",
        sellingPriceMinor: item.salePriceMinor,
        mrpMinor: item.originalPriceMinor,
        discountPercent: item.discountPercent,
        currency: item.currency,
        stockStatus: item.stockStatus,
        sellerName: null,
        sellerRating: null,
        sellerRatingCount: null,
        sourceLastUpdatedAt: null,
        lastCheckedAt: null,
        offerExpiry: null,
        dataSource: "ADMIN_MANUAL",
        isDemo: true,
      },
    ],
    latestPriceChange: null,
  };
}

export async function searchStorefrontCatalog(
  query: ParsedDiscoveryQuery,
  options?: { recordHistoryUserId?: string | null },
): Promise<DiscoverySearchResponse> {
  const provider = resolveSearchProvider();
  const response = await provider.searchCatalog(query);

  if (
    response.dataMode === "database" &&
    options?.recordHistoryUserId &&
    query.q &&
    query.q.trim().length >= 2
  ) {
    try {
      const client = await createSupabaseServerClient();
      await userRepository.recordSearchHistory(client, options.recordHistoryUserId, {
        queryText: query.q.trim(),
        departmentFilter: query.department ?? null,
        resultCount: response.totalItems,
      });
    } catch {
      // Search history logging must never interrupt product discovery.
    }
  }

  return response;
}

export async function getCatalogSearchSuggestions(params: {
  q: string;
  userId?: string | null;
}): Promise<SearchSuggestionsResult> {
  const provider = resolveSearchProvider();
  return provider.getSuggestions(params);
}

export async function getPopularSearches(
  limit = 8,
): Promise<readonly PopularSearchTerm[]> {
  const provider = resolveSearchProvider();
  return provider.getPopularSearches(limit);
}

export async function getStorefrontProductDetail(slug: string): Promise<{
  dataMode: "database" | "fixture";
  detail: DiscoveryProductDetail | null;
}> {
  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return { dataMode: "database", detail: null };
    }
    return {
      dataMode: "fixture",
      detail: buildFixtureProductDetail(slug),
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const detail = await discoveryRepository.getProductDetailBySlugDb(
    client,
    slug,
    config?.supabaseUrl,
  );

  return {
    dataMode: "database",
    detail,
  };
}

export async function getComparisonCatalogData(
  identifiers: readonly string[],
): Promise<{
  dataMode: "database" | "fixture";
  selectedItems: readonly DiscoveryCompareItem[];
  availableOptions: readonly DiscoveryCatalogItem[];
  compatibility: ComparisonCompatibilityResult;
}> {
  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return {
        dataMode: "database",
        selectedItems: [],
        availableOptions: [],
        compatibility: validateComparisonCompatibility([]),
      };
    }
    const allFixtureItems = DEMO_FIXTURE_PRODUCTS.map(fixtureToDiscoveryItem);
    const cleaned = identifiers.map((i) => i.trim().toLowerCase()).filter(Boolean);
    const matched =
      cleaned.length > 0
        ? allFixtureItems.filter(
            (item) =>
              cleaned.includes(item.id.toLowerCase()) ||
              cleaned.includes(item.slug.toLowerCase()),
          )
        : allFixtureItems.slice(0, 2);
    const selected = matched.slice(0, 4).map(buildFixtureCompareItem);
    return {
      dataMode: "fixture",
      selectedItems: selected,
      availableOptions: allFixtureItems,
      compatibility: validateComparisonCompatibility(selected),
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const [resolved, catalogSample] = await Promise.all([
    identifiers.length > 0
      ? discoveryRepository.getDiscoveryItemsByIdentifiersDb(
          client,
          identifiers,
          config?.supabaseUrl,
        )
      : Promise.resolve([]),
    discoveryRepository.searchDiscoveryProductsDb(
      client,
      {
        availability: "ALL",
        sort: "recommended",
        page: 1,
        limit: 16,
      },
      config?.supabaseUrl,
    ),
  ]);

  let selected = resolved.slice(0, 4);
  if (
    selected.length === 0 &&
    identifiers.length === 0 &&
    catalogSample.items.length > 0
  ) {
    selected = await discoveryRepository.getDiscoveryItemsByIdentifiersDb(
      client,
      catalogSample.items.slice(0, 2).map((i) => i.id),
      config?.supabaseUrl,
    );
  }

  return {
    dataMode: "database",
    selectedItems: selected,
    availableOptions: catalogSample.items,
    compatibility: validateComparisonCompatibility(selected),
  };
}

export async function getHomepageDiscoveryData(): Promise<{
  dataMode: "database" | "fixture";
  sections: readonly DiscoveryHomepageSectionRecord[];
  banners: readonly DiscoveryBannerRecord[];
  collections: readonly DiscoveryCollectionRecord[];
  products: readonly DiscoveryCatalogItem[];
  brands: readonly DiscoveryBrandSummary[];
}> {
  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return {
        dataMode: "database",
        sections: [],
        banners: [],
        collections: [],
        products: [],
        brands: [],
      };
    }
    const sections = getEnabledHomepageSections().map((sec) => ({
      sectionKey: sec.id,
      displayOrder: sec.order,
      isEnabled: sec.enabled,
      eyebrow: sec.eyebrow ?? null,
      title: sec.title,
      subtitle: sec.subtitle ?? null,
      ctaLabel: sec.ctaLabel ?? null,
      ctaHref: sec.ctaHref ?? null,
      maxItems: sec.maxItems ?? 4,
      config: {
        pinnedProductIds: [],
        spotlightBrandIds: [],
        pinnedCollectionSlugs: [],
      },
    }));

    return {
      dataMode: "fixture",
      sections,
      banners: [],
      collections: DEMO_EDITORIAL_COLLECTIONS.map((col) => ({
        id: col.id,
        slug: col.id,
        eyebrow: col.eyebrow,
        title: col.title,
        description: col.description,
        ctaLabel: col.ctaLabel,
        ctaHref: col.href,
        imageUrl: col.imageSrc,
      })),
      products: DEMO_FIXTURE_PRODUCTS.map(fixtureToDiscoveryItem),
      brands: DEMO_FIXTURE_BRANDS.map((brand) => ({
        id: brand.slug,
        slug: brand.slug,
        name: brand.name,
        description: brand.specialty,
        websiteUrl: null,
        logoUrl: null,
        isFeatured: true,
        publishedProductCount: brand.activeFixtureCount,
      })),
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const payload = await discoveryRepository.listPublishedHomepageDataDb(
    client,
    config?.supabaseUrl,
  );

  // If homepage_sections has no DB rows yet, keep structured sections empty rather than inventing fixtures
  return {
    dataMode: "database",
    ...payload,
  };
}

export async function getBrandsCatalogData(): Promise<{
  dataMode: "database" | "fixture";
  brands: readonly DiscoveryBrandSummary[];
}> {
  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return { dataMode: "database", brands: [] };
    }
    return {
      dataMode: "fixture",
      brands: DEMO_FIXTURE_BRANDS.map((brand) => ({
        id: brand.slug,
        slug: brand.slug,
        name: brand.name,
        description: brand.specialty,
        websiteUrl: null,
        logoUrl: null,
        isFeatured: true,
        publishedProductCount: brand.activeFixtureCount,
      })),
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const brands = await discoveryRepository.listPublishedBrandsWithCountsDb(
    client,
    config?.supabaseUrl,
  );

  return {
    dataMode: "database",
    brands,
  };
}

export async function getBrandBySlugDiscovery(rawSlug: string): Promise<{
  dataMode: "database" | "fixture";
  brand: DiscoveryBrandSummary | null;
}> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug) {
    return {
      dataMode: isDatabaseCatalogEnabled() ? "database" : "fixture",
      brand: null,
    };
  }

  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return { dataMode: "database", brand: null };
    }
    const matched = DEMO_FIXTURE_BRANDS.find(
      (brand) => brand.slug.toLowerCase() === cleanSlug,
    );
    return {
      dataMode: "fixture",
      brand: matched
        ? {
            id: matched.slug,
            slug: matched.slug,
            name: matched.name,
            description: matched.specialty,
            seoDescription: `${matched.name} — ${matched.specialty}. Sample showcase across men's wardrobe deals.`,
            websiteUrl: null,
            logoUrl: null,
            isFeatured: true,
            publishedProductCount: matched.activeFixtureCount,
          }
        : null,
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const brand = await discoveryRepository.getBrandSummaryBySlugDb(
    client,
    cleanSlug,
    config?.supabaseUrl,
  );
  return {
    dataMode: "database",
    brand,
  };
}

export async function getPriceHistoryFeed(limit = 24): Promise<{
  dataMode: "database" | "fixture";
  entries: readonly DiscoveryPriceHistoryFeedEntry[];
}> {
  if (!isDatabaseCatalogEnabled()) {
    return {
      dataMode: "fixture",
      entries: [],
    };
  }

  const client = await createSupabaseServerClient();
  const entries = await discoveryRepository.listRecentPriceHistoryFeedDb(client, limit);
  return {
    dataMode: "database",
    entries,
  };
}

export async function resolveCatalogItemsByIds(
  identifiers: readonly string[],
): Promise<{
  dataMode: "database" | "fixture";
  items: readonly DiscoveryCatalogItem[];
}> {
  const cleaned = identifiers.map((v) => v.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return {
      dataMode: isDatabaseCatalogEnabled() ? "database" : "fixture",
      items: [],
    };
  }

  if (!isDatabaseCatalogEnabled()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return { dataMode: "database", items: [] };
    }
    const lowerSet = new Set(cleaned.map((i) => i.toLowerCase()));
    const matched = DEMO_FIXTURE_PRODUCTS.filter(
      (p) => lowerSet.has(p.id.toLowerCase()) || lowerSet.has(p.slug.toLowerCase()),
    ).map(fixtureToDiscoveryItem);
    return {
      dataMode: "fixture",
      items: matched,
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const items = await discoveryRepository.getDiscoveryItemsByIdentifiersDb(
    client,
    cleaned,
    config?.supabaseUrl,
  );
  return {
    dataMode: "database",
    items,
  };
}

export async function recordStorefrontProductView(params: {
  productId: string;
  referrerPath?: string | null;
}): Promise<{ recorded: boolean }> {
  if (!isDatabaseCatalogEnabled()) {
    return { recorded: false };
  }

  const parsedId = uuidSchema.safeParse(params.productId);
  if (!parsedId.success) {
    return { recorded: false };
  }

  const session = await getOptionalAuthContext();
  const client = await createSupabaseServerClient();
  const recorded = await discoveryRepository.recordProductViewEventDb(client, {
    productId: parsedId.data,
    userId: session?.userId ?? null,
    referrerPath: params.referrerPath ?? null,
  });
  return { recorded };
}

export async function listDapperDropProductFeedback(
  productId: string,
): Promise<readonly DiscoveryUserFeedbackItem[]> {
  if (!isDatabaseCatalogEnabled()) {
    return [];
  }
  const client = await createSupabaseServerClient();
  return discoveryRepository.listDapperDropFeedbackDb(client, productId);
}

export async function submitDapperDropProductFeedback(
  userId: string,
  payload: CreateDapperDropFeedbackInput,
): Promise<DiscoveryUserFeedbackItem> {
  const client = await createSupabaseServerClient();
  return discoveryRepository.upsertDapperDropFeedbackDb(client, userId, payload);
}

export function selectFixtureProductsForHomepageSection(
  sectionKey: DiscoveryHomepageSectionRecord["sectionKey"],
  limit: number,
): DiscoveryCatalogItem[] {
  const fixtureItems = DEMO_FIXTURE_PRODUCTS.map(fixtureToDiscoveryItem);
  return selectProductsForHomepageSection(sectionKey, fixtureItems, limit);
}

export function findSubcategoryMeta(department: string, categorySlug: string) {
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === department);
  if (!group) {
    return null;
  }
  const subcategory = group.subcategories.find((s) => s.slug === categorySlug);
  if (!subcategory) {
    return null;
  }
  return { group, subcategory };
}
