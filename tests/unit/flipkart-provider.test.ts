// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import { MarketplaceProviderError } from "@/providers/marketplace/marketplace-provider";
import { MockDevMarketplaceProvider } from "@/providers/marketplace/mock-dev-marketplace.provider";

function buildJsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SAMPLE_LISTING_RESPONSE = {
  title: "Flipkart Affiliate API Directory",
  apiGroups: {
    affiliate: {
      apiListings: {
        mens_clothing: {
          apiName: "Men's Clothing",
          availableVariants: {
            "v0.1.0": {
              resourceName: "mens_clothing",
              get: "https://affiliate-api.flipkart.net/affiliate/feeds/demo/category/v0.json",
            },
            "v1.1.0": {
              resourceName: "mens_clothing",
              get: "https://affiliate-api.flipkart.net/affiliate/1.0/feeds/demo/category/mens_clothing.json?expiresAt=1&sig=abc",
              deltaGet:
                "https://affiliate-api.flipkart.net/affiliate/1.0/deltaFeeds/demo/category/mens_clothing.json?from=1&sig=xyz",
            },
          },
        },
      },
    },
  },
};

const SAMPLE_PRODUCT_ENTRY = {
  lastUpdated: 1765929600000,
  productBaseInfoV1: {
    productId: "SHTF1234567890",
    title: "Northloom Slim Fit Linen Casual Shirt",
    productDescription: "Pure linen breathable weave shirt.",
    imageUrls: {
      "200x200": "https://rukminim2.flixcart.com/image/200/200/shirt.jpg",
      "800x800": "https://rukminim2.flixcart.com/image/800/800/shirt.jpg",
    },
    maximumRetailPrice: { amount: 2999, currency: "INR" },
    flipkartSellingPrice: { amount: 1899, currency: "INR" },
    flipkartSpecialPrice: { amount: 1499, currency: "INR" },
    productUrl:
      "https://www.flipkart.com/northloom-shirt/p/itm12345?pid=SHTF1234567890",
    productBrand: "Northloom",
    inStock: true,
    categoryPath: "Clothing > Men's Clothing > Shirts > Casual Shirts",
    attributes: {
      size: "M",
      color: "Sky Blue",
    },
  },
  categorySpecificInfoV1: {
    sellerName: "RetailNet Fashion",
  },
};

describe("FlipkartAffiliateProvider & MockDevMarketplaceProvider", () => {
  it("fetches v1.1.0 category listings, feeds, pagination, keyword search, lookup, and v1 offers", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const headers = new Headers(init?.headers);
      expect(headers.get("Fk-Affiliate-Id")).toBe("test-aff-id");
      expect(headers.get("Fk-Affiliate-Token")).toBe("test-secret-token");

      if (url.includes("/affiliate/api/test-aff-id.json")) {
        return buildJsonResponse(SAMPLE_LISTING_RESPONSE);
      }
      if (url.includes("/feeds/demo/category/mens_clothing.json")) {
        return buildJsonResponse({
          nextUrl:
            "https://affiliate-api.flipkart.net/affiliate/1.0/feeds/demo/category/mens_clothing.json?page=2",
          validTill: Date.now() + 3600_000,
          productInfoList: [
            SAMPLE_PRODUCT_ENTRY,
            // Missing price -> rejected cleanly while page remains valid
            {
              productBaseInfoV1: {
                productId: "BAD1",
                title: "No Price Item",
                productUrl: "https://www.flipkart.com/bad",
              },
            },
          ],
        });
      }
      if (url.includes("/1.0/search.json")) {
        return buildJsonResponse({
          products: [SAMPLE_PRODUCT_ENTRY],
        });
      }
      if (url.includes("/1.0/product.json")) {
        return buildJsonResponse(SAMPLE_PRODUCT_ENTRY);
      }
      if (url.includes("/offers/v1/dotd/json")) {
        return buildJsonResponse({
          dotdList: [
            {
              title: "Flat 50% Off Men's Shirts",
              description: "Limited time offer",
              url: "https://www.flipkart.com/offers/mens-shirts?affid=test-aff-id",
              category: "Clothing",
              availability: "LIVE",
              startTime: 1765929600000,
              endTime: 1766016000000,
              imageUrls: [
                {
                  url: "https://rukminim2.flixcart.com/dotd.jpg",
                  resolutionType: "high",
                },
              ],
            },
          ],
        });
      }

      return buildJsonResponse({}, 404);
    });

    const provider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-secret-token",
      fetchImpl: fetchMock,
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });

    const categories = await provider.getProviderCategories();
    expect(categories).toHaveLength(1);
    expect(categories[0]?.apiVersion).toBe("v1.1.0");
    expect(categories[0]?.deltaFeedUrl).toContain("deltaFeeds");

    const feedPage = await provider.getProductFeed({
      feedUrl: categories[0]!.getFeedUrl,
    });
    expect(feedPage.nextUrl).toContain("page=2");
    expect(feedPage.rejectedCount).toBe(1);
    expect(feedPage.items).toHaveLength(1);

    const mapped = feedPage.items[0]!;
    expect(mapped.externalProductId).toBe("SHTF1234567890");
    expect(mapped.mrpDecimal).toBe(2999);
    expect(mapped.sellingPriceDecimal).toBe(1499);
    expect(mapped.discountPercent).toBe(50);
    expect(mapped.sellerName).toBe("RetailNet Fashion");
    // Must never confuse seller details with customer product ratings
    expect(mapped.productRating).toBeNull();
    expect(mapped.variants[0]?.sizeCode).toBe("M");
    expect(mapped.variants[0]?.colorName).toBe("Sky Blue");
    expect(mapped.isDemo).toBe(false);

    const searched = await provider.searchProducts({ query: "linen shirt", limit: 10 });
    expect(searched.items).toHaveLength(1);

    const single = await provider.getProduct("SHTF1234567890");
    expect(single?.title).toContain("Northloom Slim Fit Linen");

    const dotd = await provider.getOffers({ kind: "DOTD" });
    expect(dotd).toHaveLength(1);
    expect(dotd[0]?.isLive).toBe(true);
  });

  it("handles 401/403 authentication errors without exposing tokens", async () => {
    const provider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "super-secret-fk-token-999",
      fetchImpl: async () => buildJsonResponse({ error: "Unauthorized" }, 401),
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await provider.getProviderCategories();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(MarketplaceProviderError);
    expect((caught as MarketplaceProviderError).reason).toBe("AUTH_FAILED");
    expect((caught as Error).message).not.toContain("super-secret-fk-token-999");
  });

  it("handles HTTP 410 and expired validTill feed URLs as FEED_URL_EXPIRED", async () => {
    const provider410 = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-token",
      fetchImpl: async () => buildJsonResponse({}, 410),
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });
    await expect(
      provider410.getProductFeed({
        feedUrl: "https://affiliate-api.flipkart.net/affiliate/1.0/feeds/demo/cat.json",
      }),
    ).rejects.toMatchObject({ reason: "FEED_URL_EXPIRED" });

    const providerExpiredValidTill = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-token",
      nowImpl: () => 2_000_000_000_000,
      fetchImpl: async () =>
        buildJsonResponse({
          validTill: 1_500_000_000_000,
          productInfoList: [],
        }),
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });
    await expect(
      providerExpiredValidTill.getDeltaFeed({
        deltaFeedUrl:
          "https://affiliate-api.flipkart.net/affiliate/1.0/deltaFeeds/demo/cat.json",
      }),
    ).rejects.toMatchObject({ reason: "FEED_URL_EXPIRED" });
  });

  it("handles 429 rate limits, request timeouts, and transient 503 retries", async () => {
    const rateLimitedProvider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-token",
      fetchImpl: async () => buildJsonResponse({}, 429, { "Retry-After": "12" }),
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });

    await expect(
      rateLimitedProvider.searchProducts({ query: "shoes", limit: 5 }),
    ).rejects.toMatchObject({
      reason: "RATE_LIMITED",
      retryAfterSeconds: 12,
    });

    const timeoutProvider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-token",
      timeoutMs: 25,
      maxRetries: 0,
      minRequestSpacingMs: 0,
      fetchImpl: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    });
    await expect(timeoutProvider.getProduct("SHTF123")).rejects.toMatchObject({
      reason: "TIMEOUT",
    });

    let attempts = 0;
    const retryProvider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-token",
      minRequestSpacingMs: 0,
      maxRetries: 1,
      fetchImpl: async () => {
        attempts++;
        if (attempts === 1) {
          return buildJsonResponse({}, 503);
        }
        return buildJsonResponse(SAMPLE_PRODUCT_ENTRY);
      },
    });
    const recovered = await retryProvider.getProduct("SHTF1234567890");
    expect(attempts).toBe(2);
    expect(recovered?.externalProductId).toBe("SHTF1234567890");
  });

  it("generates non-duplicating Flipkart affiliate URLs and blocks unapproved hosts", () => {
    const provider = new FlipkartAffiliateProvider({
      affiliateId: "dapper123",
      affiliateToken: "secret",
    });

    const appendedOnce = provider.generateAffiliateUrl(
      "https://www.flipkart.com/oxford-shirt/p/itm1?pid=123",
    );
    expect(new URL(appendedOnce).searchParams.getAll("affid")).toEqual(["dapper123"]);

    // Never double-appends &affid= or replaces already supplied tracking parameter
    const alreadyTagged = provider.generateAffiliateUrl(
      "https://www.flipkart.com/oxford-shirt/p/itm1?pid=123&affid=dapper123&affid=dapper123",
    );
    expect(new URL(alreadyTagged).searchParams.getAll("affid")).toEqual(["dapper123"]);

    expect(() =>
      provider.generateAffiliateUrl("https://evil-phishing.example.com/item?affid=x"),
    ).toThrow(MarketplaceProviderError);
  });

  it("marks all MockDevMarketplaceProvider records strictly as DEMO", async () => {
    const mockProvider = new MockDevMarketplaceProvider();
    expect(mockProvider.isMock).toBe(true);
    const feed = await mockProvider.getProductFeed();
    expect(feed.items.length).toBeGreaterThanOrEqual(1);
    for (const item of feed.items) {
      expect(item.isDemo).toBe(true);
      expect(item.title).toContain("[DEMO]");
    }
  });
});
