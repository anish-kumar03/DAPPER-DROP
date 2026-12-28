import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import { runMarketplaceSync } from "@/services/marketplace-sync.service";
import {
  isApprovedRedirectDestination,
  resolveAndTrackOutboundOffer,
} from "@/services/outbound-redirect.service";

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

describe("Live Supabase Phase 06 Marketplace Sync & Outbound /go/[offerId] Persistence", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let adminClient: SupabaseClient<Database>;
  let adminUserId = "";

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdProductIds: string[] = [];
  const createdSyncLogIds: string[] = [];

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    process.env.NEXT_PUBLIC_SUPABASE_URL = creds.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = creds.ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = creds.SERVICE_ROLE_KEY;

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    const password = "SyncTestPassword!234";
    const adminEmail = `sync-admin-${suffix}@dapperdrop.test`;
    const aRes = await serviceClient.auth.admin.createUser({
      email: adminEmail,
      password,
      email_confirm: true,
    });
    if (aRes.error || !aRes.data.user) throw aRes.error;
    adminUserId = aRes.data.user.id;

    await serviceClient.from("user_roles").insert({
      user_id: adminUserId,
      role: "ADMIN",
      granted_by: adminUserId,
    });

    adminClient = createTypedClient(creds.API_URL, creds.ANON_KEY);
    await adminClient.auth.signInWithPassword({ email: adminEmail, password });
  });

  afterAll(async () => {
    if (createdProductIds.length > 0) {
      await serviceClient.from("products").delete().in("id", createdProductIds);
    }
    if (createdSyncLogIds.length > 0) {
      await serviceClient.from("sync_logs").delete().in("id", createdSyncLogIds);
    }
    await serviceClient.from("brands").delete().eq("slug", `syncbrand-${suffix}`);
    await serviceClient
      .from("marketplace_categories")
      .delete()
      .eq("external_category_id", `sync_cat_${suffix}`);
    if (adminUserId) {
      await serviceClient.auth.admin.deleteUser(adminUserId);
    }
  });

  it("synchronizes paginated feeds, deduplicates re-imports, emits PRICE_DROP events, and recovers expired URLs", async () => {
    const extId = `FK-SYNC-${suffix}`;
    let listingCalls = 0;
    let feedPhase: "initial" | "price_drop" = "initial";

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/affiliate/api/")) {
        listingCalls++;
        const versionTag = listingCalls === 1 ? "stale" : "fresh";
        return new Response(
          JSON.stringify({
            apiGroups: {
              affiliate: {
                apiListings: {
                  [`sync_cat_${suffix}`]: {
                    apiName: "Sync Test Shirts",
                    availableVariants: {
                      "v1.1.0": {
                        resourceName: `sync_cat_${suffix}`,
                        get: `https://affiliate-api.flipkart.net/affiliate/1.0/feeds/${versionTag}/shirts.json`,
                        deltaGet: `https://affiliate-api.flipkart.net/affiliate/1.0/deltaFeeds/${versionTag}/shirts.json`,
                      },
                    },
                  },
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("/feeds/stale/shirts.json")) {
        return new Response(JSON.stringify({}), { status: 410 });
      }

      if (url.includes("/feeds/fresh/shirts.json") && !url.includes("page=2")) {
        const sale = feedPhase === "initial" ? 1899 : 1499;
        return new Response(
          JSON.stringify({
            nextUrl:
              "https://affiliate-api.flipkart.net/affiliate/1.0/feeds/fresh/shirts.json?page=2",
            validTill: Date.now() + 3600_000,
            productInfoList: [
              {
                lastUpdated: Date.now(),
                productBaseInfoV1: {
                  productId: extId,
                  title: `Sync Test Linen Shirt ${suffix}`,
                  productDescription: "Verified fixture feed product.",
                  maximumRetailPrice: { amount: 2999, currency: "INR" },
                  flipkartSellingPrice: { amount: sale, currency: "INR" },
                  productUrl: `https://www.flipkart.com/sync-shirt-${suffix}/p/itm1?pid=${extId}`,
                  productBrand: `SyncBrand-${suffix}`,
                  inStock: true,
                  categoryPath: "Clothing > Shirts",
                  imageUrls: {
                    "800x800": "https://rukminim2.flixcart.com/image/800/800/test.jpg",
                  },
                  attributes: { size: "L", color: "Navy" },
                },
                categorySpecificInfoV1: { sellerName: "RetailNet" },
              },
              // Invalid item without selling price -> partial rejection
              {
                productBaseInfoV1: {
                  productId: "BAD-ITEM",
                  title: "Invalid",
                  productUrl: "https://www.flipkart.com/bad",
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("page=2")) {
        return new Response(
          JSON.stringify({ validTill: Date.now() + 3600_000, productInfoList: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({}), { status: 404 });
    };

    const provider = new FlipkartAffiliateProvider({
      affiliateId: "test-aff-id",
      affiliateToken: "test-secret-token",
      fetchImpl: mockFetch,
      minRequestSpacingMs: 0,
      maxRetries: 0,
    });

    const firstSync = await runMarketplaceSync({
      client: adminClient,
      actorUserId: adminUserId,
      providerOverride: provider,
      rawInput: {
        mode: "CATEGORY_FEED",
        externalCategoryId: `sync_cat_${suffix}`,
        maxPages: 2,
      },
    });
    createdSyncLogIds.push(firstSync.syncLog.id);

    expect(firstSync.status).toBe("PARTIAL");
    expect(firstSync.createdCount).toBe(1);
    expect(firstSync.updatedCount).toBe(0);
    expect(firstSync.rejectedCount).toBe(1);

    const { data: extRow } = await serviceClient
      .from("external_product_identifiers")
      .select("product_id")
      .eq("external_product_id", extId)
      .single();
    expect(extRow?.product_id).toBeTruthy();
    if (extRow?.product_id) {
      createdProductIds.push(extRow.product_id);
    }

    // Re-sync with lower price -> deduplicates cleanly and emits PRICE_DROP
    feedPhase = "price_drop";
    const secondSync = await runMarketplaceSync({
      client: adminClient,
      actorUserId: adminUserId,
      providerOverride: provider,
      rawInput: {
        mode: "CATEGORY_FEED",
        externalCategoryId: `sync_cat_${suffix}`,
        maxPages: 2,
      },
    });
    createdSyncLogIds.push(secondSync.syncLog.id);

    expect(secondSync.createdCount).toBe(0);
    expect(secondSync.updatedCount).toBe(1);

    const { data: offerRow } = await serviceClient
      .from("product_offers")
      .select("id, selling_price, seller_name")
      .eq("external_product_id", extId)
      .single();
    expect(offerRow?.selling_price).toBe(1499);
    expect(offerRow?.seller_name).toBe("RetailNet");

    const { data: events } = await serviceClient
      .from("deal_events")
      .select("event_type, previous_price, new_price")
      .eq("offer_id", offerRow!.id);
    expect(
      events?.some((e) => e.event_type === "PRICE_DROP" && e.new_price === 1499),
    ).toBe(true);

    // Real outbound click tracking on /go/[offerId] domain logic
    const redirectRes = await resolveAndTrackOutboundOffer({
      offerId: offerRow!.id,
      userId: null,
      referrer: "https://dapperdrop.online/deals",
      clientKey: "test-browser-1",
    });
    expect(redirectRes.status).toBe("REDIRECT");
    if (redirectRes.status === "REDIRECT") {
      expect(new URL(redirectRes.destinationUrl).searchParams.get("affid")).toBe(
        "test-aff-id",
      );
    }

    const { count: clickCount } = await serviceClient
      .from("outbound_clicks")
      .select("id", { count: "exact", head: true })
      .eq("offer_id", offerRow!.id);
    expect(clickCount).toBe(1);
  });

  it("isolates MOCK_DEMO sync products as DRAFT + is_demo=true and blocks them from public catalog and /go/[offerId]", async () => {
    const demoSync = await runMarketplaceSync({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: { mode: "MOCK_DEMO" },
    });
    createdSyncLogIds.push(demoSync.syncLog.id);
    expect(demoSync.status).toBe("SUCCEEDED");

    const { data: demoProducts } = await serviceClient
      .from("products")
      .select("id, publishing_status, is_demo")
      .eq("is_demo", true);

    for (const p of demoProducts ?? []) {
      createdProductIds.push(p.id);
      expect(p.publishing_status).toBe("DRAFT");
    }

    // Anonymous public read must see zero demo items
    const { data: anonDemo } = await anonClient
      .from("products")
      .select("id")
      .eq("is_demo", true);
    expect(anonDemo).toEqual([]);

    const { data: demoOffer } = await serviceClient
      .from("product_offers")
      .select("id")
      .eq("is_demo", true)
      .limit(1)
      .maybeSingle();

    if (demoOffer) {
      const blockedDemoGo = await resolveAndTrackOutboundOffer({
        offerId: demoOffer.id,
      });
      expect(blockedDemoGo.status).toBe("UNAVAILABLE");
    }
  });

  it("validates approved marketplace host allowlists against arbitrary open redirects", () => {
    const allowed = ["flipkart.com", "www.flipkart.com", "dl.flipkart.com"];
    expect(
      isApprovedRedirectDestination("https://www.flipkart.com/shirt/p/itm1", allowed),
    ).toBe(true);
    expect(
      isApprovedRedirectDestination("https://dl.flipkart.com/dl/shirt", allowed),
    ).toBe(true);
    expect(
      isApprovedRedirectDestination(
        "https://flipkart.com@evil.example.com/phish",
        allowed,
      ),
    ).toBe(false);
    expect(
      isApprovedRedirectDestination("https://evil-flipkart.com/phish", allowed),
    ).toBe(false);
    expect(isApprovedRedirectDestination("javascript:alert(1)", allowed)).toBe(false);
  });
});
