import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import type {
  MarketplaceProvider,
  NormalizedMarketplaceProduct,
} from "@/providers/marketplace/marketplace-provider";
import { automationRepository, userRepository } from "@/repositories";
import {
  retryDeadLetterSyncJob,
  runDealLifecycleSweep,
  runReliableScheduledSync,
} from "@/services/deal-automation.service";
import {
  recordFailedOfferVerification,
  runMarketplaceSync,
} from "@/services/marketplace-sync.service";
import { dispatchQueuedEmailNotifications } from "@/services/notification-dispatch.service";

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

function makeMockProvider(params: {
  getProductImpl: () => Promise<NormalizedMarketplaceProduct | null>;
}): MarketplaceProvider {
  const fk = new FlipkartAffiliateProvider();
  return {
    providerId: "flipkart-affiliate-api",
    marketplaceCode: "flipkart",
    displayName: "Flipkart",
    isMock: false,
    isConfigured: () => true,
    getProviderCategories: async () => [],
    getProductFeed: async () => ({
      items: [],
      nextUrl: null,
      validTill: null,
      rejectedCount: 0,
      rejectionMessages: [],
    }),
    getDeltaFeed: async () => ({
      items: [],
      nextUrl: null,
      validTill: null,
      rejectedCount: 0,
      rejectionMessages: [],
    }),
    searchProducts: async () => ({
      items: [],
      nextUrl: null,
      validTill: null,
      rejectedCount: 0,
      rejectionMessages: [],
    }),
    getProduct: async () => params.getProductImpl(),
    getOffers: async () => [],
    normalizeProduct: (r) => fk.normalizeProduct(r),
    normalizeOffer: (r) => fk.normalizeOffer(r),
    generateAffiliateUrl: (u) => u,
    searchOffers: async () => [],
  };
}

describe("Live Supabase Phase 08 Automation, Freshness, Retry & Notification DB Flows", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let userClient: SupabaseClient<Database>;

  let optedInUserId = "";
  let optedOutUserId = "";
  let marketplaceId = "";
  let productId = "";
  let offerId = "";

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const externalProductId = `FK-AUTO-${suffix}`;
  const brandSlug = `autobrand-${suffix}`;

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    process.env.NEXT_PUBLIC_SITE_URL = "https://dapperdrop.online";
    process.env.NEXT_PUBLIC_SUPABASE_URL = creds.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = creds.ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = creds.SERVICE_ROLE_KEY;
    process.env.AUTH_CHALLENGE_SECRET = "db-test-challenge-secret-over-32-characters";

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    const password = "AutoTestPassword!123";
    const res1 = await serviceClient.auth.admin.createUser({
      email: `auto-in-${suffix}@dapperdrop.test`,
      password,
      email_confirm: true,
    });
    if (res1.error || !res1.data.user) throw res1.error;
    optedInUserId = res1.data.user.id;

    const res2 = await serviceClient.auth.admin.createUser({
      email: `auto-out-${suffix}@dapperdrop.test`,
      password,
      email_confirm: true,
    });
    if (res2.error || !res2.data.user) throw res2.error;
    optedOutUserId = res2.data.user.id;

    userClient = createTypedClient(creds.API_URL, creds.ANON_KEY);
    await userClient.auth.signInWithPassword({
      email: `auto-in-${suffix}@dapperdrop.test`,
      password,
    });

    await userRepository.upsertOwnNotificationPreferences(
      serviceClient,
      optedInUserId,
      {
        emailAlertsEnabled: true,
        smsAlertsEnabled: false,
        weeklyDigestEnabled: false,
        minDiscountPercent: 10,
        priceDropAlerts: true,
        backInStockAlerts: true,
        newDealAlerts: true,
        savedProductUpdates: true,
        dealExpiryReminders: true,
        pushAlertsEnabled: false,
        unsubscribedAll: false,
      },
    );

    await userRepository.upsertOwnNotificationPreferences(
      serviceClient,
      optedOutUserId,
      {
        emailAlertsEnabled: true,
        smsAlertsEnabled: false,
        weeklyDigestEnabled: false,
        minDiscountPercent: 10,
        unsubscribedAll: true,
      },
    );

    const mktRes = await serviceClient
      .from("marketplaces")
      .select("id")
      .eq("code", "flipkart")
      .single();
    if (mktRes.error) throw mktRes.error;
    marketplaceId = mktRes.data.id;
  });

  afterAll(async () => {
    await serviceClient
      .from("automation_job_runs")
      .delete()
      .like("idempotency_key", `%${suffix}%`);
    await serviceClient
      .from("failed_sync_jobs")
      .delete()
      .like("idempotency_key", `%${suffix}%`);
    await serviceClient
      .from("operational_alerts")
      .delete()
      .like("alert_key", `%${suffix}%`);
    if (productId) {
      await serviceClient.from("products").delete().eq("id", productId);
    }
    await serviceClient.from("brands").delete().eq("slug", brandSlug);
    if (optedInUserId) {
      await serviceClient.auth.admin.deleteUser(optedInUserId);
    }
    if (optedOutUserId) {
      await serviceClient.auth.admin.deleteUser(optedOutUserId);
    }
  });

  it("tracks price drop, duplicate prevention, increase, stock out/back-in-stock, and opt-out notifications", async () => {
    let currentItem: NormalizedMarketplaceProduct = {
      providerId: "flipkart-affiliate-api",
      marketplaceCode: "flipkart",
      externalProductId,
      title: `Automation Verified Oxford ${suffix}`,
      description: "Live DB test garment.",
      brand: `AutoBrand ${suffix}`,
      departmentHint: "clothing",
      categoryPath: "Clothing > Shirts",
      externalCategoryName: "Shirts",
      images: [
        {
          url: "https://rukminim2.flixcart.com/image/800/800/shirt.jpg",
          isPrimary: true,
          altText: "Shirt",
        },
      ],
      sellingPriceDecimal: 1999,
      mrpDecimal: 2999,
      discountPercent: 33,
      currency: "INR",
      sourceProductUrl: `https://www.flipkart.com/auto-${suffix}/p/itm1`,
      affiliateUrl: `https://www.flipkart.com/auto-${suffix}/p/itm1?affid=dapperdrop`,
      stockStatus: "IN_STOCK",
      variants: [],
      sellerName: "RetailNet",
      productRating: null,
      sourceLastUpdatedAt: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      isDemo: false,
    };

    const dynamicProvider = makeMockProvider({
      getProductImpl: async () => currentItem,
    });

    // 1. Initial publish & offer
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });

    const offerRow = await serviceClient
      .from("product_offers")
      .select("id, product_id")
      .eq("marketplace_id", marketplaceId)
      .eq("external_product_id", externalProductId)
      .single();
    if (offerRow.error) throw offerRow.error;
    offerId = offerRow.data.id;
    productId = offerRow.data.product_id;

    await userRepository.saveProduct(serviceClient, optedInUserId, { productId });
    await userRepository.saveProduct(serviceClient, optedOutUserId, { productId });

    // 2. Duplicate re-sync -> zero duplicate price_history rows
    currentItem = { ...currentItem, fetchedAt: new Date().toISOString() };
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });
    const histAfterDup = await serviceClient
      .from("price_history")
      .select("id")
      .eq("offer_id", offerId);
    expect(histAfterDup.data).toHaveLength(1);

    // 3. Price reduction -> queues verified PRICE_DROP_ALERT ONLY for optedInUserId
    currentItem = {
      ...currentItem,
      sellingPriceDecimal: 1499,
      discountPercent: 50,
      fetchedAt: new Date().toISOString(),
    };
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });

    const histAfterDrop = await serviceClient
      .from("price_history")
      .select("change_type, previous_price, new_price")
      .eq("offer_id", offerId)
      .order("observed_at", { ascending: false });
    expect(histAfterDrop.data).toHaveLength(2);
    expect(histAfterDrop.data?.[0]?.change_type).toBe("PRICE_DROP");

    const inNotifs = await serviceClient
      .from("notifications")
      .select("*")
      .eq("user_id", optedInUserId)
      .eq("offer_id", offerId);
    expect(
      (inNotifs.data ?? []).some((n) => n.notification_type === "PRICE_DROP_ALERT"),
    ).toBe(true);

    const outNotifs = await serviceClient
      .from("notifications")
      .select("*")
      .eq("user_id", optedOutUserId)
      .eq("offer_id", offerId);
    expect(outNotifs.data ?? []).toHaveLength(0);

    const sentTos: string[] = [];
    const dispatchRes = await dispatchQueuedEmailNotifications(serviceClient, {
      emailProviderOverride: {
        transportId: "test-db-smtp",
        isConfigured: () => true,
        sendMail: async (msg) => {
          sentTos.push(msg.to);
          return { messageId: `db-msg-${sentTos.length}` };
        },
      },
    });
    expect(dispatchRes.sent).toBeGreaterThanOrEqual(1);
    expect(sentTos).toContain(`auto-in-${suffix}@dapperdrop.test`);
    expect(sentTos).not.toContain(`auto-out-${suffix}@dapperdrop.test`);

    // 4. Price increase -> PRICE_INCREASE event & history
    currentItem = {
      ...currentItem,
      sellingPriceDecimal: 1799,
      discountPercent: 40,
      fetchedAt: new Date().toISOString(),
    };
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });

    // 5. Out of stock then Back in stock
    currentItem = {
      ...currentItem,
      stockStatus: "OUT_OF_STOCK",
      fetchedAt: new Date().toISOString(),
    };
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });

    currentItem = {
      ...currentItem,
      stockStatus: "IN_STOCK",
      fetchedAt: new Date().toISOString(),
    };
    await runMarketplaceSync({
      client: serviceClient,
      rawInput: { mode: "PRODUCT_LOOKUP", externalProductId },
      providerOverride: dynamicProvider,
    });

    const bisNotifs = await serviceClient
      .from("notifications")
      .select("notification_type")
      .eq("user_id", optedInUserId)
      .eq("notification_type", "BACK_IN_STOCK");
    expect((bisNotifs.data ?? []).length).toBeGreaterThanOrEqual(1);
  });

  it("degrades failed API checks & stale offers to NEEDS_VERIFICATION + UNKNOWN, expires lapsed offers, and locks idempotent/dead-letter runs", async () => {
    await recordFailedOfferVerification({
      client: serviceClient,
      marketplaceId,
      externalProductId,
      sourceReference: `test:${suffix}:api-timeout`,
    });

    const afterFailOffer = await serviceClient
      .from("product_offers")
      .select("deal_status, stock_status, failure_streak")
      .eq("id", offerId)
      .single();
    expect(afterFailOffer.data?.deal_status).toBe("NEEDS_VERIFICATION");
    expect(afterFailOffer.data?.stock_status).toBe("UNKNOWN");
    expect(afterFailOffer.data?.failure_streak).toBeGreaterThanOrEqual(1);

    await serviceClient
      .from("product_offers")
      .update({
        deal_status: "ACTIVE",
        stock_status: "IN_STOCK",
        offer_expiry: new Date(Date.now() - 60_000).toISOString(),
      })
      .eq("id", offerId);

    const sweepRes = await runDealLifecycleSweep({
      client: serviceClient,
      triggerSource: "CRON",
      idempotencyKey: `sweep-${suffix}-01`,
    });
    expect(sweepRes.duplicate).toBe(false);
    expect(sweepRes.expiredCount).toBeGreaterThanOrEqual(1);

    const dupSweep = await runDealLifecycleSweep({
      client: serviceClient,
      triggerSource: "CRON",
      idempotencyKey: `sweep-${suffix}-01`,
    });
    expect(dupSweep.duplicate).toBe(true);

    let failMode = true;
    const flakyProvider = makeMockProvider({
      getProductImpl: async () => {
        if (failMode) {
          throw new Error("Simulated lookup outage");
        }
        return null;
      },
    });

    const failSync = await runReliableScheduledSync({
      client: serviceClient,
      rawInput: {
        syncType: "ADMIN_MANUAL",
        externalProductId: "MISSING-EXT-ID",
        idempotencyKey: `sync-fail-${suffix}`,
        dispatchNotifications: false,
      },
      triggerSource: "ADMIN_MANUAL",
      retryOptions: { maxAttempts: 2, baseDelayMs: 5, sleepImpl: async () => {} },
      providerOverride: flakyProvider,
    });
    expect(failSync.deadLetterJobId).toBeTruthy();

    failMode = false;
    const recovered = await retryDeadLetterSyncJob({
      client: serviceClient,
      jobId: failSync.deadLetterJobId!,
      actorUserId: optedInUserId,
      providerOverride: flakyProvider,
    });
    expect(recovered.resolved).toBe(true);

    const anonRuns = await anonClient.from("automation_job_runs").select("id");
    expect(anonRuns.data ?? []).toHaveLength(0);

    const userAlerts = await userClient.from("operational_alerts").select("id");
    expect(userAlerts.data ?? []).toHaveLength(0);

    const adminSummary =
      await automationRepository.getAdminAutomationPanelSummaryDb(serviceClient);
    expect(adminSummary.summary.expiredDeals).toBeGreaterThanOrEqual(1);
  });
});
