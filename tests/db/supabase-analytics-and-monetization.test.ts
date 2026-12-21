import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { adminRepository, offerRepository } from "@/repositories";
import { reconcileAffiliateConversionWithAudit } from "@/services/monetization.service";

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

describe("Live Supabase Phase 10 Analytics, Attribution, RLS & Monetization DB", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let adminUserId = "";
  let brandId = "";
  let categoryId = "";
  let productId = "";
  let offerId = "";
  const marketplaceId = "30000000-0000-4000-8000-000000000001";
  const createdVisitIds: string[] = [];
  const createdClickIds: string[] = [];
  const createdConvIds: string[] = [];

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    process.env.NEXT_PUBLIC_SUPABASE_URL = creds.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = creds.ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = creds.SERVICE_ROLE_KEY;

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    const aRes = await serviceClient.auth.admin.createUser({
      email: `analytics-admin-${suffix}@dapperdrop.test`,
      password: "AnalyticsAdmin!123",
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
    categoryId = catRes.data.id;

    const brandRes = await serviceClient
      .from("brands")
      .insert({
        slug: `attr-brand-${suffix}`,
        name: `Attr Brand ${suffix}`,
        is_active: true,
      })
      .select("id")
      .single();
    if (brandRes.error) throw brandRes.error;
    brandId = brandRes.data.id;

    const prodRes = await serviceClient
      .from("products")
      .insert({
        slug: `attr-shirt-${suffix}`,
        title: `Attribution Oxford ${suffix}`,
        brand_id: brandId,
        category_id: categoryId,
        product_type: "AFFILIATE",
        publishing_status: "PUBLISHED",
        is_demo: false,
      })
      .select("id")
      .single();
    if (prodRes.error) throw prodRes.error;
    productId = prodRes.data.id;

    const offerRes = await serviceClient
      .from("product_offers")
      .insert({
        product_id: productId,
        marketplace_id: marketplaceId,
        external_product_id: `FK-ATTR-${suffix}`,
        source_product_url: `https://www.flipkart.com/shirt/p/${suffix}`,
        affiliate_url: `https://www.flipkart.com/shirt/p/${suffix}?affid=dapperdrop`,
        selling_price: 1299,
        mrp: 2499,
        stock_status: "IN_STOCK",
        is_active: true,
        is_demo: false,
      })
      .select("id")
      .single();
    if (offerRes.error) throw offerRes.error;
    offerId = offerRes.data.id;
  });

  afterAll(async () => {
    if (createdConvIds.length > 0) {
      await serviceClient
        .from("affiliate_conversions")
        .delete()
        .in("id", createdConvIds);
    }
    if (createdClickIds.length > 0) {
      await serviceClient.from("outbound_clicks").delete().in("id", createdClickIds);
    }
    if (createdVisitIds.length > 0) {
      await serviceClient
        .from("analytics_visit_events")
        .delete()
        .in("id", createdVisitIds);
    }
    if (offerId) await serviceClient.from("product_offers").delete().eq("id", offerId);
    if (productId) await serviceClient.from("products").delete().eq("id", productId);
    if (brandId) await serviceClient.from("brands").delete().eq("id", brandId);
    if (adminUserId) await serviceClient.auth.admin.deleteUser(adminUserId);
  });

  it("enforces consent RLS on analytics_visit_events and disallowed surfaces on ad_slots", async () => {
    const unconsentedVisit = await anonClient.from("analytics_visit_events").insert({
      visitor_token_hash: `hash-${suffix}`,
      page_path: "/deals",
      consent_granted: false,
    });
    expect(unconsentedVisit.error).not.toBeNull();

    const consentedVisit = await anonClient.from("analytics_visit_events").insert({
      visitor_token_hash: `hash-${suffix}`,
      page_path: "/men/clothing/shirts",
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: `camp-${suffix}`,
      acquisition_channel: "paid_search",
      is_returning: true,
      consent_granted: true,
    });
    expect(consentedVisit.error).toBeNull();

    const persistedVisit = await serviceClient
      .from("analytics_visit_events")
      .select("id")
      .eq("visitor_token_hash", `hash-${suffix}`)
      .single();
    expect(persistedVisit.error).toBeNull();
    createdVisitIds.push(persistedVisit.data!.id);

    // Anon cannot read visitor telemetry
    const anonSelect = await anonClient.from("analytics_visit_events").select("id");
    expect(anonSelect.data ?? []).toHaveLength(0);

    // Disallowed ad placement surfaces are blocked at DB constraint level
    const badSurface = await serviceClient.from("ad_slots").insert({
      slot_key: `bad-auth-slot-${suffix}`,
      name: "Auth Ad Attempt",
      placement_surface: "LOGIN_FORM",
      is_enabled: true,
    });
    expect(badSurface.error).not.toBeNull();
  });

  it("records attributed outbound clicks, reconciles partner conversions, and aggregates Phase 10 report metrics", async () => {
    const click = await offerRepository.recordOutboundClick(serviceClient, {
      productId,
      offerId,
      marketplaceId,
      categoryId,
      sourcePage: "/deals/under-999",
      utmSource: "meta",
      utmMedium: "paid_social",
      utmCampaign: `meta-drop-${suffix}`,
      acquisitionChannel: "social_media",
      attributionId: `social_media_meta_${suffix}`,
      consentGranted: true,
    });
    createdClickIds.push(click.id);
    expect(click.acquisition_channel).toBe("social_media");
    expect(click.category_id).toBe(categoryId);

    // Anon cannot insert/select affiliate_conversions
    const anonConv = await anonClient.from("affiliate_conversions").select("id");
    expect(anonConv.data ?? []).toHaveLength(0);

    const reconciled = await reconcileAffiliateConversionWithAudit({
      client: serviceClient,
      actorUserId: adminUserId,
      rawInput: {
        marketplaceId,
        offerId,
        productId,
        outboundClickId: click.id,
        externalOrderRef: `OD-P10-${suffix}`,
        utmCampaign: `meta-drop-${suffix}`,
        conversionStatus: "APPROVED",
        orderAmountMinor: 129900,
        commissionMinor: 7800,
        currency: "INR",
      },
    });
    createdConvIds.push(reconciled.id);

    // Anon cannot execute get_admin_phase10_analytics_report
    const anonReport = await anonClient.rpc("get_admin_phase10_analytics_report", {
      days_back: 30,
    });
    expect(anonReport.error).not.toBeNull();

    const report = await adminRepository.getAdminPhase10AnalyticsReport(
      serviceClient,
      30,
    );
    expect(report.totalUniqueVisitors).toBeGreaterThanOrEqual(1);
    expect(report.totalOutboundClicks).toBeGreaterThanOrEqual(1);
    expect(report.conversionSummary.approvedCount).toBeGreaterThanOrEqual(1);
    expect(report.conversionSummary.approvedCommissionMinor).toBeGreaterThanOrEqual(
      7800,
    );
    expect(
      report.campaignPerformance.some((c) => c.campaign === `meta-drop-${suffix}`),
    ).toBe(true);
  });
});
