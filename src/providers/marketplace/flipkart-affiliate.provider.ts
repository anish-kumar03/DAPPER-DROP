import "server-only";

import { getServerEnv } from "@/config/env.server";
import type { Enums } from "@/lib/db/types";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  flipkartAllOffersResponseSchema,
  flipkartDotdOffersResponseSchema,
  flipkartFeedListingResponseSchema,
  flipkartProductEntrySchema,
  flipkartProductFeedEnvelopeSchema,
  type FlipkartOfferBanner,
  type FlipkartProductEntry,
} from "@/providers/marketplace/flipkart-affiliate.schemas";
import {
  MarketplaceProviderError,
  marketplaceSearchQuerySchema,
  type MarketplaceCategoryFeed,
  type MarketplaceProductImage,
  type MarketplaceProductPage,
  type MarketplaceProductVariant,
  type MarketplaceProvider,
  type MarketplaceSearchQuery,
  type NormalizedMarketplaceOffer,
  type NormalizedMarketplaceOfferCampaign,
  type NormalizedMarketplaceProduct,
} from "@/providers/marketplace/marketplace-provider";
import { computeOfferDiscountPercent } from "@/services/offer-pricing.service";
import type {
  CurrencyCode,
  DepartmentSlug,
  StorefrontDepartment,
} from "@/types/domain";
import { ConfigurationError } from "@/utils/errors";

const FLIPKART_API_ORIGIN = "https://affiliate-api.flipkart.net";
const FLIPKART_ALLOWED_FEED_HOSTS = new Set(["affiliate-api.flipkart.net"]);
const FLIPKART_ALLOWED_LINK_HOSTS = new Set([
  "flipkart.com",
  "www.flipkart.com",
  "dl.flipkart.com",
  "fkrt.it",
]);

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_MIN_REQUEST_SPACING_MS = 50; // Respect Flipkart 20 req/sec per affiliate limit

export interface FlipkartProviderOptions {
  readonly affiliateId?: string;
  readonly affiliateToken?: string;
  readonly fetchImpl?: typeof fetch;
  readonly nowImpl?: () => number;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly minRequestSpacingMs?: number;
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseTimestampIso(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (typeof value === "number") {
    const ms = value > 10_000_000_000 ? value : value * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const asNum = Number(value);
  if (Number.isFinite(asNum) && /^\d+$/.test(value.trim())) {
    const ms = asNum > 10_000_000_000 ? asNum : asNum * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapCategoryPathToDepartments(categoryPath: string): {
  storefront: StorefrontDepartment;
  legacy: DepartmentSlug;
} {
  const normalized = categoryPath.toLowerCase();
  if (
    normalized.includes("shoe") ||
    normalized.includes("footwear") ||
    normalized.includes("sneaker") ||
    normalized.includes("loafer") ||
    normalized.includes("sandal")
  ) {
    return { storefront: "shoes", legacy: "footwear" };
  }
  if (
    normalized.includes("groom") ||
    normalized.includes("skin") ||
    normalized.includes("trimmer") ||
    normalized.includes("perfume") ||
    normalized.includes("fragrance") ||
    normalized.includes("hair")
  ) {
    return { storefront: "grooming", legacy: "essentials" };
  }
  if (
    normalized.includes("watch") ||
    normalized.includes("wallet") ||
    normalized.includes("belt") ||
    normalized.includes("sunglass") ||
    normalized.includes("bag") ||
    normalized.includes("tie")
  ) {
    return { storefront: "accessories", legacy: "essentials" };
  }
  return { storefront: "clothing", legacy: "menswear" };
}

function resolveCurrency(rawCurrency: string | undefined): CurrencyCode {
  return rawCurrency?.trim().toUpperCase() === "USD" ? "USD" : "INR";
}

function extractOrderedImages(
  imageUrls: Record<string, string> | undefined,
  title: string,
): MarketplaceProductImage[] {
  if (!imageUrls) {
    return [];
  }
  const preferredKeys = ["800x800", "unknown", "400x400", "default", "200x200"];
  const seenUrls = new Set<string>();
  const images: MarketplaceProductImage[] = [];

  for (const key of preferredKeys) {
    const candidate = imageUrls[key];
    if (candidate && !seenUrls.has(candidate)) {
      seenUrls.add(candidate);
      images.push({
        url: candidate,
        isPrimary: images.length === 0,
        altText: title,
      });
    }
  }

  for (const candidate of Object.values(imageUrls)) {
    if (candidate && !seenUrls.has(candidate)) {
      seenUrls.add(candidate);
      images.push({
        url: candidate,
        isPrimary: images.length === 0,
        altText: title,
      });
    }
  }

  return images;
}

function stripTrackingParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("affid");
    parsed.searchParams.delete("affExtParam1");
    parsed.searchParams.delete("affExtParam2");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Server-only adapter for the official Flipkart Affiliate Product & Offer APIs.
 * Implements feed listing, category v1.1.0 feeds, delta feeds, keyword search,
 * product ID lookup, all offers / Deals of the Day, rate pacing (<= 20 req/sec),
 * URL expiry handling (validTill / HTTP 410), and non-duplicating affiliate links.
 */
export class FlipkartAffiliateProvider implements MarketplaceProvider {
  public readonly providerId = "flipkart-affiliate";
  public readonly marketplaceCode = "flipkart";
  public readonly displayName = "Flipkart Affiliate API";
  public readonly isMock = false;

  private readonly customAffiliateId?: string;
  private readonly customAffiliateToken?: string;
  private readonly fetchImpl: typeof fetch;
  private readonly nowImpl: () => number;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly minRequestSpacingMs: number;
  private lastRequestAtMs = 0;

  public constructor(options?: FlipkartProviderOptions) {
    this.customAffiliateId = options?.affiliateId;
    this.customAffiliateToken = options?.affiliateToken;
    this.fetchImpl = options?.fetchImpl ?? fetch;
    this.nowImpl = options?.nowImpl ?? (() => Date.now());
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.minRequestSpacingMs =
      options?.minRequestSpacingMs ?? DEFAULT_MIN_REQUEST_SPACING_MS;
  }

  private resolveCredentials(): { affiliateId: string; affiliateToken: string } | null {
    if (this.customAffiliateId && this.customAffiliateToken) {
      return {
        affiliateId: this.customAffiliateId,
        affiliateToken: this.customAffiliateToken,
      };
    }
    const env = getServerEnv();
    if (env.FLIPKART_AFFILIATE_ID && env.FLIPKART_AFFILIATE_TOKEN) {
      return {
        affiliateId: env.FLIPKART_AFFILIATE_ID,
        affiliateToken: env.FLIPKART_AFFILIATE_TOKEN,
      };
    }
    return null;
  }

  private resolveAffiliateIdOptional(): string | null {
    if (this.customAffiliateId) {
      return this.customAffiliateId;
    }
    return getServerEnv().FLIPKART_AFFILIATE_ID ?? null;
  }

  public isConfigured(): boolean {
    return this.resolveCredentials() !== null;
  }

  private requireCredentials(): { affiliateId: string; affiliateToken: string } {
    const creds = this.resolveCredentials();
    if (!creds) {
      throw new ConfigurationError(
        "Flipkart Affiliate credentials (FLIPKART_AFFILIATE_ID / FLIPKART_AFFILIATE_TOKEN) are not configured.",
      );
    }
    return creds;
  }

  private assertAllowedApiUrl(rawUrl: string): string {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "Flipkart feed URL is malformed.",
      );
    }
    if (
      parsed.protocol !== "https:" ||
      !FLIPKART_ALLOWED_FEED_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        `Refused unapproved Flipkart feed host: ${parsed.hostname}`,
      );
    }
    return parsed.toString();
  }

  private async enforceRateLimitPacing(): Promise<void> {
    if (this.minRequestSpacingMs <= 0) {
      return;
    }
    const elapsed = this.nowImpl() - this.lastRequestAtMs;
    if (this.lastRequestAtMs > 0 && elapsed < this.minRequestSpacingMs) {
      await new Promise((resolve) =>
        setTimeout(resolve, this.minRequestSpacingMs - elapsed),
      );
    }
    this.lastRequestAtMs = this.nowImpl();
  }

  private async requestJson(url: string): Promise<unknown> {
    const creds = this.requireCredentials();
    const safeUrl = this.assertAllowedApiUrl(url);

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      await this.enforceRateLimitPacing();
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await this.fetchImpl(safeUrl, {
          method: "GET",
          headers: {
            Accept: "application/json",
            "Fk-Affiliate-Id": creds.affiliateId,
            "Fk-Affiliate-Token": creds.affiliateToken,
          },
          signal: controller.signal,
          cache: "no-store",
        });

        clearTimeout(timeoutHandle);

        if (response.status === 401 || response.status === 403) {
          throw new MarketplaceProviderError(
            this.providerId,
            "AUTH_FAILED",
            "Flipkart Affiliate API authentication failed. Verify Fk-Affiliate-Id and Fk-Affiliate-Token.",
            { upstreamStatus: response.status },
          );
        }

        if (response.status === 410) {
          throw new MarketplaceProviderError(
            this.providerId,
            "FEED_URL_EXPIRED",
            "Flipkart Affiliate feed URL has expired (HTTP 410). Fetch a fresh feed listing URL.",
            { upstreamStatus: response.status },
          );
        }

        if (response.status === 429) {
          const retryHeader = Number(response.headers.get("retry-after"));
          throw new MarketplaceProviderError(
            this.providerId,
            "RATE_LIMITED",
            "Flipkart Affiliate API rate limit exceeded (20 calls/sec cap).",
            {
              upstreamStatus: 429,
              retryAfterSeconds:
                Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 5,
            },
          );
        }

        if (response.status >= 500 && attempt < this.maxRetries) {
          lastError = new MarketplaceProviderError(
            this.providerId,
            "UPSTREAM_UNAVAILABLE",
            `Flipkart Affiliate API returned HTTP ${response.status}.`,
            { upstreamStatus: response.status },
          );
          await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
          continue;
        }

        if (!response.ok) {
          throw new MarketplaceProviderError(
            this.providerId,
            "UPSTREAM_UNAVAILABLE",
            `Flipkart Affiliate API request failed with HTTP ${response.status}.`,
            { upstreamStatus: response.status },
          );
        }

        try {
          return await response.json();
        } catch (jsonErr) {
          throw new MarketplaceProviderError(
            this.providerId,
            "INVALID_RESPONSE",
            "Flipkart Affiliate API returned invalid JSON payload.",
            { cause: jsonErr },
          );
        }
      } catch (err) {
        clearTimeout(timeoutHandle);
        if (err instanceof MarketplaceProviderError) {
          throw err;
        }
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
        if (attempt < this.maxRetries) {
          lastError = err;
          await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
          continue;
        }
        throw new MarketplaceProviderError(
          this.providerId,
          isAbort ? "TIMEOUT" : "UPSTREAM_UNAVAILABLE",
          isAbort
            ? `Flipkart Affiliate API request timed out after ${this.timeoutMs}ms.`
            : "Unable to connect to Flipkart Affiliate API.",
          { cause: err },
        );
      }
    }

    throw lastError instanceof MarketplaceProviderError
      ? lastError
      : new MarketplaceProviderError(
          this.providerId,
          "UPSTREAM_UNAVAILABLE",
          "Flipkart Affiliate API request failed after retries.",
          { cause: lastError },
        );
  }

  public generateAffiliateUrl(rawUrl: string): string {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "Product affiliate URL is invalid.",
      );
    }

    const hostname = parsed.hostname.toLowerCase();
    const isAllowedHost =
      FLIPKART_ALLOWED_LINK_HOSTS.has(hostname) || hostname.endsWith(".flipkart.com");
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !isAllowedHost
    ) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        `Refused non-Flipkart redirect host "${parsed.hostname}".`,
      );
    }

    // Read existing tracking parameter without double-appending duplicate keys
    const existingAffIds = parsed.searchParams
      .getAll("affid")
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
    const configuredId = this.resolveAffiliateIdOptional();
    const targetAffId = existingAffIds[0] ?? configuredId;

    parsed.searchParams.delete("affid");
    if (targetAffId) {
      parsed.searchParams.set("affid", targetAffId);
    }

    return parsed.toString();
  }

  public normalizeProduct(rawEntry: unknown): NormalizedMarketplaceProduct | null {
    const parsed = flipkartProductEntrySchema.safeParse(rawEntry);
    if (!parsed.success) {
      return null;
    }

    const entry: FlipkartProductEntry = parsed.data;
    const base = entry.productBaseInfoV1;
    const sellingRaw =
      base.flipkartSpecialPrice?.amount ?? base.flipkartSellingPrice?.amount ?? null;
    if (sellingRaw === null || !Number.isFinite(sellingRaw) || sellingRaw <= 0) {
      return null;
    }

    const sellingPriceDecimal = roundTwoDecimals(sellingRaw);
    const mrpRaw = base.maximumRetailPrice?.amount ?? null;
    const mrpDecimal =
      mrpRaw !== null &&
      Number.isFinite(mrpRaw) &&
      roundTwoDecimals(mrpRaw) >= sellingPriceDecimal
        ? roundTwoDecimals(mrpRaw)
        : null;

    const currency = resolveCurrency(
      base.flipkartSpecialPrice?.currency ?? base.flipkartSellingPrice?.currency,
    );

    const discountPercent = computeOfferDiscountPercent(
      mrpDecimal,
      sellingPriceDecimal,
    );
    const categoryPath = base.categoryPath ?? "Men Clothing";
    const mappedDept = mapCategoryPathToDepartments(categoryPath);
    const affiliateUrl = this.generateAffiliateUrl(base.productUrl);
    const sourceProductUrl = stripTrackingParams(base.productUrl);

    const stockStatus: Enums<"stock_status"> =
      base.inStock === true
        ? "IN_STOCK"
        : base.inStock === false
          ? "OUT_OF_STOCK"
          : "UNKNOWN";

    const variants: MarketplaceProductVariant[] = [];
    const size = base.attributes?.size?.trim() || null;
    const color = base.attributes?.color?.trim() || null;
    if (size || color) {
      const variantLabel = [color, size].filter(Boolean).join(" / ");
      variants.push({
        sku: base.productId,
        variantLabel: variantLabel || base.productId,
        sizeCode: size,
        colorName: color,
      });
    }

    const sellerName =
      base.sellerName?.trim() ??
      entry.categorySpecificInfoV1?.sellerName?.trim() ??
      null;

    const sourceLastUpdatedAt = parseTimestampIso(
      entry.lastUpdated ?? base.lastUpdated,
    );

    return {
      providerId: this.providerId,
      marketplaceCode: this.marketplaceCode,
      externalProductId: base.productId,
      title: base.title,
      description: base.productDescription?.trim() || null,
      brand: base.productBrand?.trim() || "Flipkart Brand",
      departmentHint: mappedDept.storefront,
      categoryPath,
      externalCategoryName: categoryPath.split(">").pop()?.trim() || null,
      images: extractOrderedImages(base.imageUrls, base.title),
      currency,
      mrpDecimal,
      sellingPriceDecimal,
      discountPercent,
      sourceProductUrl,
      affiliateUrl,
      variants,
      stockStatus,
      sellerName,
      productRating: null, // Never confuse sellerName with customer product ratings
      sourceLastUpdatedAt,
      fetchedAt: new Date(this.nowImpl()).toISOString(),
      isDemo: false,
    };
  }

  public normalizeOffer(rawEntry: unknown): NormalizedMarketplaceOffer | null {
    const product = this.normalizeProduct(rawEntry);
    if (!product) {
      return null;
    }

    const parsed = flipkartProductEntrySchema.safeParse(rawEntry);
    const categoryPath = parsed.success
      ? (parsed.data.productBaseInfoV1.categoryPath ?? product.categoryPath)
      : product.categoryPath;
    const mappedDept = mapCategoryPathToDepartments(categoryPath);
    const saleMinor = Math.round(product.sellingPriceDecimal * 100);
    const mrpMinor =
      product.mrpDecimal !== null ? Math.round(product.mrpDecimal * 100) : saleMinor;

    return {
      providerId: product.providerId,
      externalProductId: product.externalProductId,
      title: product.title,
      brand: product.brand,
      department: mappedDept.legacy,
      sourceProductUrl: product.sourceProductUrl,
      affiliateUrl: product.affiliateUrl,
      imageUrl: product.images[0]?.url ?? null,
      currency: product.currency,
      originalPriceMinor: mrpMinor,
      salePriceMinor: saleMinor,
      discountPercent: product.discountPercent,
      inStock: product.stockStatus === "IN_STOCK",
      stockStatus: product.stockStatus,
      sellerName: product.sellerName,
      sourceLastUpdatedAt: product.sourceLastUpdatedAt,
      fetchedAt: product.fetchedAt,
      isDemo: false,
    };
  }

  private normalizeProductPage(rawJson: unknown): MarketplaceProductPage {
    const envelopeParsed = flipkartProductFeedEnvelopeSchema.safeParse(rawJson);
    if (!envelopeParsed.success) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "Flipkart response did not match documented product feed envelope.",
      );
    }

    const envData = envelopeParsed.data;
    const validTillIso = parseTimestampIso(envData.validTill);
    if (validTillIso && new Date(validTillIso).getTime() <= this.nowImpl()) {
      throw new MarketplaceProviderError(
        this.providerId,
        "FEED_URL_EXPIRED",
        `Flipkart feed payload expired at ${validTillIso}.`,
      );
    }

    const rawEntries = envData.productInfoList ?? envData.products ?? [];
    const items: NormalizedMarketplaceProduct[] = [];
    const rejectionMessages: string[] = [];

    for (let idx = 0; idx < rawEntries.length; idx++) {
      const normalized = this.normalizeProduct(rawEntries[idx]);
      if (normalized) {
        items.push(normalized);
      } else {
        rejectionMessages.push(
          `Entry #${idx} skipped (missing valid price or fields).`,
        );
      }
    }

    return {
      items,
      nextUrl: envData.nextUrl ?? null,
      validTill: validTillIso,
      rejectedCount: rejectionMessages.length,
      rejectionMessages,
    };
  }

  public async getProviderCategories(): Promise<readonly MarketplaceCategoryFeed[]> {
    const creds = this.requireCredentials();
    const listingUrl = `${FLIPKART_API_ORIGIN}/affiliate/api/${encodeURIComponent(creds.affiliateId)}.json`;
    const rawJson = await this.requestJson(listingUrl);

    const parsed = flipkartFeedListingResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "Flipkart feed listing response did not match documented v1.1.0 structure.",
      );
    }

    const categories: MarketplaceCategoryFeed[] = [];
    for (const [slugKey, entry] of Object.entries(
      parsed.data.apiGroups.affiliate.apiListings,
    )) {
      const preferred =
        entry.availableVariants["v1.1.0"] ??
        entry.availableVariants["v1.0.0"] ??
        entry.availableVariants["v0.1.0"] ??
        Object.values(entry.availableVariants)[0];

      if (!preferred?.get) {
        continue;
      }

      const apiVersion = entry.availableVariants["v1.1.0"]
        ? "v1.1.0"
        : (Object.keys(entry.availableVariants)[0] ?? "v1.1.0");

      categories.push({
        externalCategoryId: slugKey,
        externalCategoryName:
          entry.apiName ?? preferred.resourceName ?? slugKey.replaceAll("_", " "),
        apiVersion,
        getFeedUrl: preferred.get,
        deltaFeedUrl: preferred.deltaGet ?? null,
      });
    }

    return categories;
  }

  public async getProductFeed(params: {
    feedUrl: string;
  }): Promise<MarketplaceProductPage> {
    const rawJson = await this.requestJson(params.feedUrl);
    return this.normalizeProductPage(rawJson);
  }

  public async getDeltaFeed(params: {
    deltaFeedUrl: string;
  }): Promise<MarketplaceProductPage> {
    const rawJson = await this.requestJson(params.deltaFeedUrl);
    return this.normalizeProductPage(rawJson);
  }

  public async searchProducts(
    rawQuery: MarketplaceSearchQuery,
  ): Promise<MarketplaceProductPage> {
    const query = parseWithSchema(
      marketplaceSearchQuerySchema,
      rawQuery,
      "Invalid marketplace search query.",
    );
    const resultCount = Math.min(Math.max(query.limit, 1), 10);
    const url = `${FLIPKART_API_ORIGIN}/affiliate/1.0/search.json?query=${encodeURIComponent(query.query)}&resultCount=${resultCount}`;
    const rawJson = await this.requestJson(url);
    return this.normalizeProductPage(rawJson);
  }

  public async getProduct(
    externalProductId: string,
  ): Promise<NormalizedMarketplaceProduct | null> {
    const cleanId = externalProductId.trim();
    if (!cleanId) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "External Flipkart product ID cannot be empty.",
      );
    }
    const url = `${FLIPKART_API_ORIGIN}/affiliate/1.0/product.json?id=${encodeURIComponent(cleanId)}`;
    const rawJson = await this.requestJson(url);
    return this.normalizeProduct(rawJson);
  }

  public async getOffers(params?: {
    kind?: "ALL" | "DOTD";
  }): Promise<readonly NormalizedMarketplaceOfferCampaign[]> {
    const kind = params?.kind ?? "ALL";
    const endpoint =
      kind === "DOTD"
        ? `${FLIPKART_API_ORIGIN}/affiliate/offers/v1/dotd/json`
        : `${FLIPKART_API_ORIGIN}/affiliate/offers/v1/all/json`;

    const rawJson = await this.requestJson(endpoint);
    const mapBanner = (
      banner: FlipkartOfferBanner,
    ): NormalizedMarketplaceOfferCampaign => {
      const highImg =
        banner.imageUrls?.find((img) => img.resolutionType === "high")?.url ??
        banner.imageUrls?.find((img) => img.resolutionType === "mid")?.url ??
        banner.imageUrls?.[0]?.url ??
        null;

      return {
        providerId: this.providerId,
        offerKind: kind,
        title: banner.title,
        description: banner.description ?? null,
        affiliateUrl: this.generateAffiliateUrl(banner.url),
        category: banner.category ?? null,
        imageUrl: highImg,
        startTime: parseTimestampIso(banner.startTime),
        endTime: parseTimestampIso(banner.endTime),
        isLive: banner.availability?.toUpperCase() !== "OOS",
        isDemo: false,
      };
    };

    if (kind === "DOTD") {
      const parsed = flipkartDotdOffersResponseSchema.safeParse(rawJson);
      if (!parsed.success) {
        throw new MarketplaceProviderError(
          this.providerId,
          "INVALID_RESPONSE",
          "Flipkart DOTD offer payload did not match documented schema.",
        );
      }
      return parsed.data.dotdList.map(mapBanner);
    }

    const parsed = flipkartAllOffersResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new MarketplaceProviderError(
        this.providerId,
        "INVALID_RESPONSE",
        "Flipkart All Offers payload did not match documented schema.",
      );
    }
    return parsed.data.allOffersList.map(mapBanner);
  }

  public async searchOffers(
    query: MarketplaceSearchQuery,
  ): Promise<NormalizedMarketplaceOffer[]> {
    const page = await this.searchProducts(query);
    const results: NormalizedMarketplaceOffer[] = [];
    for (const product of page.items) {
      const saleMinor = Math.round(product.sellingPriceDecimal * 100);
      const mrpMinor =
        product.mrpDecimal !== null ? Math.round(product.mrpDecimal * 100) : saleMinor;
      results.push({
        providerId: product.providerId,
        externalProductId: product.externalProductId,
        title: product.title,
        brand: product.brand,
        department: mapCategoryPathToDepartments(product.categoryPath).legacy,
        sourceProductUrl: product.sourceProductUrl,
        affiliateUrl: product.affiliateUrl,
        imageUrl: product.images[0]?.url ?? null,
        currency: product.currency,
        originalPriceMinor: mrpMinor,
        salePriceMinor: saleMinor,
        discountPercent: product.discountPercent,
        inStock: product.stockStatus === "IN_STOCK",
        stockStatus: product.stockStatus,
        sellerName: product.sellerName,
        sourceLastUpdatedAt: product.sourceLastUpdatedAt,
        fetchedAt: product.fetchedAt,
        isDemo: false,
      });
    }
    return results;
  }
}
