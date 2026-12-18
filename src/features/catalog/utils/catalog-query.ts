import { z } from "zod";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
import type {
  DiscoveryAvailabilityFilter,
  DiscoveryCatalogItem,
  ParsedDiscoveryQuery,
} from "@/providers/search/search-provider";
import type {
  CatalogProductFixture,
  SortOption,
  StockStatus,
  StorefrontDepartment,
} from "@/types/domain";

export const catalogSearchParamsSchema = z.object({
  q: z.string().trim().max(120).optional(),
  department: z.enum(["clothing", "shoes", "accessories", "grooming"]).optional(),
  category: z.string().trim().max(60).optional(),
  brand: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
  maxPrice: z.coerce.number().int().positive().max(1_000_000).optional(),
  minDiscount: z.coerce.number().int().min(0).max(95).optional(),
  maxDiscount: z.coerce.number().int().min(0).max(100).optional(),
  marketplace: z.string().trim().max(60).optional(),
  availability: z.enum(["ALL", "IN_STOCK", "OUT_OF_STOCK"]).optional(),
  inStockOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  size: z.string().trim().max(32).optional(),
  color: z.string().trim().max(48).optional(),
  minRating: z.coerce.number().finite().min(0).max(5).optional(),
  sort: z
    .enum([
      "featured",
      "recommended",
      "newest",
      "price_asc",
      "price_desc",
      "discount_desc",
      "popular",
      "trending",
    ])
    .default("recommended"),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

export type ParsedCatalogQuery = {
  q?: string;
  department?: StorefrontDepartment;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  maxDiscount?: number;
  marketplace?: string;
  availability: DiscoveryAvailabilityFilter;
  inStockOnly: boolean;
  size?: string;
  color?: string;
  minRating?: number;
  sort: SortOption;
  page: number;
};

export interface FilterProductsOptions {
  readonly q?: string;
  readonly department?: StorefrontDepartment;
  readonly category?: string;
  readonly brand?: string;
  readonly minPriceInr?: number;
  readonly maxPriceInr?: number;
  readonly minDiscountPercent?: number;
  readonly maxDiscountPercent?: number;
  readonly marketplace?: string;
  readonly inStockOnly?: boolean;
  readonly availability?: DiscoveryAvailabilityFilter;
  readonly size?: string;
  readonly color?: string;
  readonly minRating?: number;
  readonly sort?: SortOption;
}

export interface PaginatedResult<TItem> {
  readonly items: readonly TItem[];
  readonly totalItems: number;
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageSize: number;
}

function getDiscountPercent(product: CatalogProductFixture): number {
  return calculateDealMetrics(product.originalPriceMinor, product.salePriceMinor)
    .discountPercent;
}

function isAvailableStock(status: StockStatus): boolean {
  return status === "in_stock" || status === "low_stock";
}

export function parseCatalogQueryParams(
  raw: Record<string, string | string[] | undefined>,
  forcedDepartment?: StorefrontDepartment,
  forcedCategory?: string,
): ParsedCatalogQuery {
  const flattened: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flattened[key] = Array.isArray(value) ? value[0] : value;
  }
  if (forcedDepartment) {
    flattened.department = forcedDepartment;
  }
  if (forcedCategory) {
    flattened.category = forcedCategory;
  }

  // Normalize minPrice <= maxPrice cleanly when user enters inverted bounds
  const parsed = catalogSearchParamsSchema.safeParse(flattened);
  if (parsed.success) {
    const data = parsed.data;
    const minPrice =
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
        ? data.maxPrice
        : data.minPrice;
    const availability: DiscoveryAvailabilityFilter =
      data.availability ?? (data.inStockOnly ? "IN_STOCK" : "ALL");

    // Preserve `"featured"` when explicitly absent in old calls ONLY by letting UI treat recommended/featured seamlessly
    const rawSortWasExplicit = typeof flattened.sort === "string";
    const resolvedSort: SortOption = rawSortWasExplicit ? data.sort : "featured";

    return {
      q: data.q || undefined,
      department: data.department,
      category: data.category || undefined,
      brand: data.brand || undefined,
      minPrice,
      maxPrice: data.maxPrice,
      minDiscount: data.minDiscount,
      maxDiscount: data.maxDiscount,
      marketplace: data.marketplace || undefined,
      availability,
      inStockOnly: availability === "IN_STOCK",
      size: data.size || undefined,
      color: data.color || undefined,
      minRating: data.minRating,
      sort: resolvedSort,
      page: data.page,
    };
  }

  return {
    department: forcedDepartment,
    category: forcedCategory,
    availability: "ALL",
    inStockOnly: false,
    sort: "featured",
    page: 1,
  };
}

export function toDiscoverySearchQuery(
  parsed: ParsedCatalogQuery,
  limit = 12,
): ParsedDiscoveryQuery {
  return {
    q: parsed.q,
    department: parsed.department,
    category: parsed.category,
    brand: parsed.brand,
    minPrice: parsed.minPrice,
    maxPrice: parsed.maxPrice,
    minDiscount: parsed.minDiscount,
    maxDiscount: parsed.maxDiscount,
    marketplace: parsed.marketplace,
    availability: parsed.availability,
    size: parsed.size,
    color: parsed.color,
    minRating: parsed.minRating,
    sort: parsed.sort,
    page: parsed.page,
    limit,
  };
}

export function fixtureToDiscoveryItem(
  fixture: CatalogProductFixture,
): DiscoveryCatalogItem {
  const metrics = calculateDealMetrics(
    fixture.originalPriceMinor,
    fixture.salePriceMinor,
  );
  return {
    id: fixture.id,
    slug: fixture.slug,
    title: fixture.title,
    description: fixture.highlights.join(" • "),
    brandId: null,
    brand: fixture.brand,
    brandSlug: fixture.brandSlug,
    department: fixture.department,
    categorySlug: fixture.subcategory,
    categoryName: fixture.subcategoryLabel,
    productType: "MANUAL",
    imageUrl: null,
    imageAlt: fixture.title,
    originalPriceMinor: fixture.originalPriceMinor,
    salePriceMinor: fixture.salePriceMinor,
    currency: fixture.currency,
    discountPercent: metrics.discountPercent,
    stockStatus: fixture.stockStatus,
    primaryOfferId: null,
    marketplaceCode: null,
    marketplaceName: fixture.retailerLabel,
    sellerName: null,
    sellerRating: null,
    productRating: fixture.fixtureRating,
    productRatingCount: fixture.fixtureRatingCount,
    ratingSource: null,
    availableSizes: fixture.sizes,
    availableColors: [],
    isFixture: true,
    externalFallbackUrl: fixture.externalUrl,
  };
}

export function filterAndSortProducts(
  products: readonly CatalogProductFixture[],
  options: FilterProductsOptions,
): readonly CatalogProductFixture[] {
  const normalizedQuery = options.q?.trim().toLowerCase() ?? "";
  const normalizedCategory = options.category?.trim().toLowerCase() ?? "";
  const normalizedBrand = options.brand?.trim().toLowerCase() ?? "";
  const normalizedSize = options.size?.trim().toLowerCase() ?? "";
  const normalizedMarketplace = options.marketplace?.trim().toLowerCase() ?? "";
  const availability =
    options.availability ?? (options.inStockOnly ? "IN_STOCK" : "ALL");

  const filtered = products.filter((product) => {
    if (options.department && product.department !== options.department) {
      return false;
    }

    if (
      normalizedCategory &&
      product.subcategory.toLowerCase() !== normalizedCategory &&
      !product.tags.some((tag) => tag.toLowerCase() === normalizedCategory)
    ) {
      return false;
    }

    if (normalizedBrand && product.brandSlug.toLowerCase() !== normalizedBrand) {
      return false;
    }

    if (options.minPriceInr !== undefined) {
      if (product.salePriceMinor < options.minPriceInr * 100) {
        return false;
      }
    }

    if (options.maxPriceInr !== undefined) {
      if (product.salePriceMinor > options.maxPriceInr * 100) {
        return false;
      }
    }

    const disc = getDiscountPercent(product);
    if (options.minDiscountPercent !== undefined && disc < options.minDiscountPercent) {
      return false;
    }
    if (options.maxDiscountPercent !== undefined && disc > options.maxDiscountPercent) {
      return false;
    }

    if (
      normalizedMarketplace &&
      !product.retailerLabel.toLowerCase().includes(normalizedMarketplace)
    ) {
      return false;
    }

    if (availability === "IN_STOCK" && !isAvailableStock(product.stockStatus)) {
      return false;
    }
    if (availability === "OUT_OF_STOCK" && product.stockStatus !== "out_of_stock") {
      return false;
    }

    if (
      normalizedSize &&
      !product.sizes.some((s) => s.toLowerCase() === normalizedSize)
    ) {
      return false;
    }

    if (
      options.minRating !== undefined &&
      (product.fixtureRating === null || product.fixtureRating < options.minRating)
    ) {
      return false;
    }

    if (normalizedQuery) {
      const searchableText = [
        product.title,
        product.brand,
        product.department,
        product.subcategoryLabel,
        ...product.highlights,
        ...product.tags,
      ]
        .join(" ")
        .toLowerCase();

      const terms = normalizedQuery.split(/\s+/).filter(Boolean);
      const matchesAllTerms = terms.every((term) => searchableText.includes(term));
      if (!matchesAllTerms) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (options.sort ?? "recommended") {
    case "price_asc":
      sorted.sort((a, b) => a.salePriceMinor - b.salePriceMinor);
      break;
    case "price_desc":
      sorted.sort((a, b) => b.salePriceMinor - a.salePriceMinor);
      break;
    case "discount_desc":
      sorted.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
      break;
    case "newest":
    case "trending":
    case "popular":
      sorted.sort(
        (a, b) =>
          Number(b.isRecentlyAdded) - Number(a.isRecentlyAdded) ||
          getDiscountPercent(b) - getDiscountPercent(a),
      );
      break;
    case "featured":
    case "recommended":
    default:
      sorted.sort((a, b) => Number(b.isTodaysBest) - Number(a.isTodaysBest));
      break;
  }

  return sorted;
}

export function paginateItems<TItem>(
  items: readonly TItem[],
  page: number,
  pageSize = 8,
): PaginatedResult<TItem> {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safePageSize;

  return {
    items: items.slice(start, start + safePageSize),
    totalItems,
    currentPage,
    totalPages,
    pageSize: safePageSize,
  };
}

export interface ComparisonCompatibilityResult {
  readonly compatible: boolean;
  readonly departments: readonly string[];
  readonly warning: string | null;
}

/**
 * Checks whether compared items belong to compatible storefront categories so
 * specifications line up meaningfully across compared rows.
 */
export function validateComparisonCompatibility(
  items: readonly {
    department: string;
    categorySlug?: string;
    categoryName?: string;
  }[],
): ComparisonCompatibilityResult {
  if (items.length <= 1) {
    return {
      compatible: true,
      departments: items.map((i) => i.department),
      warning: null,
    };
  }

  const uniqueDepartments = Array.from(
    new Set(items.map((item) => item.department.toLowerCase())),
  );

  if (uniqueDepartments.length > 1) {
    return {
      compatible: false,
      departments: uniqueDepartments,
      warning: `You are comparing items across ${uniqueDepartments.join(", ")} departments. Category-specific sizing and material specs differ across departments.`,
    };
  }

  const uniqueCategories = Array.from(
    new Set(
      items
        .map((item) => (item.categorySlug ?? "").toLowerCase())
        .filter((v) => v.length > 0),
    ),
  );

  if (uniqueCategories.length > 1) {
    return {
      compatible: true,
      departments: uniqueDepartments,
      warning: `Comparing different subcategories within ${uniqueDepartments[0]}. Some specification fields apply to only one subcategory.`,
    };
  }

  return {
    compatible: true,
    departments: uniqueDepartments,
    warning: null,
  };
}

export function buildDiscoveryQueryString(
  query: Partial<ParsedCatalogQuery>,
  overrides?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  const baseEntries: Record<string, string | undefined> = {
    q: query.q,
    category: query.category,
    brand: query.brand,
    minPrice: query.minPrice !== undefined ? String(query.minPrice) : undefined,
    maxPrice: query.maxPrice !== undefined ? String(query.maxPrice) : undefined,
    minDiscount:
      query.minDiscount !== undefined ? String(query.minDiscount) : undefined,
    maxDiscount:
      query.maxDiscount !== undefined ? String(query.maxDiscount) : undefined,
    marketplace: query.marketplace,
    availability:
      query.availability && query.availability !== "ALL"
        ? query.availability
        : undefined,
    size: query.size,
    color: query.color,
    minRating: query.minRating !== undefined ? String(query.minRating) : undefined,
    sort:
      query.sort && query.sort !== "featured" && query.sort !== "recommended"
        ? query.sort
        : undefined,
  };

  for (const [k, v] of Object.entries({ ...baseEntries, ...overrides })) {
    if (v && v.trim().length > 0) {
      params.set(k, v.trim());
    }
  }

  return params.toString();
}
