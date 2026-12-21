import type { MetadataRoute } from "next";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { SEO_DEAL_BUCKETS } from "@/features/deals/utils/deal-buckets";
import { buildCanonicalUrl, resolveSiteOrigin } from "@/lib/seo/metadata";

export interface SitemapProductRecord {
  readonly slug: string;
  readonly updatedAt?: string | null;
  readonly publishingStatus?: string;
  readonly isDemo?: boolean;
  readonly hasNonExpiredOffer?: boolean;
}

export interface SitemapBrandRecord {
  readonly slug: string;
  readonly updatedAt?: string | null;
  readonly isActive?: boolean;
}

export interface SitemapArticleRecord {
  readonly slug: string;
  readonly updatedAt?: string | null;
  readonly publishedAt?: string | null;
  readonly scheduledFor?: string | null;
  readonly publishingStatus?: string;
}

export const DISALLOWED_SEO_PREFIXES = [
  "/api",
  "/admin",
  "/account",
  "/login",
  "/register",
  "/verify-otp",
  "/auth",
  "/search",
  "/saved",
  "/compare",
  "/go",
  "/notifications",
] as const;

export function isCrawlEligiblePath(pathname: string): boolean {
  const clean = pathname.split("?")[0] ?? "/";
  return !DISALLOWED_SEO_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

/**
 * Generates deduplicated, cleanly canonicalized sitemap entries containing only
 * crawl-eligible public hubs, categories, deal buckets, brands, products, and guides.
 */
export function buildSitemapEntries(params: {
  origin?: string;
  products?: readonly SitemapProductRecord[];
  brands?: readonly SitemapBrandRecord[];
  articles?: readonly SitemapArticleRecord[];
  nowMs?: number;
}): MetadataRoute.Sitemap {
  const origin = (params.origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  const nowMs = params.nowMs ?? Date.now();
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const register = (
    path: string,
    options: {
      changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
      priority: number;
      lastModified?: Date;
    },
  ) => {
    if (!isCrawlEligiblePath(path)) {
      return;
    }
    const url = buildCanonicalUrl(path, origin);
    if (!entries.has(url)) {
      entries.set(url, {
        url,
        changeFrequency: options.changeFrequency,
        priority: options.priority,
        ...(options.lastModified ? { lastModified: options.lastModified } : {}),
      });
    }
  };

  // Core hubs
  register("/", { changeFrequency: "daily", priority: 1.0 });
  register("/men", { changeFrequency: "daily", priority: 0.9 });
  register("/deals", { changeFrequency: "hourly", priority: 0.9 });
  register("/brands", { changeFrequency: "weekly", priority: 0.8 });
  register("/guides", { changeFrequency: "weekly", priority: 0.85 });
  register("/history", { changeFrequency: "daily", priority: 0.65 });
  register("/affiliate-disclosure", { changeFrequency: "monthly", priority: 0.5 });
  register("/privacy", { changeFrequency: "monthly", priority: 0.5 });
  register("/terms", { changeFrequency: "monthly", priority: 0.5 });
  register("/cookies", { changeFrequency: "monthly", priority: 0.4 });
  register("/contact", { changeFrequency: "monthly", priority: 0.5 });

  // Clean departments + 34 indexable subcategories
  for (const group of STOREFRONT_CATEGORIES) {
    register(group.href, { changeFrequency: "daily", priority: 0.85 });
    for (const sub of group.subcategories) {
      register(`/men/${group.slug}/${sub.slug}`, {
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  }

  // Dedicated clean budget deal landing pages (/deals/under-499, /deals/under-999, ...)
  for (const bucket of SEO_DEAL_BUCKETS) {
    register(bucket.href, { changeFrequency: "daily", priority: 0.8 });
  }

  // Dynamic active brands
  for (const brand of params.brands ?? []) {
    if (brand.isActive === false || !brand.slug) {
      continue;
    }
    register(`/brands/${encodeURIComponent(brand.slug)}`, {
      changeFrequency: "weekly",
      priority: 0.75,
      lastModified: brand.updatedAt ? new Date(brand.updatedAt) : undefined,
    });
  }

  // Dynamic eligible published non-demo products
  for (const product of params.products ?? []) {
    if (
      !product.slug ||
      product.isDemo ||
      (product.publishingStatus && product.publishingStatus !== "PUBLISHED") ||
      product.hasNonExpiredOffer === false
    ) {
      continue;
    }
    register(`/product/${encodeURIComponent(product.slug)}`, {
      changeFrequency: "daily",
      priority: 0.8,
      lastModified: product.updatedAt ? new Date(product.updatedAt) : undefined,
    });
  }

  // Dynamic published & non-future-scheduled editorial articles
  for (const article of params.articles ?? []) {
    if (!article.slug) {
      continue;
    }
    if (article.publishingStatus && article.publishingStatus !== "PUBLISHED") {
      continue;
    }
    if (article.publishedAt) {
      const pubMs = Date.parse(article.publishedAt);
      if (Number.isFinite(pubMs) && pubMs > nowMs) {
        continue;
      }
    }
    if (article.scheduledFor) {
      const schedMs = Date.parse(article.scheduledFor);
      if (Number.isFinite(schedMs) && schedMs > nowMs) {
        continue;
      }
    }
    const modSource = article.updatedAt ?? article.publishedAt;
    register(`/guides/${encodeURIComponent(article.slug)}`, {
      changeFrequency: "weekly",
      priority: 0.75,
      lastModified: modSource ? new Date(modSource) : undefined,
    });
  }

  return Array.from(entries.values());
}
