import "server-only";

import { z } from "zod";
import { resolveStoragePublicUrl } from "@/features/admin/utils/formatters";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
import { resolveEffectiveOfferLifecycle } from "@/features/deals/utils/deal-lifecycle";
import type { Enums, Json } from "@/lib/db/types";
import {
  createDapperDropFeedbackSchema,
  productSpecificationSchema,
  uuidSchema,
  type CreateDapperDropFeedbackInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";
import {
  recordRecentlyViewed,
  listSearchHistory,
} from "@/repositories/user.repository";
import type {
  DiscoveryCatalogItem,
  DiscoveryProductMedia,
  DiscoveryProductOffer,
  DiscoveryProductSpecification,
  DiscoveryProductVariant,
  DiscoverySearchFacets,
  DiscoverySearchResponse,
  ParsedDiscoveryQuery,
  PopularSearchTerm,
  SearchSuggestionItem,
  SearchSuggestionsResult,
} from "@/providers/search/search-provider";
import type { CurrencyCode, StockStatus, StorefrontDepartment } from "@/types/domain";

export interface DiscoveryPriceHistoryPoint {
  readonly id: string;
  readonly offerId: string;
  readonly marketplaceCode: string | null;
  readonly marketplaceName: string;
  readonly previousPriceMinor: number | null;
  readonly newPriceMinor: number;
  readonly currency: CurrencyCode;
  readonly observedAt: string;
  readonly sourceReference: string;
}

export interface DiscoveryDealEventItem {
  readonly id: string;
  readonly eventType: string;
  readonly marketplaceName: string;
  readonly previousPriceMinor: number | null;
  readonly newPriceMinor: number | null;
  readonly discountPercent: number | null;
  readonly occurredAt: string;
}

export interface DiscoveryExternalReviewItem {
  readonly id: string;
  readonly sourceName: string;
  readonly sourceUrl: string | null;
  readonly authorLabel: string | null;
  readonly rating: number | null;
  readonly summary: string;
  readonly verifiedPurchase: boolean;
  readonly publishedAt: string | null;
  readonly marketplaceName: string | null;
}

export interface DiscoveryUserFeedbackItem {
  readonly id: string;
  readonly productId: string;
  readonly fitFeedback: string;
  readonly comment: string;
  readonly createdAt: string;
}

export interface DiscoveryProductDetail {
  readonly item: DiscoveryCatalogItem;
  readonly images: readonly DiscoveryProductMedia[];
  readonly variants: readonly DiscoveryProductVariant[];
  readonly offers: readonly DiscoveryProductOffer[];
  readonly specifications: readonly DiscoveryProductSpecification[];
  readonly tags: readonly string[];
  readonly model3dUrl: string | null;
  readonly model3dFormat: "GLB" | "GLTF" | null;
  readonly priceHistory: readonly DiscoveryPriceHistoryPoint[];
  readonly dealEvents: readonly DiscoveryDealEventItem[];
  readonly externalReviews: readonly DiscoveryExternalReviewItem[];
  readonly userFeedback: readonly DiscoveryUserFeedbackItem[];
  readonly similarProducts: readonly DiscoveryCatalogItem[];
}

export interface DiscoveryCompareItem extends DiscoveryCatalogItem {
  readonly specifications: readonly DiscoveryProductSpecification[];
  readonly offers: readonly DiscoveryProductOffer[];
  readonly latestPriceChange: {
    readonly previousPriceMinor: number | null;
    readonly newPriceMinor: number;
    readonly observedAt: string;
  } | null;
}

export interface DiscoveryBrandSummary {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly websiteUrl: string | null;
  readonly logoUrl: string | null;
  readonly isFeatured: boolean;
  readonly publishedProductCount: number;
  readonly seoDescription?: string | null;
}

export interface DiscoveryHomepageSectionRecord {
  readonly sectionKey: string;
  readonly displayOrder: number;
  readonly isEnabled: boolean;
  readonly eyebrow: string | null;
  readonly title: string;
  readonly subtitle: string | null;
  readonly ctaLabel: string | null;
  readonly ctaHref: string | null;
  readonly maxItems: number;
  readonly config: {
    readonly pinnedProductIds: readonly string[];
    readonly spotlightBrandIds: readonly string[];
    readonly pinnedCollectionSlugs: readonly string[];
  };
}

export interface DiscoveryBannerRecord {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly ctaLabel: string | null;
  readonly ctaHref: string | null;
  readonly placement: string;
  readonly imageUrl: string | null;
  readonly isSponsored?: boolean;
  readonly sponsorName?: string | null;
  readonly sponsorshipDisclosure?: string | null;
  readonly campaignCode?: string | null;
}

export interface DiscoveryCollectionRecord {
  readonly id: string;
  readonly slug: string;
  readonly eyebrow: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly ctaLabel: string | null;
  readonly ctaHref: string | null;
  readonly imageUrl: string | null;
  readonly isSponsored?: boolean;
  readonly sponsorName?: string | null;
  readonly sponsorshipDisclosure?: string | null;
}

export interface DiscoveryHomepagePayload {
  readonly sections: readonly DiscoveryHomepageSectionRecord[];
  readonly banners: readonly DiscoveryBannerRecord[];
  readonly collections: readonly DiscoveryCollectionRecord[];
  readonly products: readonly DiscoveryCatalogItem[];
  readonly brands: readonly DiscoveryBrandSummary[];
}

export interface DiscoveryPriceHistoryFeedEntry {
  readonly id: string;
  readonly productId: string;
  readonly productSlug: string;
  readonly productTitle: string;
  readonly marketplaceName: string;
  readonly previousPriceMinor: number | null;
  readonly newPriceMinor: number;
  readonly currency: CurrencyCode;
  readonly observedAt: string;
  readonly sourceReference: string;
}

const homepageSectionConfigJsonSchema = z.object({
  pinnedProductIds: z.array(z.string().uuid()).optional(),
  spotlightBrandIds: z.array(z.string().uuid()).optional(),
  pinnedCollectionSlugs: z.array(z.string()).optional(),
});

function toMinorUnits(majorAmount: number | null | undefined): number {
  if (
    majorAmount === null ||
    majorAmount === undefined ||
    !Number.isFinite(majorAmount)
  ) {
    return 0;
  }
  return Math.max(0, Math.round(majorAmount * 100));
}

function normalizeDepartment(raw: string | null | undefined): StorefrontDepartment {
  if (
    raw === "clothing" ||
    raw === "shoes" ||
    raw === "accessories" ||
    raw === "grooming"
  ) {
    return raw;
  }
  return "clothing";
}

function normalizeStockStatus(
  raw: Enums<"stock_status"> | string | null | undefined,
): StockStatus {
  if (raw === "IN_STOCK") {
    return "in_stock";
  }
  if (raw === "OUT_OF_STOCK") {
    return "out_of_stock";
  }
  return "unknown";
}

function normalizeCurrency(raw: string | null | undefined): CurrencyCode {
  return raw === "USD" ? "USD" : "INR";
}

function normalizeProductType(
  raw: Enums<"product_type"> | string | null | undefined,
): "AFFILIATE" | "MANUAL" | "OWNED" {
  if (raw === "AFFILIATE" || raw === "OWNED" || raw === "MANUAL") {
    return raw;
  }
  return "MANUAL";
}

export function parseSpecificationsJson(
  raw: Json | unknown,
): DiscoveryProductSpecification[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const specs: DiscoveryProductSpecification[] = [];
  for (const entry of raw) {
    const parsed = productSpecificationSchema.safeParse(entry);
    if (parsed.success) {
      specs.push({
        key: parsed.data.key,
        label: parsed.data.label,
        value: parsed.data.value,
        group: parsed.data.group,
      });
    }
  }
  return specs;
}

function resolveMediaUrl(
  supabaseUrl: string | undefined,
  externalUrl: string | null | undefined,
  bucket: string | null | undefined,
  storagePath: string | null | undefined,
): string | null {
  if (externalUrl && externalUrl.trim().length > 0) {
    return externalUrl.trim();
  }
  return resolveStoragePublicUrl(supabaseUrl, bucket, storagePath);
}

function buildOfferDiscountPercent(
  sellingPriceMinor: number,
  mrpMinor: number | null,
  explicitDiscount?: number | null,
): number {
  if (typeof explicitDiscount === "number" && Number.isFinite(explicitDiscount)) {
    return Math.max(0, Math.min(99, Math.round(explicitDiscount)));
  }
  if (mrpMinor !== null && mrpMinor > sellingPriceMinor && sellingPriceMinor > 0) {
    return calculateDealMetrics(mrpMinor, sellingPriceMinor).discountPercent;
  }
  return 0;
}

function resolveSortForRpc(sort: ParsedDiscoveryQuery["sort"]): string {
  return sort === "featured" ? "recommended" : sort;
}

function resolveExternalFallbackUrl(slug: string): string {
  return `/product/${encodeURIComponent(slug)}`;
}

export async function searchDiscoveryProductsDb(
  client: AppSupabaseClient,
  query: ParsedDiscoveryQuery,
  supabaseUrl?: string,
): Promise<DiscoverySearchResponse> {
  const safePage = Math.max(1, query.page);
  const safeLimit = Math.min(Math.max(1, query.limit), 60);
  const offset = (safePage - 1) * safeLimit;

  const [
    rpcRes,
    categoriesRes,
    brandsRes,
    marketplacesRes,
    variantsRes,
    ratedCountRes,
  ] = await Promise.all([
    client.rpc("search_discovery_products", {
      search_query: query.q?.trim() || undefined,
      department_slug: query.department ?? undefined,
      category_slug: query.category ?? undefined,
      brand_slug: query.brand ?? undefined,
      min_price: query.minPrice ?? undefined,
      max_price: query.maxPrice ?? undefined,
      min_discount: query.minDiscount ?? undefined,
      max_discount: query.maxDiscount ?? undefined,
      marketplace_code: query.marketplace ?? undefined,
      availability_filter: query.availability,
      size_filter: query.size ?? undefined,
      color_filter: query.color ?? undefined,
      min_rating: query.minRating ?? undefined,
      sort_by: resolveSortForRpc(query.sort),
      result_limit: safeLimit,
      result_offset: offset,
    }),
    client
      .from("categories")
      .select("slug, name, department, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    client
      .from("brands")
      .select("slug, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    client
      .from("marketplaces")
      .select("code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    client
      .from("product_variants")
      .select(
        `
          size_code,
          color_name,
          product:products!inner (
            publishing_status,
            is_demo
          )
        `,
      )
      .eq("is_active", true)
      .eq("product.publishing_status", "PUBLISHED")
      .eq("product.is_demo", false)
      .limit(400),
    client
      .from("products")
      .select("id", { head: true, count: "exact" })
      .eq("publishing_status", "PUBLISHED")
      .eq("is_demo", false)
      .not("product_rating", "is", null),
  ]);

  if (rpcRes.error) {
    throw mapDatabaseError(rpcRes.error, "searchDiscoveryProductsDb");
  }

  const rows = rpcRes.data ?? [];
  const totalItems = rows[0] ? Number(rows[0].total_count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeLimit));

  const items: DiscoveryCatalogItem[] = rows.map((row) => {
    const salePriceMinor = toMinorUnits(row.lowest_selling_price);
    const rawMrpMinor =
      row.corresponding_mrp !== null ? toMinorUnits(row.corresponding_mrp) : 0;
    const originalPriceMinor =
      rawMrpMinor >= salePriceMinor ? rawMrpMinor : salePriceMinor;
    const discountPercent = buildOfferDiscountPercent(
      salePriceMinor,
      originalPriceMinor > 0 ? originalPriceMinor : null,
      row.highest_discount_percent,
    );

    const imageUrl = resolveMediaUrl(
      supabaseUrl,
      row.primary_image_url,
      row.primary_image_bucket,
      row.primary_image_path,
    );

    const rawStockStatus = normalizeStockStatus(row.primary_stock_status);
    const lifecycle = row.primary_offer_id
      ? resolveEffectiveOfferLifecycle({
          dealStatus: row.primary_deal_status ?? "ACTIVE",
          isActive: true,
          stockStatus: rawStockStatus,
          lastCheckedAt: row.primary_last_checked_at,
          verifiedUntil: row.primary_verified_until,
          offerExpiry: row.primary_offer_expiry,
        })
      : {
          effectiveLifecycle: "NEEDS_VERIFICATION" as const,
          isVerifiedFresh: false,
          isStale: false,
          effectiveStockStatus: "unknown" as const,
          notice: null,
        };

    return {
      id: row.product_id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      brandId: row.brand_id,
      brand: row.brand_name,
      brandSlug: row.brand_slug,
      department: normalizeDepartment(row.department),
      categorySlug: row.category_slug,
      categoryName: row.category_name,
      productType: normalizeProductType(row.product_type),
      imageUrl,
      imageAlt: row.primary_image_alt ?? row.title,
      originalPriceMinor,
      salePriceMinor,
      currency: "INR",
      discountPercent,
      stockStatus: lifecycle.effectiveStockStatus,
      primaryOfferId: row.primary_offer_id,
      marketplaceCode: row.primary_marketplace_code,
      marketplaceName: row.primary_marketplace_name ?? "Verified Listing",
      sellerName: row.primary_seller_name,
      sellerRating: row.primary_seller_rating,
      productRating: row.product_rating,
      productRatingCount: row.product_rating_count,
      ratingSource: null,
      availableSizes: row.available_sizes ?? [],
      availableColors: row.available_colors ?? [],
      isFixture: false,
      externalFallbackUrl: resolveExternalFallbackUrl(row.slug),
      dealStatus: lifecycle.effectiveLifecycle,
      isVerifiedFresh: lifecycle.isVerifiedFresh,
      isStale: lifecycle.isStale,
      lastCheckedAt: row.primary_last_checked_at,
      offerExpiry: row.primary_offer_expiry,
      featuredStatus: row.featured_status,
      editorialLabels: row.editorial_labels ?? [],
      trendingScore: row.trending_score,
      hasRecentPriceDrop: row.has_recent_price_drop,
      publishedAt: row.published_at,
      evaluatedAtMs: Date.now(),
    };
  });

  const activeCategories = (categoriesRes.data ?? []).filter(
    (cat) => !query.department || cat.department === query.department,
  );

  const sizeSet = new Set<string>();
  const colorSet = new Set<string>();
  for (const v of variantsRes.data ?? []) {
    if (v.size_code && v.size_code.trim().length > 0) {
      sizeSet.add(v.size_code.trim());
    }
    if (v.color_name && v.color_name.trim().length > 0) {
      colorSet.add(v.color_name.trim());
    }
  }

  const facets: DiscoverySearchFacets = {
    categories: activeCategories.map((c) => ({
      value: c.slug,
      label: c.name,
    })),
    brands: (brandsRes.data ?? []).map((b) => ({
      value: b.slug,
      label: b.name,
    })),
    marketplaces: (marketplacesRes.data ?? []).map((m) => ({
      value: m.code,
      label: m.name,
    })),
    sizes: Array.from(sizeSet).sort((a, b) => a.localeCompare(b)),
    colors: Array.from(colorSet).sort((a, b) => a.localeCompare(b)),
    hasRatedProducts: (ratedCountRes.count ?? 0) > 0,
  };

  return {
    dataMode: "database",
    items,
    totalItems,
    currentPage: Math.min(safePage, totalPages),
    totalPages,
    pageSize: safeLimit,
    facets,
  };
}

export async function getPopularSearchTermsDb(
  client: AppSupabaseClient,
  limit = 8,
): Promise<PopularSearchTerm[]> {
  const { data, error } = await client.rpc("get_popular_search_terms", {
    max_count: Math.min(Math.max(limit, 1), 20),
  });

  if (error) {
    throw mapDatabaseError(error, "getPopularSearchTermsDb");
  }

  return (data ?? []).map((row) => ({
    queryText: row.query_text,
    searchCount: Number(row.search_count),
  }));
}

export async function getSearchSuggestionsDb(
  client: AppSupabaseClient,
  params: { q: string; userId?: string | null; limit?: number },
): Promise<SearchSuggestionsResult> {
  const term = params.q.trim();
  const safeLimit = Math.min(Math.max(params.limit ?? 6, 1), 12);

  const [popularSearches, recentHistory] = await Promise.all([
    getPopularSearchTermsDb(client, 6).catch(() => []),
    params.userId
      ? listSearchHistory(client, params.userId, 6).catch(() => [])
      : Promise.resolve([]),
  ]);

  const seenRecent = new Set<string>();
  const recentSearches: string[] = [];
  for (const row of recentHistory) {
    const clean = row.query_text.trim();
    const key = clean.toLowerCase();
    if (clean.length > 0 && !seenRecent.has(key)) {
      seenRecent.add(key);
      recentSearches.push(clean);
    }
  }

  if (term.length < 2) {
    return {
      suggestions: [],
      popularSearches,
      recentSearches,
    };
  }

  const sanitizedPattern = `%${term.replace(/[%_]/g, "")}%`;
  const [productsRes, brandsRes, categoriesRes] = await Promise.all([
    client
      .from("products")
      .select(
        `
        slug,
        title,
        brand:brands!inner ( name ),
        category:categories!inner ( name )
      `,
      )
      .eq("publishing_status", "PUBLISHED")
      .eq("is_demo", false)
      .ilike("title", sanitizedPattern)
      .limit(safeLimit),
    client
      .from("brands")
      .select("slug, name")
      .eq("is_active", true)
      .ilike("name", sanitizedPattern)
      .limit(4),
    client
      .from("categories")
      .select("slug, name, department")
      .eq("is_active", true)
      .ilike("name", sanitizedPattern)
      .limit(4),
  ]);

  const suggestions: SearchSuggestionItem[] = [];
  for (const p of productsRes.data ?? []) {
    suggestions.push({
      type: "product",
      label: p.title,
      subLabel: `${p.brand.name} • ${p.category.name}`,
      href: `/product/${encodeURIComponent(p.slug)}`,
    });
  }
  for (const b of brandsRes.data ?? []) {
    suggestions.push({
      type: "brand",
      label: b.name,
      subLabel: "Brand",
      href: `/search?brand=${encodeURIComponent(b.slug)}`,
    });
  }
  for (const c of categoriesRes.data ?? []) {
    suggestions.push({
      type: "category",
      label: c.name,
      subLabel: c.department,
      href: `/men/${encodeURIComponent(c.department)}/${encodeURIComponent(c.slug)}`,
    });
  }

  return {
    suggestions: suggestions.slice(0, 10),
    popularSearches,
    recentSearches,
  };
}

export async function getProductDetailBySlugDb(
  client: AppSupabaseClient,
  rawSlug: string,
  supabaseUrl?: string,
): Promise<DiscoveryProductDetail | null> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug) {
    return null;
  }

  const { data: product, error } = await client
    .from("products")
    .select(
      `
      *,
      brand:brands!inner ( id, slug, name ),
      category:categories!inner ( id, slug, name, department )
    `,
    )
    .eq("slug", cleanSlug)
    .eq("publishing_status", "PUBLISHED")
    .eq("is_demo", false)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getProductDetailBySlugDb");
  }
  if (!product) {
    return null;
  }

  const nowIso = new Date().toISOString();

  const [
    offersRes,
    variantsRes,
    imagesRes,
    tagsRes,
    priceHistoryRes,
    dealEventsRes,
    externalReviewsRes,
    userFeedbackRes,
    similarSearchRes,
  ] = await Promise.all([
    client
      .from("product_offers")
      .select(
        `
        *,
        marketplace:marketplaces!inner ( id, code, name, is_active )
      `,
      )
      .eq("product_id", product.id)
      .eq("is_active", true)
      .eq("is_demo", false)
      .in("sync_status", ["ACTIVE", "STALE"])
      .in("deal_status", ["ACTIVE", "NEEDS_VERIFICATION"])
      .eq("marketplace.is_active", true)
      .or(`offer_expiry.is.null,offer_expiry.gt.${nowIso}`)
      .order("selling_price", { ascending: true }),
    client
      .from("product_variants")
      .select("*")
      .eq("product_id", product.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("variant_label", { ascending: true }),
    client
      .from("product_images")
      .select("*")
      .eq("product_id", product.id)
      .order("is_primary", { ascending: false })
      .order("sort_order", { ascending: true }),
    client.from("product_tags").select("tag").eq("product_id", product.id),
    client
      .from("price_history")
      .select(
        `
        *,
        marketplace:marketplaces ( code, name )
      `,
      )
      .eq("product_id", product.id)
      .order("observed_at", { ascending: false })
      .limit(20),
    client
      .from("deal_events")
      .select(
        `
        *,
        marketplace:marketplaces ( name )
      `,
      )
      .eq("product_id", product.id)
      .order("detected_at", { ascending: false })
      .limit(12),
    client
      .from("external_product_reviews")
      .select(
        `
        *,
        marketplace:marketplaces ( name )
      `,
      )
      .eq("product_id", product.id)
      .order("published_at", { ascending: false }),
    client
      .from("dapper_drop_product_feedback")
      .select("id, product_id, fit_feedback, comment, created_at")
      .eq("product_id", product.id)
      .eq("status", "PUBLISHED")
      .order("created_at", { ascending: false })
      .limit(25),
    searchDiscoveryProductsDb(
      client,
      {
        department: normalizeDepartment(product.category.department),
        category: product.category.slug,
        availability: "ALL",
        sort: "recommended",
        page: 1,
        limit: 8,
      },
      supabaseUrl,
    ),
  ]);

  const mappedOffers: DiscoveryProductOffer[] = (offersRes.data ?? [])
    .map((offer) => {
      const sellingPriceMinor = toMinorUnits(offer.selling_price);
      const mrpMinor = offer.mrp !== null ? toMinorUnits(offer.mrp) : null;
      const lifecycle = resolveEffectiveOfferLifecycle({
        dealStatus: offer.deal_status,
        isActive: offer.is_active,
        stockStatus: normalizeStockStatus(offer.stock_status),
        lastCheckedAt: offer.last_checked_at,
        verifiedUntil: offer.verified_until,
        offerExpiry: offer.offer_expiry,
        staleAfterHours: offer.stale_after_hours,
      });
      return {
        offerId: offer.id,
        marketplaceId: offer.marketplace.id,
        marketplaceCode: offer.marketplace.code,
        marketplaceName: offer.marketplace.name,
        sellingPriceMinor,
        mrpMinor,
        discountPercent: buildOfferDiscountPercent(
          sellingPriceMinor,
          mrpMinor,
          offer.discount_percent,
        ),
        currency: normalizeCurrency(offer.currency),
        stockStatus: lifecycle.effectiveStockStatus,
        sellerName: offer.seller_name,
        sellerRating: offer.seller_rating,
        sellerRatingCount: offer.seller_rating_count,
        sourceLastUpdatedAt: offer.source_last_updated_at,
        lastCheckedAt: offer.last_checked_at,
        offerExpiry: offer.offer_expiry,
        dataSource: offer.data_source,
        isDemo: offer.is_demo,
        dealStatus: lifecycle.effectiveLifecycle,
        isVerifiedFresh: lifecycle.isVerifiedFresh,
        isStale: lifecycle.isStale,
        verifiedUntil: offer.verified_until,
        staleAfterHours: offer.stale_after_hours,
      };
    })
    .sort((a, b) => {
      const aStock = a.stockStatus === "in_stock" ? 0 : 1;
      const bStock = b.stockStatus === "in_stock" ? 0 : 1;
      return aStock - bStock || a.sellingPriceMinor - b.sellingPriceMinor;
    });

  const primaryOffer = mappedOffers[0] ?? null;

  const mappedImages: DiscoveryProductMedia[] = (imagesRes.data ?? [])
    .map((img) => {
      const url = resolveMediaUrl(
        supabaseUrl,
        img.external_url,
        img.storage_bucket,
        img.storage_path,
      );
      if (!url) {
        return null;
      }
      return {
        url,
        altText: img.alt_text,
        isPrimary: img.is_primary,
        mediaKind: img.media_kind === "ORBIT_360" ? "ORBIT_360" : "PHOTO",
        viewAngle: img.view_angle,
      };
    })
    .filter((entry): entry is DiscoveryProductMedia => entry !== null);

  const mappedVariants: DiscoveryProductVariant[] = (variantsRes.data ?? []).map(
    (v) => ({
      id: v.id,
      sku: v.sku,
      label: v.variant_label,
      sizeCode: v.size_code,
      colorName: v.color_name,
      colorHex: v.color_hex,
      inventoryQuantity: v.inventory_quantity,
    }),
  );

  const availableSizes = Array.from(
    new Set(
      mappedVariants
        .map((v) => v.sizeCode)
        .filter((s): s is string => typeof s === "string" && s.length > 0),
    ),
  );
  const availableColors = Array.from(
    new Set(
      mappedVariants
        .map((v) => v.colorName)
        .filter((c): c is string => typeof c === "string" && c.length > 0),
    ),
  );

  const hasRecentPriceDrop = (dealEventsRes.data ?? []).some((ev) => {
    if (ev.event_type !== "PRICE_DROP") {
      return false;
    }
    const detectedMs = Date.parse(ev.detected_at);
    return (
      Number.isFinite(detectedMs) && Date.now() - detectedMs <= 7 * 24 * 60 * 60 * 1000
    );
  });

  const primaryImage = mappedImages[0] ?? null;
  const item: DiscoveryCatalogItem = {
    id: product.id,
    slug: product.slug,
    title: product.title,
    description: product.description,
    brandId: product.brand.id,
    brand: product.brand.name,
    brandSlug: product.brand.slug,
    department: normalizeDepartment(product.category.department),
    categorySlug: product.category.slug,
    categoryName: product.category.name,
    productType: normalizeProductType(product.product_type),
    imageUrl: primaryImage?.url ?? null,
    imageAlt: primaryImage?.altText ?? product.title,
    originalPriceMinor: primaryOffer?.mrpMinor ?? primaryOffer?.sellingPriceMinor ?? 0,
    salePriceMinor: primaryOffer?.sellingPriceMinor ?? 0,
    currency: primaryOffer?.currency ?? "INR",
    discountPercent: primaryOffer?.discountPercent ?? 0,
    stockStatus: primaryOffer?.stockStatus ?? "unknown",
    primaryOfferId: primaryOffer?.offerId ?? null,
    marketplaceCode: primaryOffer?.marketplaceCode ?? null,
    marketplaceName: primaryOffer?.marketplaceName ?? "Catalog Entry",
    sellerName: primaryOffer?.sellerName ?? null,
    sellerRating: primaryOffer?.sellerRating ?? null,
    productRating: product.product_rating,
    productRatingCount: product.product_rating_count,
    ratingSource: product.rating_source,
    availableSizes,
    availableColors,
    isFixture: false,
    externalFallbackUrl: resolveExternalFallbackUrl(product.slug),
    dealStatus: primaryOffer?.dealStatus,
    isVerifiedFresh: primaryOffer?.isVerifiedFresh,
    isStale: primaryOffer?.isStale,
    lastCheckedAt: primaryOffer?.lastCheckedAt ?? null,
    offerExpiry: primaryOffer?.offerExpiry ?? null,
    featuredStatus: product.featured_status,
    editorialLabels: product.editorial_labels,
    hasRecentPriceDrop,
    publishedAt: product.published_at,
    evaluatedAtMs: Date.now(),
  };

  const similarProducts = similarSearchRes.items
    .filter((candidate) => candidate.id !== product.id)
    .slice(0, 4);

  const modelFormat =
    product.model_3d_url &&
    (product.model_3d_format === "GLB" || product.model_3d_format === "GLTF")
      ? product.model_3d_format
      : null;

  return {
    item,
    images: mappedImages,
    variants: mappedVariants,
    offers: mappedOffers,
    specifications: parseSpecificationsJson(product.specifications),
    tags: (tagsRes.data ?? []).map((t) => t.tag),
    model3dUrl: modelFormat ? product.model_3d_url : null,
    model3dFormat: modelFormat,
    priceHistory: (priceHistoryRes.data ?? []).map((ph) => ({
      id: ph.id,
      offerId: ph.offer_id,
      marketplaceCode: ph.marketplace?.code ?? null,
      marketplaceName: ph.marketplace?.name ?? "Partner Retailer",
      previousPriceMinor:
        ph.previous_price !== null ? toMinorUnits(ph.previous_price) : null,
      newPriceMinor: toMinorUnits(ph.new_price),
      currency: normalizeCurrency(ph.currency),
      observedAt: ph.observed_at,
      sourceReference: ph.source_reference,
    })),
    dealEvents: (dealEventsRes.data ?? []).map((ev) => ({
      id: ev.id,
      eventType: ev.event_type,
      marketplaceName: ev.marketplace?.name ?? "Marketplace",
      previousPriceMinor:
        ev.previous_price !== null ? toMinorUnits(ev.previous_price) : null,
      newPriceMinor: ev.new_price !== null ? toMinorUnits(ev.new_price) : null,
      discountPercent: ev.discount_percent,
      occurredAt: ev.detected_at,
    })),
    externalReviews: (externalReviewsRes.data ?? []).map((rev) => ({
      id: rev.id,
      sourceName: rev.source_name,
      sourceUrl: rev.source_url,
      authorLabel: rev.author_label,
      rating: rev.rating,
      summary: rev.summary,
      verifiedPurchase: rev.verified_purchase,
      publishedAt: rev.published_at,
      marketplaceName: rev.marketplace?.name ?? null,
    })),
    userFeedback: (userFeedbackRes.data ?? []).map((fb) => ({
      id: fb.id,
      productId: fb.product_id,
      fitFeedback: fb.fit_feedback,
      comment: fb.comment,
      createdAt: fb.created_at,
    })),
    similarProducts,
  };
}

export async function getDiscoveryItemsByIdentifiersDb(
  client: AppSupabaseClient,
  identifiers: readonly string[],
  supabaseUrl?: string,
): Promise<DiscoveryCompareItem[]> {
  const cleaned = Array.from(
    new Set(identifiers.map((v) => v.trim()).filter((v) => v.length > 0)),
  ).slice(0, 12);

  if (cleaned.length === 0) {
    return [];
  }

  const uuids = cleaned.filter((id) => uuidSchema.safeParse(id).success);
  const slugs = cleaned.filter((id) => !uuidSchema.safeParse(id).success);

  const orClauses: string[] = [];
  if (uuids.length > 0) {
    orClauses.push(`id.in.(${uuids.join(",")})`);
  }
  if (slugs.length > 0) {
    orClauses.push(`slug.in.(${slugs.join(",")})`);
  }

  const { data: products, error } = await client
    .from("products")
    .select(
      `
      *,
      brand:brands!inner ( id, slug, name ),
      category:categories!inner ( id, slug, name, department )
    `,
    )
    .eq("publishing_status", "PUBLISHED")
    .eq("is_demo", false)
    .or(orClauses.join(","));

  if (error) {
    throw mapDatabaseError(error, "getDiscoveryItemsByIdentifiersDb");
  }

  if (!products || products.length === 0) {
    return [];
  }

  const productIds = products.map((p) => p.id);
  const nowIso = new Date().toISOString();

  const [offersRes, imagesRes, variantsRes, historyRes] = await Promise.all([
    client
      .from("product_offers")
      .select(
        `
        *,
        marketplace:marketplaces!inner ( id, code, name, is_active )
      `,
      )
      .in("product_id", productIds)
      .eq("is_active", true)
      .eq("is_demo", false)
      .in("sync_status", ["ACTIVE", "STALE"])
      .in("deal_status", ["ACTIVE", "NEEDS_VERIFICATION"])
      .eq("marketplace.is_active", true)
      .or(`offer_expiry.is.null,offer_expiry.gt.${nowIso}`),
    client
      .from("product_images")
      .select("*")
      .in("product_id", productIds)
      .order("is_primary", { ascending: false })
      .order("sort_order", { ascending: true }),
    client
      .from("product_variants")
      .select("*")
      .in("product_id", productIds)
      .eq("is_active", true),
    client
      .from("price_history")
      .select("*")
      .in("product_id", productIds)
      .order("observed_at", { ascending: false }),
  ]);

  const compareItems = products.map((product): DiscoveryCompareItem => {
    const productOffers: DiscoveryProductOffer[] = (offersRes.data ?? [])
      .filter((o) => o.product_id === product.id)
      .map((offer) => {
        const sellingPriceMinor = toMinorUnits(offer.selling_price);
        const mrpMinor = offer.mrp !== null ? toMinorUnits(offer.mrp) : null;
        const lifecycle = resolveEffectiveOfferLifecycle({
          dealStatus: offer.deal_status,
          isActive: offer.is_active,
          stockStatus: normalizeStockStatus(offer.stock_status),
          lastCheckedAt: offer.last_checked_at,
          verifiedUntil: offer.verified_until,
          offerExpiry: offer.offer_expiry,
          staleAfterHours: offer.stale_after_hours,
        });
        return {
          offerId: offer.id,
          marketplaceId: offer.marketplace.id,
          marketplaceCode: offer.marketplace.code,
          marketplaceName: offer.marketplace.name,
          sellingPriceMinor,
          mrpMinor,
          discountPercent: buildOfferDiscountPercent(
            sellingPriceMinor,
            mrpMinor,
            offer.discount_percent,
          ),
          currency: normalizeCurrency(offer.currency),
          stockStatus: lifecycle.effectiveStockStatus,
          sellerName: offer.seller_name,
          sellerRating: offer.seller_rating,
          sellerRatingCount: offer.seller_rating_count,
          sourceLastUpdatedAt: offer.source_last_updated_at,
          lastCheckedAt: offer.last_checked_at,
          offerExpiry: offer.offer_expiry,
          dataSource: offer.data_source,
          isDemo: offer.is_demo,
          dealStatus: lifecycle.effectiveLifecycle,
          isVerifiedFresh: lifecycle.isVerifiedFresh,
          isStale: lifecycle.isStale,
          verifiedUntil: offer.verified_until,
          staleAfterHours: offer.stale_after_hours,
        };
      })
      .sort((a, b) => a.sellingPriceMinor - b.sellingPriceMinor);

    const primaryOffer = productOffers[0] ?? null;
    const productImage = (imagesRes.data ?? []).find(
      (img) => img.product_id === product.id,
    );
    const imageUrl = resolveMediaUrl(
      supabaseUrl,
      productImage?.external_url,
      productImage?.storage_bucket,
      productImage?.storage_path,
    );

    const productVariants = (variantsRes.data ?? []).filter(
      (v) => v.product_id === product.id,
    );
    const availableSizes = Array.from(
      new Set(
        productVariants
          .map((v) => v.size_code)
          .filter((s): s is string => typeof s === "string" && s.length > 0),
      ),
    );
    const availableColors = Array.from(
      new Set(
        productVariants
          .map((v) => v.color_name)
          .filter((c): c is string => typeof c === "string" && c.length > 0),
      ),
    );

    const latestHistory = (historyRes.data ?? []).find(
      (h) => h.product_id === product.id,
    );

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      description: product.description,
      brandId: product.brand.id,
      brand: product.brand.name,
      brandSlug: product.brand.slug,
      department: normalizeDepartment(product.category.department),
      categorySlug: product.category.slug,
      categoryName: product.category.name,
      productType: normalizeProductType(product.product_type),
      imageUrl,
      imageAlt: productImage?.alt_text ?? product.title,
      originalPriceMinor:
        primaryOffer?.mrpMinor ?? primaryOffer?.sellingPriceMinor ?? 0,
      salePriceMinor: primaryOffer?.sellingPriceMinor ?? 0,
      currency: primaryOffer?.currency ?? "INR",
      discountPercent: primaryOffer?.discountPercent ?? 0,
      stockStatus: primaryOffer?.stockStatus ?? "unknown",
      primaryOfferId: primaryOffer?.offerId ?? null,
      marketplaceCode: primaryOffer?.marketplaceCode ?? null,
      marketplaceName: primaryOffer?.marketplaceName ?? "Catalog Entry",
      sellerName: primaryOffer?.sellerName ?? null,
      sellerRating: primaryOffer?.sellerRating ?? null,
      productRating: product.product_rating,
      productRatingCount: product.product_rating_count,
      ratingSource: product.rating_source,
      availableSizes,
      availableColors,
      isFixture: false,
      externalFallbackUrl: resolveExternalFallbackUrl(product.slug),
      dealStatus: primaryOffer?.dealStatus,
      isVerifiedFresh: primaryOffer?.isVerifiedFresh,
      isStale: primaryOffer?.isStale,
      lastCheckedAt: primaryOffer?.lastCheckedAt ?? null,
      offerExpiry: primaryOffer?.offerExpiry ?? null,
      featuredStatus: product.featured_status,
      editorialLabels: product.editorial_labels,
      publishedAt: product.published_at,
      evaluatedAtMs: Date.now(),
      specifications: parseSpecificationsJson(product.specifications),
      offers: productOffers,
      latestPriceChange: latestHistory
        ? {
            previousPriceMinor:
              latestHistory.previous_price !== null
                ? toMinorUnits(latestHistory.previous_price)
                : null,
            newPriceMinor: toMinorUnits(latestHistory.new_price),
            observedAt: latestHistory.observed_at,
          }
        : null,
    };
  });

  // Preserve requested identifier order when possible
  const orderMap = new Map<string, number>();
  cleaned.forEach((key, idx) => {
    orderMap.set(key.toLowerCase(), idx);
  });

  return compareItems.sort((a, b) => {
    const idxA =
      orderMap.get(a.id.toLowerCase()) ?? orderMap.get(a.slug.toLowerCase()) ?? 999;
    const idxB =
      orderMap.get(b.id.toLowerCase()) ?? orderMap.get(b.slug.toLowerCase()) ?? 999;
    return idxA - idxB;
  });
}

export async function listPublishedBrandsWithCountsDb(
  client: AppSupabaseClient,
  supabaseUrl?: string,
): Promise<DiscoveryBrandSummary[]> {
  const [brandsRes, productsRes] = await Promise.all([
    client
      .from("brands")
      .select("*")
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("name", { ascending: true }),
    client
      .from("products")
      .select("brand_id")
      .eq("publishing_status", "PUBLISHED")
      .eq("is_demo", false),
  ]);

  if (brandsRes.error) {
    throw mapDatabaseError(brandsRes.error, "listPublishedBrandsWithCountsDb");
  }

  const countByBrandId = new Map<string, number>();
  for (const row of productsRes.data ?? []) {
    countByBrandId.set(row.brand_id, (countByBrandId.get(row.brand_id) ?? 0) + 1);
  }

  return (brandsRes.data ?? []).map((brand) => ({
    id: brand.id,
    slug: brand.slug,
    name: brand.name,
    description: brand.description,
    websiteUrl: brand.website_url,
    logoUrl: resolveStoragePublicUrl(
      supabaseUrl,
      "brand-assets",
      brand.logo_storage_path,
    ),
    isFeatured: brand.is_featured,
    publishedProductCount: countByBrandId.get(brand.id) ?? 0,
  }));
}

export async function listPublishedHomepageDataDb(
  client: AppSupabaseClient,
  supabaseUrl?: string,
): Promise<DiscoveryHomepagePayload> {
  const nowMs = Date.now();

  const [sectionsRes, bannersRes, collectionsRes, searchRes, brands] =
    await Promise.all([
      client
        .from("homepage_sections")
        .select("*")
        .eq("is_enabled", true)
        .order("display_order", { ascending: true }),
      client
        .from("banners")
        .select("*")
        .eq("publishing_status", "PUBLISHED")
        .order("sort_order", { ascending: true }),
      client
        .from("editorial_collections")
        .select("*")
        .eq("publishing_status", "PUBLISHED")
        .order("sort_order", { ascending: true }),
      searchDiscoveryProductsDb(
        client,
        {
          availability: "ALL",
          sort: "recommended",
          page: 1,
          limit: 48,
        },
        supabaseUrl,
      ),
      listPublishedBrandsWithCountsDb(client, supabaseUrl),
    ]);

  const sections: DiscoveryHomepageSectionRecord[] = (sectionsRes.data ?? [])
    .filter((sec) => {
      if (sec.starts_at && new Date(sec.starts_at).getTime() > nowMs) {
        return false;
      }
      if (sec.ends_at && new Date(sec.ends_at).getTime() <= nowMs) {
        return false;
      }
      return true;
    })
    .map((sec) => {
      const parsedConfig = homepageSectionConfigJsonSchema.safeParse(sec.config);
      return {
        sectionKey: sec.section_key,
        displayOrder: sec.display_order,
        isEnabled: sec.is_enabled,
        eyebrow: sec.eyebrow,
        title: sec.title,
        subtitle: sec.subtitle,
        ctaLabel: sec.cta_label,
        ctaHref: sec.cta_href,
        maxItems: sec.max_items,
        config: {
          pinnedProductIds: parsedConfig.success
            ? (parsedConfig.data.pinnedProductIds ?? [])
            : [],
          spotlightBrandIds: parsedConfig.success
            ? (parsedConfig.data.spotlightBrandIds ?? [])
            : [],
          pinnedCollectionSlugs: parsedConfig.success
            ? (parsedConfig.data.pinnedCollectionSlugs ?? [])
            : [],
        },
      };
    });

  const banners: DiscoveryBannerRecord[] = (bannersRes.data ?? [])
    .filter((banner) => {
      if (banner.starts_at && new Date(banner.starts_at).getTime() > nowMs) {
        return false;
      }
      if (banner.ends_at && new Date(banner.ends_at).getTime() <= nowMs) {
        return false;
      }
      return true;
    })
    .map((banner) => ({
      id: banner.id,
      slug: banner.slug,
      title: banner.title,
      subtitle: banner.subtitle,
      ctaLabel: banner.cta_label,
      ctaHref: banner.cta_href,
      placement: banner.placement,
      imageUrl: resolveStoragePublicUrl(
        supabaseUrl,
        banner.storage_bucket,
        banner.storage_path,
      ),
      isSponsored: banner.is_sponsored,
      sponsorName: banner.sponsor_name,
      sponsorshipDisclosure: banner.sponsorship_disclosure,
      campaignCode: banner.campaign_code,
    }));

  const collections: DiscoveryCollectionRecord[] = (collectionsRes.data ?? []).map(
    (col) => ({
      id: col.id,
      slug: col.slug,
      eyebrow: col.eyebrow,
      title: col.title,
      description: col.description,
      ctaLabel: col.cta_label,
      ctaHref: col.cta_href,
      imageUrl: resolveStoragePublicUrl(
        supabaseUrl,
        col.cover_storage_bucket,
        col.cover_storage_path,
      ),
      isSponsored: col.is_sponsored,
      sponsorName: col.sponsor_name,
      sponsorshipDisclosure: col.sponsorship_disclosure,
    }),
  );

  return {
    sections,
    banners,
    collections,
    products: searchRes.items,
    brands,
  };
}

export async function listRecentPriceHistoryFeedDb(
  client: AppSupabaseClient,
  limit = 24,
): Promise<DiscoveryPriceHistoryFeedEntry[]> {
  const { data, error } = await client
    .from("price_history")
    .select(
      `
      *,
      product:products!inner ( id, slug, title, publishing_status, is_demo ),
      marketplace:marketplaces ( name )
    `,
    )
    .eq("product.publishing_status", "PUBLISHED")
    .eq("product.is_demo", false)
    .order("observed_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 60));

  if (error) {
    throw mapDatabaseError(error, "listRecentPriceHistoryFeedDb");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    productId: row.product.id,
    productSlug: row.product.slug,
    productTitle: row.product.title,
    marketplaceName: row.marketplace?.name ?? "Partner Retailer",
    previousPriceMinor:
      row.previous_price !== null ? toMinorUnits(row.previous_price) : null,
    newPriceMinor: toMinorUnits(row.new_price),
    currency: normalizeCurrency(row.currency),
    observedAt: row.observed_at,
    sourceReference: row.source_reference,
  }));
}

export async function recordProductViewEventDb(
  client: AppSupabaseClient,
  params: {
    productId: string;
    userId?: string | null;
    referrerPath?: string | null;
  },
): Promise<boolean> {
  const validProductId = parseWithSchema(uuidSchema, params.productId);

  const { data: product, error: productError } = await client
    .from("products")
    .select("id")
    .eq("id", validProductId)
    .eq("publishing_status", "PUBLISHED")
    .eq("is_demo", false)
    .maybeSingle();

  if (productError || !product) {
    return false;
  }

  const safeReferrer =
    params.referrerPath && params.referrerPath.startsWith("/")
      ? params.referrerPath.slice(0, 200)
      : null;

  await client.from("product_view_events").insert({
    product_id: validProductId,
    user_id: params.userId ?? null,
    referrer_path: safeReferrer,
  });

  if (params.userId) {
    await recordRecentlyViewed(client, params.userId, validProductId);
  }

  return true;
}

export async function getBrandSummaryBySlugDb(
  client: AppSupabaseClient,
  rawSlug: string,
  supabaseUrl?: string,
): Promise<DiscoveryBrandSummary | null> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug) {
    return null;
  }

  const { data: brand, error } = await client
    .from("brands")
    .select("*")
    .eq("slug", cleanSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getBrandSummaryBySlugDb");
  }
  if (!brand) {
    return null;
  }

  const { count } = await client
    .from("products")
    .select("id", { head: true, count: "exact" })
    .eq("brand_id", brand.id)
    .eq("publishing_status", "PUBLISHED")
    .eq("is_demo", false);

  return {
    id: brand.id,
    slug: brand.slug,
    name: brand.name,
    description: brand.description,
    seoDescription: brand.seo_description,
    websiteUrl: brand.website_url,
    logoUrl: resolveStoragePublicUrl(
      supabaseUrl,
      "brand-assets",
      brand.logo_storage_path,
    ),
    isFeatured: brand.is_featured,
    publishedProductCount: count ?? 0,
  };
}

export async function listCrawlableCatalogForSitemapDb(
  client: AppSupabaseClient,
): Promise<{
  products: {
    slug: string;
    updatedAt: string;
    publishingStatus: string;
    isDemo: boolean;
    hasNonExpiredOffer: boolean;
  }[];
  brands: { slug: string; updatedAt: string; isActive: boolean }[];
  articles: {
    slug: string;
    updatedAt: string;
    publishedAt: string | null;
    scheduledFor: string | null;
    publishingStatus: string;
  }[];
}> {
  const nowIso = new Date().toISOString();
  const [productsRes, offersRes, brandsRes, articlesRes] = await Promise.all([
    client
      .from("products")
      .select("id, slug, updated_at, publishing_status, is_demo")
      .eq("publishing_status", "PUBLISHED")
      .eq("is_demo", false)
      .order("updated_at", { ascending: false })
      .limit(2000),
    client
      .from("product_offers")
      .select("product_id, deal_status, offer_expiry, is_active, is_demo")
      .eq("is_demo", false),
    client
      .from("brands")
      .select("slug, updated_at, is_active")
      .eq("is_active", true)
      .limit(1000),
    client
      .from("articles")
      .select("slug, updated_at, published_at, scheduled_for, publishing_status")
      .eq("publishing_status", "PUBLISHED")
      .limit(1000),
  ]);

  const offersByProduct = new Map<string, { total: number; eligible: number }>();
  const nowMs = Date.parse(nowIso);
  for (const offer of offersRes.data ?? []) {
    const existing = offersByProduct.get(offer.product_id) ?? {
      total: 0,
      eligible: 0,
    };
    existing.total += 1;
    const expiryMs = offer.offer_expiry ? Date.parse(offer.offer_expiry) : Number.NaN;
    const notExpired = !Number.isFinite(expiryMs) || expiryMs > nowMs;
    if (
      offer.is_active &&
      notExpired &&
      (offer.deal_status === "ACTIVE" || offer.deal_status === "NEEDS_VERIFICATION")
    ) {
      existing.eligible += 1;
    }
    offersByProduct.set(offer.product_id, existing);
  }

  return {
    products: (productsRes.data ?? []).map((p) => {
      const offerStats = offersByProduct.get(p.id);
      const hasNonExpiredOffer =
        !offerStats || offerStats.total === 0 || offerStats.eligible > 0;
      return {
        slug: p.slug,
        updatedAt: p.updated_at,
        publishingStatus: p.publishing_status,
        isDemo: p.is_demo,
        hasNonExpiredOffer,
      };
    }),
    brands: (brandsRes.data ?? []).map((b) => ({
      slug: b.slug,
      updatedAt: b.updated_at,
      isActive: b.is_active,
    })),
    articles: (articlesRes.data ?? []).map((a) => ({
      slug: a.slug,
      updatedAt: a.updated_at,
      publishedAt: a.published_at,
      scheduledFor: a.scheduled_for,
      publishingStatus: a.publishing_status,
    })),
  };
}

export async function listDapperDropFeedbackDb(
  client: AppSupabaseClient,
  productId: string,
): Promise<DiscoveryUserFeedbackItem[]> {
  const validProductId = parseWithSchema(uuidSchema, productId);
  const { data, error } = await client
    .from("dapper_drop_product_feedback")
    .select("id, product_id, fit_feedback, comment, created_at")
    .eq("product_id", validProductId)
    .eq("status", "PUBLISHED")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    throw mapDatabaseError(error, "listDapperDropFeedbackDb");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    productId: row.product_id,
    fitFeedback: row.fit_feedback,
    comment: row.comment,
    createdAt: row.created_at,
  }));
}

export async function upsertDapperDropFeedbackDb(
  client: AppSupabaseClient,
  userId: string,
  rawInput: CreateDapperDropFeedbackInput,
): Promise<DiscoveryUserFeedbackItem> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const input = parseWithSchema(
    createDapperDropFeedbackSchema,
    rawInput,
    "Invalid feedback submission.",
  );

  const { data, error } = await client
    .from("dapper_drop_product_feedback")
    .upsert(
      {
        product_id: input.productId,
        user_id: validUserId,
        fit_feedback: input.fitFeedback,
        comment: input.comment,
        status: "PUBLISHED",
      },
      { onConflict: "product_id,user_id" },
    )
    .select("id, product_id, fit_feedback, comment, created_at")
    .single();

  const saved = unwrapData(data, error, "upsertDapperDropFeedbackDb");
  return {
    id: saved.id,
    productId: saved.product_id,
    fitFeedback: saved.fit_feedback,
    comment: saved.comment,
    createdAt: saved.created_at,
  };
}
