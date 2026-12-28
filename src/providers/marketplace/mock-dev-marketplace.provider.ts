import "server-only";

import { getServerEnv } from "@/config/env.server";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  MarketplaceProviderError,
  marketplaceSearchQuerySchema,
  type MarketplaceCategoryFeed,
  type MarketplaceProductPage,
  type MarketplaceProvider,
  type MarketplaceSearchQuery,
  type NormalizedMarketplaceOffer,
  type NormalizedMarketplaceOfferCampaign,
  type NormalizedMarketplaceProduct,
} from "@/providers/marketplace/marketplace-provider";
import { computeOfferDiscountPercent } from "@/services/offer-pricing.service";

const MOCK_CATEGORY_FEEDS: readonly MarketplaceCategoryFeed[] = [
  {
    externalCategoryId: "demo_mens_shirts",
    externalCategoryName: "DEMO Men's Casual Shirts",
    apiVersion: "v1.1.0",
    getFeedUrl: "https://dapperdrop.online/demo-feeds/mens-shirts.json",
    deltaFeedUrl: "https://dapperdrop.online/demo-feeds/mens-shirts-delta.json",
  },
  {
    externalCategoryId: "demo_mens_sneakers",
    externalCategoryName: "DEMO Men's Court Sneakers",
    apiVersion: "v1.1.0",
    getFeedUrl: "https://dapperdrop.online/demo-feeds/mens-sneakers.json",
    deltaFeedUrl: null,
  },
];

function buildMockProducts(nowIso: string): readonly NormalizedMarketplaceProduct[] {
  return [
    {
      providerId: "mock-dev-marketplace",
      marketplaceCode: "flipkart",
      externalProductId: "DEMO-FK-SHIRT-001",
      title: "[DEMO] Textured Cotton Slim-Fit Overshirt",
      description:
        "DEMO MOCK PROVIDER ENTRY FOR DEVELOPMENT TESTING ONLY. Not live retail pricing.",
      brand: "Demo Tailors",
      departmentHint: "clothing",
      categoryPath: "Men's Clothing > Shirts > Casual Shirts",
      externalCategoryName: "Casual Shirts",
      images: [
        {
          url: "https://dapperdrop.online/campaigns/menswear.jpg",
          isPrimary: true,
          altText: "DEMO shirt campaign artwork",
        },
      ],
      currency: "INR",
      mrpDecimal: 2499,
      sellingPriceDecimal: 1299,
      discountPercent: computeOfferDiscountPercent(2499, 1299),
      sourceProductUrl: "https://dapperdrop.online/demo/DEMO-FK-SHIRT-001",
      affiliateUrl: "https://dapperdrop.online/demo/DEMO-FK-SHIRT-001",
      variants: [
        {
          sku: "DEMO-FK-SHIRT-001-M",
          variantLabel: "Slate Blue / M [DEMO]",
          sizeCode: "M",
          colorName: "Slate Blue",
        },
      ],
      stockStatus: "IN_STOCK",
      sellerName: "DEMO Seller",
      productRating: null,
      sourceLastUpdatedAt: nowIso,
      fetchedAt: nowIso,
      isDemo: true,
    },
    {
      providerId: "mock-dev-marketplace",
      marketplaceCode: "flipkart",
      externalProductId: "DEMO-FK-SNKR-002",
      title: "[DEMO] Monochrome Leather Court Sneaker",
      description:
        "DEMO MOCK PROVIDER ENTRY FOR DEVELOPMENT TESTING ONLY. Not live retail pricing.",
      brand: "Demo Footwear",
      departmentHint: "shoes",
      categoryPath: "Men's Footwear > Casual Shoes > Sneakers",
      externalCategoryName: "Sneakers",
      images: [
        {
          url: "https://dapperdrop.online/campaigns/footwear.jpg",
          isPrimary: true,
          altText: "DEMO footwear campaign artwork",
        },
      ],
      currency: "INR",
      mrpDecimal: 3999,
      sellingPriceDecimal: 2199,
      discountPercent: computeOfferDiscountPercent(3999, 2199),
      sourceProductUrl: "https://dapperdrop.online/demo/DEMO-FK-SNKR-002",
      affiliateUrl: "https://dapperdrop.online/demo/DEMO-FK-SNKR-002",
      variants: [
        {
          sku: "DEMO-FK-SNKR-002-UK9",
          variantLabel: "Ivory / UK 9 [DEMO]",
          sizeCode: "UK 9",
          colorName: "Ivory",
        },
      ],
      stockStatus: "IN_STOCK",
      sellerName: "DEMO Footwear Seller",
      productRating: null,
      sourceLastUpdatedAt: nowIso,
      fetchedAt: nowIso,
      isDemo: true,
    },
  ];
}

/**
 * Strictly non-production development & test provider.
 * Every entity carries `isDemo: true` and explicit `[DEMO]` signage so development
 * test runs can verify sync pipelines without presenting mock items as live deals.
 */
export class MockDevMarketplaceProvider implements MarketplaceProvider {
  public readonly providerId = "mock-dev-marketplace";
  public readonly marketplaceCode = "dapper-drop-manual";
  public readonly displayName = "Development Mock Feed (DEMO ONLY)";
  public readonly isMock = true;

  public isConfigured(): boolean {
    return getServerEnv().NODE_ENV !== "production";
  }

  private assertDevelopmentOnly(): void {
    if (!this.isConfigured()) {
      throw new MarketplaceProviderError(
        this.providerId,
        "NOT_CONFIGURED",
        "Mock development marketplace provider is strictly disabled in production.",
      );
    }
  }

  public async getProviderCategories(): Promise<readonly MarketplaceCategoryFeed[]> {
    this.assertDevelopmentOnly();
    return MOCK_CATEGORY_FEEDS;
  }

  public async getProductFeed(): Promise<MarketplaceProductPage> {
    this.assertDevelopmentOnly();
    const nowIso = new Date().toISOString();
    return {
      items: buildMockProducts(nowIso),
      nextUrl: null,
      validTill: null,
      rejectedCount: 0,
      rejectionMessages: [],
    };
  }

  public async getDeltaFeed(): Promise<MarketplaceProductPage> {
    return this.getProductFeed();
  }

  public async searchProducts(
    rawQuery: MarketplaceSearchQuery,
  ): Promise<MarketplaceProductPage> {
    this.assertDevelopmentOnly();
    const query = parseWithSchema(marketplaceSearchQuerySchema, rawQuery);
    const term = query.query.toLowerCase();
    const nowIso = new Date().toISOString();
    const filtered = buildMockProducts(nowIso).filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.brand.toLowerCase().includes(term),
    );
    return {
      items: filtered.slice(0, query.limit),
      nextUrl: null,
      validTill: null,
      rejectedCount: 0,
      rejectionMessages: [],
    };
  }

  public async getProduct(
    externalProductId: string,
  ): Promise<NormalizedMarketplaceProduct | null> {
    this.assertDevelopmentOnly();
    const nowIso = new Date().toISOString();
    return (
      buildMockProducts(nowIso).find(
        (p) => p.externalProductId === externalProductId,
      ) ?? null
    );
  }

  public async getOffers(params?: {
    kind?: "ALL" | "DOTD";
  }): Promise<readonly NormalizedMarketplaceOfferCampaign[]> {
    this.assertDevelopmentOnly();
    return [
      {
        providerId: this.providerId,
        offerKind: params?.kind ?? "ALL",
        title: "[DEMO] Development Mock Offer Campaign",
        description: "DEMO testing campaign banner — never shown on live production.",
        affiliateUrl: "https://dapperdrop.online/demo/offer-banner",
        category: "Men's Clothing",
        imageUrl: "https://dapperdrop.online/campaigns/hero.jpg",
        startTime: null,
        endTime: null,
        isLive: true,
        isDemo: true,
      },
    ];
  }

  public normalizeProduct(rawProduct: unknown): NormalizedMarketplaceProduct | null {
    if (
      !rawProduct ||
      typeof rawProduct !== "object" ||
      !("externalProductId" in rawProduct)
    ) {
      return null;
    }
    const rec = rawProduct as Record<string, unknown>;
    if (typeof rec.externalProductId !== "string" || typeof rec.title !== "string") {
      return null;
    }
    const nowIso = new Date().toISOString();
    return {
      providerId: this.providerId,
      marketplaceCode: this.marketplaceCode,
      externalProductId: rec.externalProductId,
      title: rec.title.startsWith("[DEMO]") ? rec.title : `[DEMO] ${rec.title}`,
      description: "DEMO mock product entry.",
      brand: typeof rec.brand === "string" ? rec.brand : "Demo Brand",
      departmentHint: "clothing",
      categoryPath: "Demo Category",
      externalCategoryName: "Demo",
      images: [],
      currency: "INR",
      mrpDecimal: null,
      sellingPriceDecimal: 999,
      discountPercent: 0,
      sourceProductUrl: "https://dapperdrop.online/demo/item",
      affiliateUrl: "https://dapperdrop.online/demo/item",
      variants: [],
      stockStatus: "IN_STOCK",
      sellerName: "DEMO Seller",
      productRating: null,
      sourceLastUpdatedAt: nowIso,
      fetchedAt: nowIso,
      isDemo: true,
    };
  }

  public normalizeOffer(rawProduct: unknown): NormalizedMarketplaceOffer | null {
    const product = this.normalizeProduct(rawProduct);
    if (!product) {
      return null;
    }
    return {
      providerId: product.providerId,
      externalProductId: product.externalProductId,
      title: product.title,
      brand: product.brand,
      department: "menswear",
      sourceProductUrl: product.sourceProductUrl,
      affiliateUrl: product.affiliateUrl,
      imageUrl: null,
      currency: "INR",
      originalPriceMinor: 99_900,
      salePriceMinor: 99_900,
      discountPercent: 0,
      inStock: true,
      stockStatus: "IN_STOCK",
      sellerName: product.sellerName,
      sourceLastUpdatedAt: product.sourceLastUpdatedAt,
      fetchedAt: product.fetchedAt,
      isDemo: true,
    };
  }

  public generateAffiliateUrl(rawUrl: string): string {
    return rawUrl;
  }

  public async searchOffers(
    query: MarketplaceSearchQuery,
  ): Promise<NormalizedMarketplaceOffer[]> {
    const page = await this.searchProducts(query);
    return page.items.map((item) => ({
      providerId: item.providerId,
      externalProductId: item.externalProductId,
      title: item.title,
      brand: item.brand,
      department: "menswear",
      sourceProductUrl: item.sourceProductUrl,
      affiliateUrl: item.affiliateUrl,
      imageUrl: item.images[0]?.url ?? null,
      currency: item.currency,
      originalPriceMinor:
        item.mrpDecimal !== null
          ? Math.round(item.mrpDecimal * 100)
          : Math.round(item.sellingPriceDecimal * 100),
      salePriceMinor: Math.round(item.sellingPriceDecimal * 100),
      discountPercent: item.discountPercent,
      inStock: item.stockStatus === "IN_STOCK",
      stockStatus: item.stockStatus,
      sellerName: item.sellerName,
      sourceLastUpdatedAt: item.sourceLastUpdatedAt,
      fetchedAt: item.fetchedAt,
      isDemo: true,
    }));
  }
}
