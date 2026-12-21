import type { DealLifecycleStatus } from "@/features/deals/utils/deal-lifecycle";
import type {
  CurrencyCode,
  DepartmentSlug,
  SortOption,
  StockStatus,
  StorefrontDepartment,
} from "@/types/domain";

export type DiscoveryAvailabilityFilter = "ALL" | "IN_STOCK" | "OUT_OF_STOCK";

export interface ParsedDiscoveryQuery {
  readonly q?: string;
  readonly department?: StorefrontDepartment;
  readonly category?: string;
  readonly brand?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly minDiscount?: number;
  readonly maxDiscount?: number;
  readonly marketplace?: string;
  readonly availability: DiscoveryAvailabilityFilter;
  readonly size?: string;
  readonly color?: string;
  readonly minRating?: number;
  readonly sort: SortOption;
  readonly page: number;
  readonly limit: number;
}

export interface DiscoveryProductSpecification {
  readonly key: string;
  readonly label?: string;
  readonly value: string;
  readonly group?: string;
}

export interface DiscoveryProductMedia {
  readonly url: string;
  readonly altText: string;
  readonly isPrimary: boolean;
  readonly mediaKind: "PHOTO" | "ORBIT_360";
  readonly viewAngle: number | null;
}

export interface DiscoveryProductVariant {
  readonly id: string;
  readonly sku: string;
  readonly label: string;
  readonly sizeCode: string | null;
  readonly colorName: string | null;
  readonly colorHex: string | null;
  readonly inventoryQuantity: number | null;
}

export interface DiscoveryProductOffer {
  readonly offerId: string;
  readonly marketplaceId: string;
  readonly marketplaceCode: string;
  readonly marketplaceName: string;
  readonly sellingPriceMinor: number;
  readonly mrpMinor: number | null;
  readonly discountPercent: number;
  readonly currency: CurrencyCode;
  readonly stockStatus: StockStatus;
  readonly sellerName: string | null;
  readonly sellerRating: number | null;
  readonly sellerRatingCount: number | null;
  readonly sourceLastUpdatedAt: string | null;
  readonly lastCheckedAt: string | null;
  readonly offerExpiry: string | null;
  readonly dataSource: "API_FEED" | "ADMIN_MANUAL" | "PARTNER_EXPORT";
  readonly isDemo: boolean;
  readonly dealStatus?: DealLifecycleStatus;
  readonly isVerifiedFresh?: boolean;
  readonly isStale?: boolean;
  readonly verifiedUntil?: string | null;
  readonly staleAfterHours?: number;
}

export interface DiscoveryCatalogItem {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string | null;
  readonly brandId: string | null;
  readonly brand: string;
  readonly brandSlug: string;
  readonly department: StorefrontDepartment;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly productType: "AFFILIATE" | "MANUAL" | "OWNED";
  readonly imageUrl: string | null;
  readonly imageAlt: string;
  readonly originalPriceMinor: number;
  readonly salePriceMinor: number;
  readonly currency: CurrencyCode;
  readonly discountPercent: number;
  readonly stockStatus: StockStatus;
  readonly primaryOfferId: string | null;
  readonly marketplaceCode: string | null;
  readonly marketplaceName: string | null;
  readonly sellerName: string | null;
  readonly sellerRating: number | null;
  readonly productRating: number | null;
  readonly productRatingCount: number | null;
  readonly ratingSource: string | null;
  readonly availableSizes: readonly string[];
  readonly availableColors: readonly string[];
  readonly isFixture: boolean;
  readonly externalFallbackUrl: string;
  readonly dealStatus?: DealLifecycleStatus;
  readonly isVerifiedFresh?: boolean;
  readonly isStale?: boolean;
  readonly lastCheckedAt?: string | null;
  readonly offerExpiry?: string | null;
  readonly featuredStatus?: "NONE" | "FEATURED" | "TRENDING" | "HERO";
  readonly editorialLabels?: readonly string[];
  readonly trendingScore?: number;
  readonly hasRecentPriceDrop?: boolean;
  readonly publishedAt?: string | null;
  readonly evaluatedAtMs?: number;
}

export interface DiscoveryFacetOption {
  readonly value: string;
  readonly label: string;
  readonly count?: number;
}

export interface DiscoverySearchFacets {
  readonly categories: readonly DiscoveryFacetOption[];
  readonly brands: readonly DiscoveryFacetOption[];
  readonly marketplaces: readonly DiscoveryFacetOption[];
  readonly sizes: readonly string[];
  readonly colors: readonly string[];
  readonly hasRatedProducts: boolean;
}

export interface DiscoverySearchResponse {
  readonly dataMode: "database" | "fixture";
  readonly items: readonly DiscoveryCatalogItem[];
  readonly totalItems: number;
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageSize: number;
  readonly facets: DiscoverySearchFacets;
}

export interface PopularSearchTerm {
  readonly queryText: string;
  readonly searchCount: number;
}

export interface SearchSuggestionItem {
  readonly type: "product" | "brand" | "category";
  readonly label: string;
  readonly subLabel?: string;
  readonly href: string;
}

export interface SearchSuggestionsResult {
  readonly suggestions: readonly SearchSuggestionItem[];
  readonly popularSearches: readonly PopularSearchTerm[];
  readonly recentSearches: readonly string[];
}

export interface SearchProvider {
  readonly providerId: string;
  searchCatalog(query: ParsedDiscoveryQuery): Promise<DiscoverySearchResponse>;
  getSuggestions(params: {
    q: string;
    userId?: string | null;
  }): Promise<SearchSuggestionsResult>;
  getPopularSearches(limit?: number): Promise<readonly PopularSearchTerm[]>;
}

export type DepartmentFilterSlug = DepartmentSlug;
