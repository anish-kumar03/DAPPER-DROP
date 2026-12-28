import type { MetadataRoute } from "next";
import { DEMO_FIXTURE_BRANDS } from "@/features/catalog/data/fixtures";
import { STARTER_EDITORIAL_GUIDES } from "@/features/editorial/data/starter-guides";
import {
  createSupabasePublicReadClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { isDemoFixtureFallbackAllowed } from "@/lib/ops/routing";
import { resolveSiteOrigin } from "@/lib/seo/metadata";
import { buildSitemapEntries } from "@/lib/seo/sitemap-builder";
import { discoveryRepository } from "@/repositories";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = resolveSiteOrigin();

  if (!isSupabaseAuthConfigured()) {
    if (!isDemoFixtureFallbackAllowed()) {
      return buildSitemapEntries({ origin });
    }
    return buildSitemapEntries({
      origin,
      brands: DEMO_FIXTURE_BRANDS.map((b) => ({ slug: b.slug, isActive: true })),
      articles: STARTER_EDITORIAL_GUIDES.map((g) => ({
        slug: g.slug,
        updatedAt: g.updatedAt,
        publishedAt: g.publishedAt,
        publishingStatus: "PUBLISHED",
      })),
    });
  }

  try {
    const client = createSupabasePublicReadClient();
    const crawlable =
      await discoveryRepository.listCrawlableCatalogForSitemapDb(client);
    return buildSitemapEntries({
      origin,
      products: crawlable.products,
      brands: crawlable.brands,
      articles: crawlable.articles,
    });
  } catch {
    return buildSitemapEntries({ origin });
  }
}
