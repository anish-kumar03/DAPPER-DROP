import type { Metadata } from "next";
import { getPublicEnv } from "@/config/env.public";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { siteConfig } from "@/config/site";
import type { StorefrontDepartment } from "@/types/domain";

export const INDEX_FOLLOW_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

export const NOINDEX_FOLLOW_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: true,
};

export const NOINDEX_NOFOLLOW_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
};

/**
 * Resolves the canonical origin without trailing slashes, defaulting safely to
 * `https://dapperdrop.online` when env vars are unset in build/preview environments.
 */
export function resolveSiteOrigin(): string {
  try {
    return getPublicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  } catch {
    return siteConfig.domain;
  }
}

/**
 * Builds a clean, query-free canonical URL for indexable routes.
 */
export function buildCanonicalUrl(pathname: string, origin?: string): string {
  const base = (origin ?? resolveSiteOrigin()).replace(/\/+$/, "");
  const withoutQuery = pathname.split("?")[0]?.split("#")[0] ?? "/";
  const normalizedPath =
    withoutQuery === "/" ? "/" : `/${withoutQuery.replace(/^\/+|\/+$/g, "")}`;
  return normalizedPath === "/" ? `${base}/` : `${base}${normalizedPath}`;
}

export interface PublicSeoMetadataParams {
  readonly title: string;
  readonly description: string;
  readonly canonicalPath: string;
  readonly ogImageUrl?: string | null;
  readonly ogImageAlt?: string;
  readonly ogType?: "website" | "article";
  readonly publishedTime?: string | null;
  readonly modifiedTime?: string | null;
  readonly authors?: readonly string[];
  readonly keywords?: readonly string[];
  readonly noIndex?: boolean;
}

/**
 * Generates consistent, clean Metadata across storefront pages with explicit
 * canonical URLs (zero unnecessary query strings), OpenGraph, Twitter, and robots.
 */
export function buildPublicPageMetadata(params: PublicSeoMetadataParams): Metadata {
  const origin = resolveSiteOrigin();
  const canonicalUrl = buildCanonicalUrl(params.canonicalPath, origin);
  const ogImage = params.ogImageUrl ? params.ogImageUrl : `${origin}/opengraph-image`;
  const ogAlt = params.ogImageAlt ?? `${params.title} — ${siteConfig.name}`;

  const baseOg = {
    siteName: siteConfig.name,
    title: params.title,
    description: params.description,
    url: canonicalUrl,
    images: [{ url: ogImage, alt: ogAlt }],
  };

  return {
    title: params.title,
    description: params.description,
    keywords: params.keywords ? [...params.keywords] : undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: params.noIndex ? NOINDEX_FOLLOW_ROBOTS : INDEX_FOLLOW_ROBOTS,
    openGraph:
      params.ogType === "article"
        ? {
            ...baseOg,
            type: "article",
            ...(params.publishedTime ? { publishedTime: params.publishedTime } : {}),
            ...(params.modifiedTime ? { modifiedTime: params.modifiedTime } : {}),
            ...(params.authors && params.authors.length > 0
              ? { authors: [...params.authors] }
              : {}),
          }
        : {
            ...baseOg,
            type: "website",
          },
    twitter: {
      card: "summary_large_image",
      title: params.title,
      description: params.description,
      images: [ogImage],
    },
  };
}

export function buildSubcategorySeoMetadata(
  department: StorefrontDepartment,
  categorySlug: string,
): Metadata {
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === department);
  const sub = group?.subcategories.find((item) => item.slug === categorySlug);
  if (!group || !sub) {
    return {
      title: "Category Unavailable",
      robots: NOINDEX_NOFOLLOW_ROBOTS,
    };
  }
  return buildPublicPageMetadata({
    title: `Men's ${sub.name} — ${group.name}`,
    description: `${sub.description} Compare verified offers, specifications, and prices across Dapper Drop.`,
    canonicalPath: `/men/${department}/${sub.slug}`,
  });
}
