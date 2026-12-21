import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { discoveryRepository, editorialRepository } from "@/repositories";
import { saveAdminArticleWithAudit } from "@/services/editorial-cms.service";

interface LocalSupabaseStatus {
  API_URL: string;
  ANON_KEY: string;
  SERVICE_ROLE_KEY: string;
}

function getLocalSupabaseCredentials(): LocalSupabaseStatus {
  if (
    process.env.SUPABASE_TEST_URL &&
    process.env.SUPABASE_TEST_ANON_KEY &&
    process.env.SUPABASE_TEST_SERVICE_ROLE_KEY
  ) {
    return {
      API_URL: process.env.SUPABASE_TEST_URL,
      ANON_KEY: process.env.SUPABASE_TEST_ANON_KEY,
      SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
    };
  }
  const raw = execSync("npx supabase status --output json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(raw) as LocalSupabaseStatus;
}

function createTypedClient(url: string, key: string): SupabaseClient<Database> {
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

describe("Live Supabase Phase 09 Editorial CMS, Scheduling RLS & Crawlability Queries", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let adminUserId = "";
  let brandId = "";
  let publishedProductId = "";
  let draftProductId = "";
  const createdArticleIds: string[] = [];

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    process.env.NEXT_PUBLIC_SUPABASE_URL = creds.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = creds.ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = creds.SERVICE_ROLE_KEY;

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    const aRes = await serviceClient.auth.admin.createUser({
      email: `editorial-admin-${suffix}@dapperdrop.test`,
      password: "EditorialAdmin!123",
      email_confirm: true,
    });
    if (aRes.error || !aRes.data.user) throw aRes.error;
    adminUserId = aRes.data.user.id;

    const catRes = await serviceClient
      .from("categories")
      .select("id")
      .eq("slug", "shirts")
      .single();
    if (catRes.error) throw catRes.error;

    const brandRes = await serviceClient
      .from("brands")
      .insert({
        slug: `seo-brand-${suffix}`,
        name: `SEO Brand ${suffix}`,
        seo_description: "Custom SEO brand overview description.",
        is_active: true,
      })
      .select("id")
      .single();
    if (brandRes.error) throw brandRes.error;
    brandId = brandRes.data.id;

    const pubProdRes = await serviceClient
      .from("products")
      .insert({
        slug: `seo-live-shirt-${suffix}`,
        title: `SEO Live Oxford Shirt ${suffix}`,
        brand_id: brandId,
        category_id: catRes.data.id,
        product_type: "MANUAL",
        publishing_status: "PUBLISHED",
        is_demo: false,
      })
      .select("id")
      .single();
    if (pubProdRes.error) throw pubProdRes.error;
    publishedProductId = pubProdRes.data.id;

    const draftProdRes = await serviceClient
      .from("products")
      .insert({
        slug: `seo-draft-shirt-${suffix}`,
        title: `SEO Draft Shirt ${suffix}`,
        brand_id: brandId,
        category_id: catRes.data.id,
        product_type: "MANUAL",
        publishing_status: "DRAFT",
        is_demo: false,
      })
      .select("id")
      .single();
    if (draftProdRes.error) throw draftProdRes.error;
    draftProductId = draftProdRes.data.id;
  });

  afterAll(async () => {
    if (createdArticleIds.length > 0) {
      await serviceClient.from("articles").delete().in("id", createdArticleIds);
    }
    if (publishedProductId) {
      await serviceClient.from("products").delete().eq("id", publishedProductId);
    }
    if (draftProductId) {
      await serviceClient.from("products").delete().eq("id", draftProductId);
    }
    if (brandId) {
      await serviceClient.from("brands").delete().eq("id", brandId);
    }
    if (adminUserId) {
      await serviceClient.auth.admin.deleteUser(adminUserId);
    }
  });

  it("enforces scheduled publication & draft RLS boundaries and excludes ineligible items from crawl queries", async () => {
    const liveGuide = await saveAdminArticleWithAudit({
      client: serviceClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `live-seo-guide-${suffix}`,
        title: `Live Menswear Shirt Research ${suffix}`,
        excerpt: "Substantive construction analysis of breathable Oxford cloth.",
        bodyMarkdown:
          "## Construction Notes\n\nSingle-needle stitching and mid-weight 160 GSM yarn counts improve longevity.",
        authorName: "Arjun Mehta",
        authorRole: "Menswear Editor",
        seoTitle: `Menswear Shirt Research ${suffix}`,
        seoDescription:
          "In-depth Oxford fabric weight and durability comparison guide.",
        readingTimeMinutes: 6,
        relatedDepartment: "clothing",
        publishingStatus: "PUBLISHED",
        publishedAt: new Date(Date.now() - 60_000).toISOString(),
        relatedProducts: [
          {
            productId: publishedProductId,
            sortOrder: 0,
            editorNote: "Verified live pick",
          },
          { productId: draftProductId, sortOrder: 1, editorNote: "Should stay hidden" },
        ],
      },
    });
    createdArticleIds.push(liveGuide.id);

    const scheduledGuide = await saveAdminArticleWithAudit({
      client: serviceClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `future-seo-guide-${suffix}`,
        title: `Future Scheduled Guide ${suffix}`,
        bodyMarkdown:
          "## Scheduled Preview\n\nThis guide is scheduled for future release and must remain hidden publicly.",
        authorName: "Arjun Mehta",
        publishingStatus: "PUBLISHED",
        scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });
    createdArticleIds.push(scheduledGuide.id);

    const draftGuide = await saveAdminArticleWithAudit({
      client: serviceClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `draft-seo-guide-${suffix}`,
        title: `Draft Guide ${suffix}`,
        bodyMarkdown:
          "## Draft Content\n\nDraft content stays restricted exclusively to administrators.",
        authorName: "Arjun Mehta",
        publishingStatus: "DRAFT",
      },
    });
    createdArticleIds.push(draftGuide.id);

    // Anon queries can read ONLY live published guide & ONLY published related products
    const publicDetail = await editorialRepository.getPublishedArticleBySlugDb(
      anonClient,
      `live-seo-guide-${suffix}`,
    );
    expect(publicDetail?.slug).toBe(`live-seo-guide-${suffix}`);
    expect(publicDetail?.relatedProducts.map((p) => p.slug)).toEqual([
      `seo-live-shirt-${suffix}`,
    ]);

    const hiddenScheduled = await editorialRepository.getPublishedArticleBySlugDb(
      anonClient,
      `future-seo-guide-${suffix}`,
    );
    expect(hiddenScheduled).toBeNull();

    const hiddenDraft = await editorialRepository.getPublishedArticleBySlugDb(
      anonClient,
      `draft-seo-guide-${suffix}`,
    );
    expect(hiddenDraft).toBeNull();

    // Sitemap query uses anonymous public read client cleanly
    const crawlable =
      await discoveryRepository.listCrawlableCatalogForSitemapDb(anonClient);
    expect(crawlable.products.some((p) => p.slug === `seo-live-shirt-${suffix}`)).toBe(
      true,
    );
    expect(crawlable.products.some((p) => p.slug === `seo-draft-shirt-${suffix}`)).toBe(
      false,
    );
    expect(crawlable.brands.some((b) => b.slug === `seo-brand-${suffix}`)).toBe(true);
    expect(crawlable.articles.some((a) => a.slug === `live-seo-guide-${suffix}`)).toBe(
      true,
    );
  });
});
