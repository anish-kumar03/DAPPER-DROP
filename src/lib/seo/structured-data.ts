import type { BreadcrumbItem } from "@/components/common/breadcrumb";
import { siteConfig } from "@/config/site";
import { buildCanonicalUrl, resolveSiteOrigin } from "@/lib/seo/metadata";
import type { DiscoveryProductDetail } from "@/repositories/discovery.repository";

export function buildOrganizationJsonLd(origin?: string) {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: base,
    logo: `${base}/icon.svg`,
    description: siteConfig.description,
  };
}

export function buildWebSiteJsonLd(origin?: string) {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: base,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbListJsonLd(
  items: readonly BreadcrumbItem[],
  currentPath?: string,
  origin?: string,
) {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((crumb, index) => {
      const resolvedUrl = crumb.href
        ? buildCanonicalUrl(crumb.href, base)
        : index === items.length - 1 && currentPath
          ? buildCanonicalUrl(currentPath, base)
          : undefined;
      return {
        "@type": "ListItem",
        position: index + 1,
        name: crumb.label,
        ...(resolvedUrl ? { item: resolvedUrl } : {}),
      };
    }),
  };
}

export function buildCollectionPageJsonLd(params: {
  name: string;
  description: string;
  path: string;
  origin?: string;
}) {
  const url = buildCanonicalUrl(params.path, params.origin);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: params.name,
    description: params.description,
    url,
    isPartOf: {
      "@type": "WebSite",
      name: siteConfig.name,
      url: (params.origin ?? resolveSiteOrigin()).replace(/\/+$/, ""),
    },
  };
}

function mapSchemaAvailability(
  stockStatus: string,
  isStale?: boolean,
): string | undefined {
  if (isStale) {
    return undefined;
  }
  switch (stockStatus) {
    case "in_stock":
      return "https://schema.org/InStock";
    case "low_stock":
      return "https://schema.org/LimitedAvailability";
    case "out_of_stock":
      return "https://schema.org/OutOfStock";
    default:
      return undefined;
  }
}

/**
 * Builds strict Schema.org `Product` + `Offer` markup using ONLY verified catalog
 * fields matching visible UI. Never asserts Dapper Drop as the seller when offers
 * fulfill on external marketplaces, never maps seller ratings as product ratings,
 * and never invents prices, reviews, or stock availability.
 */
export interface ProductOfferJsonLd {
  readonly "@type": "Offer";
  readonly url: string;
  readonly priceCurrency: string;
  readonly price: string;
  readonly availability?: string;
  readonly priceValidUntil?: string;
  readonly itemCondition: string;
  readonly seller: {
    readonly "@type": "Organization";
    readonly name: string;
  };
}

export interface ProductJsonLd {
  readonly "@context": "https://schema.org";
  readonly "@type": "Product";
  readonly name: string;
  readonly url: string;
  readonly sku: string;
  readonly description?: string;
  readonly image?: readonly string[];
  readonly brand: {
    readonly "@type": "Brand";
    readonly name: string;
  };
  readonly category: string;
  readonly aggregateRating?: {
    readonly "@type": "AggregateRating";
    readonly ratingValue: string;
    readonly reviewCount: number;
  };
  readonly offers?: ProductOfferJsonLd | readonly ProductOfferJsonLd[];
}

export function buildProductStructuredData(
  detail: DiscoveryProductDetail,
  origin?: string,
): ProductJsonLd {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  const productUrl = buildCanonicalUrl(`/product/${detail.item.slug}`, base);
  const verifiedImages = detail.images.map((img) => img.url).filter(Boolean);

  const validLiveOffers =
    !detail.item.isFixture && detail.offers.length > 0
      ? detail.offers.filter(
          (offer) =>
            !offer.isDemo &&
            (offer.dealStatus === "ACTIVE" ||
              offer.dealStatus === "NEEDS_VERIFICATION" ||
              offer.dealStatus === undefined) &&
            offer.sellingPriceMinor > 0,
        )
      : [];

  const structuredOffers = validLiveOffers.map((offer) => {
    const availability = mapSchemaAvailability(offer.stockStatus, offer.isStale);
    const merchantName =
      detail.item.productType === "OWNED"
        ? siteConfig.name
        : offer.sellerName
          ? `${offer.sellerName} via ${offer.marketplaceName}`
          : offer.marketplaceName;

    return {
      "@type": "Offer" as const,
      url: `${base}/go/${encodeURIComponent(offer.offerId)}`,
      priceCurrency: offer.currency,
      price: (offer.sellingPriceMinor / 100).toFixed(2),
      ...(availability ? { availability } : {}),
      ...(offer.offerExpiry ? { priceValidUntil: offer.offerExpiry } : {}),
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization" as const,
        name: merchantName,
      },
    };
  });

  const hasVerifiedProductRating =
    !detail.item.isFixture &&
    detail.item.productRating !== null &&
    detail.item.productRatingCount !== null &&
    detail.item.productRatingCount > 0;

  return {
    "@context": "https://schema.org" as const,
    "@type": "Product" as const,
    name: detail.item.title,
    url: productUrl,
    sku: detail.variants[0]?.sku ?? detail.item.slug,
    ...(detail.item.description ? { description: detail.item.description } : {}),
    ...(verifiedImages.length > 0 ? { image: verifiedImages } : {}),
    brand: {
      "@type": "Brand" as const,
      name: detail.item.brand,
    },
    category: `${detail.item.department} > ${detail.item.categoryName}`,
    ...(hasVerifiedProductRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating" as const,
            ratingValue: detail.item.productRating!.toFixed(1),
            reviewCount: detail.item.productRatingCount!,
          },
        }
      : {}),
    ...(structuredOffers.length === 1 && structuredOffers[0]
      ? { offers: structuredOffers[0] }
      : structuredOffers.length > 1
        ? { offers: structuredOffers }
        : {}),
  };
}

export interface ArticleStructuredDataInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly imageUrl?: string | null;
  readonly authorName: string;
  readonly categoryName?: string | null;
  readonly publishedAt?: string | null;
  readonly updatedAt?: string | null;
}

export function buildArticleStructuredData(
  article: ArticleStructuredDataInput,
  origin?: string,
) {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  const articleUrl = buildCanonicalUrl(`/guides/${article.slug}`, base);
  const imageUrl = article.imageUrl ?? `${base}/opengraph-image`;

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    url: articleUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    image: [imageUrl],
    ...(article.categoryName ? { articleSection: article.categoryName } : {}),
    author: {
      "@type": "Person",
      name: article.authorName,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: base,
      logo: {
        "@type": "ImageObject",
        url: `${base}/icon.svg`,
      },
    },
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
  };
}
