import { z } from "zod";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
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
  maxPrice: z.coerce.number().int().positive().max(1_000_000).optional(),
  minDiscount: z.coerce.number().int().min(0).max(95).optional(),
  inStockOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  sort: z
    .enum(["featured", "discount_desc", "price_asc", "price_desc", "newest"])
    .default("featured"),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

export type ParsedCatalogQuery = z.infer<typeof catalogSearchParamsSchema>;

export interface FilterProductsOptions {
  readonly q?: string;
  readonly department?: StorefrontDepartment;
  readonly category?: string;
  readonly brand?: string;
  readonly maxPriceInr?: number;
  readonly minDiscountPercent?: number;
  readonly inStockOnly?: boolean;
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
): ParsedCatalogQuery {
  const flattened: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flattened[key] = Array.isArray(value) ? value[0] : value;
  }
  if (forcedDepartment) {
    flattened.department = forcedDepartment;
  }

  const parsed = catalogSearchParamsSchema.safeParse(flattened);
  if (parsed.success) {
    return parsed.data;
  }

  return {
    department: forcedDepartment,
    inStockOnly: false,
    sort: "featured",
    page: 1,
  };
}

export function filterAndSortProducts(
  products: readonly CatalogProductFixture[],
  options: FilterProductsOptions,
): readonly CatalogProductFixture[] {
  const normalizedQuery = options.q?.trim().toLowerCase() ?? "";
  const normalizedCategory = options.category?.trim().toLowerCase() ?? "";
  const normalizedBrand = options.brand?.trim().toLowerCase() ?? "";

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

    if (options.maxPriceInr !== undefined) {
      if (product.salePriceMinor > options.maxPriceInr * 100) {
        return false;
      }
    }

    if (options.minDiscountPercent !== undefined) {
      if (getDiscountPercent(product) < options.minDiscountPercent) {
        return false;
      }
    }

    if (options.inStockOnly && !isAvailableStock(product.stockStatus)) {
      return false;
    }

    if (normalizedQuery) {
      const searchable = [
        product.title,
        product.brand,
        product.subcategoryLabel,
        product.department,
        ...product.tags,
      ]
        .join(" ")
        .toLowerCase();

      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (options.sort ?? "featured") {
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
      sorted.sort((a, b) => Number(b.isRecentlyAdded) - Number(a.isRecentlyAdded));
      break;
    case "featured":
    default:
      sorted.sort((a, b) => Number(b.isTodaysBest) - Number(a.isTodaysBest));
      break;
  }

  return sorted;
}

export function paginateItems<TItem>(
  items: readonly TItem[],
  page = 1,
  pageSize = 8,
): PaginatedResult<TItem> {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;

  return {
    items: items.slice(startIndex, startIndex + safePageSize),
    totalItems,
    currentPage,
    totalPages,
    pageSize: safePageSize,
  };
}
