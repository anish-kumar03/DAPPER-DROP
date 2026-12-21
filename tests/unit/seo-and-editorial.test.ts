// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  SEO_DEAL_BUCKETS,
  findDealBucketBySlug,
} from "@/features/deals/utils/deal-buckets";
import { parseGuideMarkdownSections } from "@/features/editorial/data/starter-guides";
import {
  buildCanonicalUrl,
  buildPublicPageMetadata,
  buildSubcategorySeoMetadata,
} from "@/lib/seo/metadata";
import { buildSitemapEntries } from "@/lib/seo/sitemap-builder";
import {
  buildArticleStructuredData,
  buildBreadcrumbListJsonLd,
  buildOrganizationJsonLd,
  buildProductStructuredData,
  buildWebSiteJsonLd,
} from "@/lib/seo/structured-data";
import { upsertArticleSchema } from "@/lib/validation/database.schema";
import type { DiscoveryProductDetail } from "@/repositories/discovery.repository";
import robots from "@/app/robots";

const ORIGINAL_ENV = { ...process.env };

function makeSampleDetail(
  overrides?: Partial<{
    isFixture: boolean;
    productType: "AFFILIATE" | "MANUAL" | "OWNED";
    productRating: number | null;
    productRatingCount: number | null;
    sellerRating: number | null;
    sellerName: string | null;
    stockStatus: "in_stock" | "low_stock" | "out_of_stock" | "unknown";
    isStale: boolean;
  }>,
): DiscoveryProductDetail {
  const isFixture = overrides?.isFixture ?? false;
  const stockStatus = overrides?.stockStatus ?? "in_stock";
  const isStale = overrides?.isStale ?? false;

  return {
    item: {
      id: "40000000-0000-4000-8000-000000000001",
      slug: "brushed-oxford-button-down-sky-blue",
      title: "Brushed Cotton Oxford Button-Down Shirt",
      description:
        "Mid-weight pure cotton Oxford weave tailored for crisp versatility.",
      brandId: "20000000-0000-4000-8000-000000000001",
      brand: "Northloom Atelier",
      brandSlug: "northloom-atelier",
      department: "clothing",
      categorySlug: "shirts",
      categoryName: "Shirts",
      productType: overrides?.productType ?? "AFFILIATE",
      imageUrl: "https://rukminim2.flixcart.com/image/800/800/oxford.jpg",
      imageAlt: "Sky-blue Oxford shirt",
      originalPriceMinor: 299_900,
      salePriceMinor: 164_900,
      currency: "INR",
      discountPercent: 45,
      stockStatus,
      primaryOfferId: "50000000-0000-4000-8000-000000000001",
      marketplaceCode: "flipkart",
      marketplaceName: "Flipkart",
      sellerName: overrides?.sellerName ?? "RetailNet",
      sellerRating: overrides?.sellerRating ?? 4.3,
      productRating: overrides?.productRating ?? null,
      productRatingCount: overrides?.productRatingCount ?? null,
      ratingSource: null,
      availableSizes: ["M", "L"],
      availableColors: ["Sky Blue"],
      isFixture,
      externalFallbackUrl:
        "https://dapperdrop.online/product/brushed-oxford-button-down-sky-blue",
    },
    images: [
      {
        url: "https://rukminim2.flixcart.com/image/800/800/oxford.jpg",
        altText: "Front Oxford Shirt",
        isPrimary: true,
        mediaKind: "PHOTO",
        viewAngle: null,
      },
    ],
    variants: [
      {
        id: "var-1",
        sku: "OXF-M-SKY",
        label: "Sky Blue / M",
        sizeCode: "M",
        colorName: "Sky Blue",
        colorHex: "#8FC9F4",
        inventoryQuantity: null,
      },
    ],
    offers: [
      {
        offerId: "50000000-0000-4000-8000-000000000001",
        marketplaceId: "30000000-0000-4000-8000-000000000001",
        marketplaceCode: "flipkart",
        marketplaceName: "Flipkart",
        sellingPriceMinor: 164_900,
        mrpMinor: 299_900,
        discountPercent: 45,
        currency: "INR",
        stockStatus,
        sellerName: overrides?.sellerName ?? "RetailNet",
        sellerRating: overrides?.sellerRating ?? 4.3,
        sellerRatingCount: 180,
        sourceLastUpdatedAt: "2026-12-18T08:00:00.000Z",
        lastCheckedAt: "2026-12-18T08:00:00.000Z",
        offerExpiry: "2026-12-30T00:00:00.000Z",
        dataSource: "API_FEED",
        isDemo: false,
        dealStatus: isStale ? "NEEDS_VERIFICATION" : "ACTIVE",
        isVerifiedFresh: !isStale,
        isStale,
      },
    ],
    specifications: [],
    tags: ["oxford", "shirts"],
    model3dUrl: null,
    model3dFormat: null,
    priceHistory: [],
    dealEvents: [],
    externalReviews: [],
    userFeedback: [],
    similarProducts: [],
  };
}

describe("Phase 09 SEO Infrastructure, Structured Data, Sitemaps & Editorial CMS", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://dapperdrop.online";
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("Canonicals, Metadata & Clean URL Buckets", () => {
    it("strips unnecessary query parameters and trailing slashes from canonicals", () => {
      expect(
        buildCanonicalUrl("/men/clothing/shirts/?maxPrice=999&sort=price_asc"),
      ).toBe("https://dapperdrop.online/men/clothing/shirts");
      expect(buildCanonicalUrl("/")).toBe("https://dapperdrop.online/");
    });

    it("generates indexable metadata for valid categories and noindex for unknown slugs", () => {
      const validMeta = buildSubcategorySeoMetadata("clothing", "shirts");
      expect(validMeta.alternates?.canonical).toBe(
        "https://dapperdrop.online/men/clothing/shirts",
      );
      expect(validMeta.robots).toMatchObject({ index: true, follow: true });

      const missingMeta = buildSubcategorySeoMetadata("clothing", "nonexistent-slug");
      expect(missingMeta.robots).toMatchObject({ index: false, follow: false });

      const noIndexPage = buildPublicPageMetadata({
        title: "Search",
        description: "Catalog search",
        canonicalPath: "/search",
        noIndex: true,
      });
      expect(noIndexPage.robots).toMatchObject({ index: false, follow: true });
    });

    it("resolves SEO budget deal bucket definitions cleanly", () => {
      expect(SEO_DEAL_BUCKETS.map((b) => b.slug)).toContain("under-499");
      expect(SEO_DEAL_BUCKETS.map((b) => b.slug)).toContain("under-999");
      expect(findDealBucketBySlug("UNDER-499")?.maxPriceInr).toBe(499);
      expect(findDealBucketBySlug("unknown-bucket")).toBeNull();
    });
  });

  describe("Schema.org JSON-LD integrity", () => {
    it("builds Organization, WebSite SearchAction, BreadcrumbList, and Article schemas", () => {
      const org = buildOrganizationJsonLd("https://dapperdrop.online");
      expect(org["@type"]).toBe("Organization");
      expect(org.url).toBe("https://dapperdrop.online");

      const site = buildWebSiteJsonLd("https://dapperdrop.online");
      expect(site["@type"]).toBe("WebSite");
      expect(site.potentialAction.target.urlTemplate).toBe(
        "https://dapperdrop.online/search?q={search_term_string}",
      );

      const crumbs = buildBreadcrumbListJsonLd(
        [
          { label: "Home", href: "/" },
          { label: "Clothing", href: "/men/clothing" },
          { label: "Shirts" },
        ],
        "/men/clothing/shirts",
        "https://dapperdrop.online",
      );
      expect(crumbs.itemListElement).toHaveLength(3);
      expect(crumbs.itemListElement[2]?.item).toBe(
        "https://dapperdrop.online/men/clothing/shirts",
      );

      const article = buildArticleStructuredData(
        {
          slug: "oxford-vs-poplin",
          title: "Oxford vs Poplin Guide",
          description: "Compare fabric weights cleanly.",
          authorName: "Arjun Mehta",
          categoryName: "Best Budget Shirts",
          publishedAt: "2026-12-10T00:00:00.000Z",
          updatedAt: "2026-12-12T00:00:00.000Z",
        },
        "https://dapperdrop.online",
      );
      expect(article["@type"]).toBe("Article");
      expect(article.author.name).toBe("Arjun Mehta");
      expect(article.publisher.name).toBe("Dapper Drop");
    });

    it("never fabricates Product offers/ratings for fixtures or conflates seller ratings with product ratings", () => {
      const fixtureJsonLd = buildProductStructuredData(
        makeSampleDetail({ isFixture: true }),
        "https://dapperdrop.online",
      );
      expect(fixtureJsonLd).not.toHaveProperty("offers");
      expect(fixtureJsonLd).not.toHaveProperty("aggregateRating");

      // Affiliate item with sellerRating=4.3 but productRating=null: seller is external, no product aggregateRating
      const liveNoProductRating = buildProductStructuredData(
        makeSampleDetail({
          isFixture: false,
          sellerRating: 4.3,
          productRating: null,
          productRatingCount: null,
        }),
        "https://dapperdrop.online",
      );
      expect(liveNoProductRating).not.toHaveProperty("aggregateRating");
      expect(liveNoProductRating.offers).toMatchObject({
        "@type": "Offer",
        price: "1649.00",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: "https://dapperdrop.online/go/50000000-0000-4000-8000-000000000001",
        seller: { "@type": "Organization", name: "RetailNet via Flipkart" },
      });
      // Must never attribute external affiliate offers to Dapper Drop as merchant
      expect(
        (liveNoProductRating.offers as { seller: { name: string } }).seller.name,
      ).not.toBe("Dapper Drop");
    });

    it("omits Offer availability when stock is unknown or verification is stale, and includes AggregateRating only when verified", () => {
      const staleJsonLd = buildProductStructuredData(
        makeSampleDetail({
          isFixture: false,
          isStale: true,
          stockStatus: "unknown",
          productRating: 4.6,
          productRatingCount: 54,
        }),
        "https://dapperdrop.online",
      );
      expect(staleJsonLd.offers).not.toHaveProperty("availability");
      expect(staleJsonLd.aggregateRating).toMatchObject({
        "@type": "AggregateRating",
        ratingValue: "4.6",
        reviewCount: 54,
      });
    });
  });

  describe("Dynamic XML Sitemap Builder & Robots Policy", () => {
    it("includes valid public routes while excluding private, draft, demo, expired, and scheduled items", () => {
      const nowMs = Date.parse("2026-12-18T12:00:00.000Z");
      const entries = buildSitemapEntries({
        origin: "https://dapperdrop.online",
        nowMs,
        brands: [
          { slug: "northloom", isActive: true },
          { slug: "archived-brand", isActive: false },
        ],
        products: [
          {
            slug: "verified-linen-shirt",
            publishingStatus: "PUBLISHED",
            isDemo: false,
            hasNonExpiredOffer: true,
          },
          {
            slug: "draft-shirt",
            publishingStatus: "DRAFT",
            isDemo: false,
            hasNonExpiredOffer: true,
          },
          {
            slug: "demo-mock-shirt",
            publishingStatus: "PUBLISHED",
            isDemo: true,
            hasNonExpiredOffer: true,
          },
          {
            slug: "expired-only-shirt",
            publishingStatus: "PUBLISHED",
            isDemo: false,
            hasNonExpiredOffer: false,
          },
        ],
        articles: [
          {
            slug: "live-buying-guide",
            publishingStatus: "PUBLISHED",
            publishedAt: "2026-12-17T00:00:00.000Z",
          },
          {
            slug: "future-scheduled-guide",
            publishingStatus: "PUBLISHED",
            publishedAt: "2026-12-25T00:00:00.000Z",
            scheduledFor: "2026-12-25T00:00:00.000Z",
          },
          {
            slug: "draft-guide",
            publishingStatus: "DRAFT",
          },
        ],
      });

      const urls = entries.map((e) => e.url);
      expect(urls).toContain("https://dapperdrop.online/men/clothing/shirts");
      expect(urls).toContain("https://dapperdrop.online/men/clothing/jeans");
      expect(urls).toContain("https://dapperdrop.online/men/shoes/sneakers");
      expect(urls).toContain("https://dapperdrop.online/men/accessories/belts");
      expect(urls).toContain("https://dapperdrop.online/men/grooming/skincare");
      expect(urls).toContain("https://dapperdrop.online/deals/under-499");
      expect(urls).toContain("https://dapperdrop.online/deals/under-999");
      expect(urls).toContain("https://dapperdrop.online/brands/northloom");
      expect(urls).toContain("https://dapperdrop.online/product/verified-linen-shirt");
      expect(urls).toContain("https://dapperdrop.online/guides/live-buying-guide");

      expect(urls).not.toContain("https://dapperdrop.online/brands/archived-brand");
      expect(urls).not.toContain("https://dapperdrop.online/product/draft-shirt");
      expect(urls).not.toContain("https://dapperdrop.online/product/demo-mock-shirt");
      expect(urls).not.toContain(
        "https://dapperdrop.online/product/expired-only-shirt",
      );
      expect(urls).not.toContain(
        "https://dapperdrop.online/guides/future-scheduled-guide",
      );
      expect(urls).not.toContain("https://dapperdrop.online/guides/draft-guide");

      for (const blocked of [
        "/admin",
        "/login",
        "/account",
        "/search",
        "/saved",
        "/compare",
      ]) {
        expect(urls.some((u) => u.includes(blocked))).toBe(false);
      }
    });

    it("blocks private/search routes in robots.txt without blocking public categories", () => {
      const config = robots();
      const rules = Array.isArray(config.rules) ? config.rules[0]! : config.rules;
      expect(rules.disallow).toContain("/admin");
      expect(rules.disallow).toContain("/account");
      expect(rules.disallow).toContain("/api/");
      expect(rules.disallow).toContain("/search");
      expect(rules.disallow).toContain("/login");
      expect(rules.allow).toContain("/men");
      expect(rules.allow).toContain("/guides");
      expect(config.sitemap).toBe("https://dapperdrop.online/sitemap.xml");
    });
  });

  describe("Editorial Parser & Schema Validation", () => {
    it("parses guide markdown headings and lists without raw HTML injection", () => {
      const sections = parseGuideMarkdownSections(
        "# Title\n\n## Weave Checks\n\nCheck 155 GSM Oxford cloth.\n\n- Dense single-needle seams\n- Collar roll",
      );
      expect(sections).toHaveLength(1);
      expect(sections[0]?.id).toBe("weave-checks");
      expect(sections[0]?.blocks).toEqual([
        { type: "paragraph", text: "Check 155 GSM Oxford cloth." },
        { type: "list", items: ["Dense single-needle seams", "Collar roll"] },
      ]);
    });

    it("validates article upsert schema with related products and scheduled timestamps", () => {
      const valid = upsertArticleSchema.safeParse({
        slug: "best-budget-oxford-shirts-india",
        title: "Best Budget Oxford Shirts Under ₹1,999",
        bodyMarkdown:
          "## Construction Review\n\nLong-form substantive analysis exceeding forty characters cleanly.",
        authorName: "Arjun Mehta",
        readingTimeMinutes: 6,
        relatedDepartment: "clothing",
        publishingStatus: "PUBLISHED",
        scheduledFor: "2026-12-20T10:00:00.000Z",
        relatedProducts: [
          {
            productId: "40000000-0000-4000-8000-000000000001",
            sortOrder: 0,
            editorNote: "Top pick for warm climates",
          },
        ],
      });
      expect(valid.success).toBe(true);
    });
  });
});
