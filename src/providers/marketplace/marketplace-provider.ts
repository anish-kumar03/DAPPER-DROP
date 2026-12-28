import { z } from "zod";
import type { Enums } from "@/lib/db/types";
import type {
  CurrencyCode,
  DepartmentSlug,
  StorefrontDepartment,
} from "@/types/domain";
import { ExternalProviderError } from "@/utils/errors";

export const marketplaceSearchQuerySchema = z.object({
  query: z.string().trim().min(1).max(120),
  department: z
    .enum(["menswear", "essentials", "footwear", "deal-discovery"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type MarketplaceSearchQuery = z.infer<typeof marketplaceSearchQuerySchema>;

export type MarketplaceProviderFailureReason =
  | "NOT_CONFIGURED"
  | "AUTH_FAILED"
  | "RATE_LIMITED"
  | "FEED_URL_EXPIRED"
  | "TIMEOUT"
  | "UPSTREAM_UNAVAILABLE"
  | "INVALID_RESPONSE";

export class MarketplaceProviderError extends ExternalProviderError {
  public readonly reason: MarketplaceProviderFailureReason;
  public readonly upstreamStatus?: number;
  public readonly retryAfterSeconds?: number;

  public constructor(
    provider: string,
    reason: MarketplaceProviderFailureReason,
    message: string,
    options?: {
      upstreamStatus?: number;
      retryAfterSeconds?: number;
      cause?: unknown;
    },
  ) {
    super(provider, message, options?.cause);
    this.reason = reason;
    this.upstreamStatus = options?.upstreamStatus;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export interface MarketplaceCategoryFeed {
  readonly externalCategoryId: string;
  readonly externalCategoryName: string;
  readonly apiVersion: string;
  readonly getFeedUrl: string;
  readonly deltaFeedUrl: string | null;
}

export interface MarketplaceProductVariant {
  readonly sku: string;
  readonly variantLabel: string;
  readonly sizeCode: string | null;
  readonly colorName: string | null;
}

export interface MarketplaceProductImage {
  readonly url: string;
  readonly isPrimary: boolean;
  readonly altText: string;
}

/**
 * Complete normalized product + offer record produced by any marketplace adapter.
 * Strictly separates seller attributes from product ratings (`productRating` is
 * null unless an official product-review API contract supplies verified metrics).
 */
export interface NormalizedMarketplaceProduct {
  readonly providerId: string;
  readonly marketplaceCode: string;
  readonly externalProductId: string;
  readonly title: string;
  readonly description: string | null;
  readonly brand: string;
  readonly departmentHint: StorefrontDepartment;
  readonly categoryPath: string;
  readonly externalCategoryName: string | null;
  readonly images: readonly MarketplaceProductImage[];
  readonly currency: CurrencyCode;
  readonly mrpDecimal: number | null;
  readonly sellingPriceDecimal: number;
  readonly discountPercent: number;
  readonly sourceProductUrl: string;
  readonly affiliateUrl: string;
  readonly variants: readonly MarketplaceProductVariant[];
  readonly stockStatus: Enums<"stock_status">;
  readonly sellerName: string | null;
  readonly productRating: null;
  readonly sourceLastUpdatedAt: string | null;
  readonly fetchedAt: string;
  readonly isDemo: boolean;
}

export interface NormalizedMarketplaceOffer {
  readonly providerId: string;
  readonly externalProductId: string;
  readonly title: string;
  readonly brand: string;
  readonly department: DepartmentSlug;
  readonly sourceProductUrl: string;
  readonly affiliateUrl: string;
  readonly imageUrl: string | null;
  readonly currency: CurrencyCode;
  readonly originalPriceMinor: number;
  readonly salePriceMinor: number;
  readonly discountPercent: number;
  readonly inStock: boolean;
  readonly stockStatus: Enums<"stock_status">;
  readonly sellerName: string | null;
  readonly sourceLastUpdatedAt: string | null;
  readonly fetchedAt: string;
  readonly isDemo: boolean;
}

export interface NormalizedMarketplaceOfferCampaign {
  readonly providerId: string;
  readonly offerKind: "ALL" | "DOTD";
  readonly title: string;
  readonly description: string | null;
  readonly affiliateUrl: string;
  readonly category: string | null;
  readonly imageUrl: string | null;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly isLive: boolean;
  readonly isDemo: boolean;
}

export interface MarketplaceProductPage {
  readonly items: readonly NormalizedMarketplaceProduct[];
  readonly nextUrl: string | null;
  readonly validTill: string | null;
  readonly rejectedCount: number;
  readonly rejectionMessages: readonly string[];
}

export interface MarketplaceProvider {
  readonly providerId: string;
  readonly marketplaceCode: string;
  readonly displayName: string;
  readonly isMock: boolean;

  isConfigured(): boolean;
  getProviderCategories(): Promise<readonly MarketplaceCategoryFeed[]>;
  getProductFeed(params: { feedUrl: string }): Promise<MarketplaceProductPage>;
  getDeltaFeed(params: { deltaFeedUrl: string }): Promise<MarketplaceProductPage>;
  searchProducts(query: MarketplaceSearchQuery): Promise<MarketplaceProductPage>;
  getProduct(externalProductId: string): Promise<NormalizedMarketplaceProduct | null>;
  getOffers(params?: {
    kind?: "ALL" | "DOTD";
  }): Promise<readonly NormalizedMarketplaceOfferCampaign[]>;
  normalizeProduct(rawProduct: unknown): NormalizedMarketplaceProduct | null;
  normalizeOffer(rawProduct: unknown): NormalizedMarketplaceOffer | null;
  generateAffiliateUrl(rawUrl: string): string;
  searchOffers(query: MarketplaceSearchQuery): Promise<NormalizedMarketplaceOffer[]>;
}
