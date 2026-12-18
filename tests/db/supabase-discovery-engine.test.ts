import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";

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

describe("Live Supabase Phase 07 Search, Filtering, Rating Separation & Saved Sync", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let userClient: SupabaseClient<Database>;
  let userId = "";

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdProductIds: string[] = [];

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    const password = "DiscoveryTestPassword!234";
    const email = `discovery-user-${suffix}@dapperdrop.test`;
    const created = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error || !created.data.user) throw created.error;
    userId = created.data.user.id;

    userClient = createTypedClient(creds.API_URL, creds.ANON_KEY);
    await userClient.auth.signInWithPassword({ email, password });
  });

  afterAll(async () => {
    for (const id of createdProductIds) {
      await serviceClient.from("products").delete().eq("id", id);
    }
    if (userId) {
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });

  it("enforces published non-demo visibility, spec search, rating separation, and real popularity scores", async () => {
    const pubSlug = `selvedge-denim-${suffix}`;
    const draftSlug = `draft-selvedge-${suffix}`;

    const [pubRes, draftRes] = await Promise.all([
      serviceClient
        .from("products")
        .insert({
          slug: pubSlug,
          title: `Japanese Selvedge Chinos ${suffix}`,
          description: "Breathable shuttle-loom twill trousers.",
          brand_id: "20000000-0000-4000-8000-000000000001",
          category_id: "10000000-0000-4000-8000-000000000105",
          product_type: "AFFILIATE",
          publishing_status: "PUBLISHED",
          featured_status: "FEATURED",
          product_rating: 4.4,
          product_rating_count: 85,
          rating_source: "Partner Feed",
          specifications: [
            { key: "Weave", value: "Shuttle-Loom Herringbone", group: "Fabric" },
          ],
          is_demo: false,
        })
        .select("id")
        .single(),
      serviceClient
        .from("products")
        .insert({
          slug: draftSlug,
          title: `Hidden Draft Selvedge ${suffix}`,
          description: "Should never appear in public search.",
          brand_id: "20000000-0000-4000-8000-000000000001",
          category_id: "10000000-0000-4000-8000-000000000105",
          product_type: "MANUAL",
          publishing_status: "DRAFT",
          is_demo: false,
        })
        .select("id")
        .single(),
    ]);

    expect(pubRes.error).toBeNull();
    expect(draftRes.error).toBeNull();
    const pubId = pubRes.data!.id;
    createdProductIds.push(pubId, draftRes.data!.id);

    await serviceClient.from("product_offers").insert({
      product_id: pubId,
      marketplace_id: "30000000-0000-4000-8000-000000000001",
      external_product_id: `FK-CHINO-${suffix}`,
      source_product_url: `https://www.flipkart.com/p/${suffix}`,
      affiliate_url: `https://www.flipkart.com/p/${suffix}?affid=dapperdrop`,
      selling_price: 1899.0,
      mrp: 3199.0,
      stock_status: "IN_STOCK",
      seller_name: "Trusted Seller Hub",
      seller_rating: 4.9,
      seller_rating_count: 410,
      is_demo: false,
    });

    await serviceClient.from("product_variants").insert({
      product_id: pubId,
      sku: `SKU-${suffix}`,
      variant_label: "Navy / 32",
      size_code: "32",
      color_name: "Navy",
    });

    // Insert 1 real view event so popularity_score reflects real telemetry (not fabricated)
    await serviceClient.from("product_view_events").insert({
      product_id: pubId,
      user_id: userId,
      referrer_path: "/deals",
    });

    const rpcRes = await anonClient.rpc("search_discovery_products", {
      search_query: "Herringbone",
      min_price: 1500,
      max_price: 2500,
      size_filter: "32",
      color_filter: "Navy",
      availability_filter: "IN_STOCK",
      min_rating: 4.2,
      sort_by: "popular",
      result_limit: 10,
      result_offset: 0,
    });

    expect(rpcRes.error).toBeNull();
    const rows = rpcRes.data ?? [];
    expect(rows.some((r) => r.product_id === pubId)).toBe(true);
    expect(rows.some((r) => r.slug === draftSlug)).toBe(false);

    const matched = rows.find((r) => r.product_id === pubId)!;
    // Rating separation verified: product_rating (4.4) != primary_seller_rating (4.9)
    expect(matched.product_rating).toBe(4.4);
    expect(matched.primary_seller_rating).toBe(4.9);
    expect(matched.popularity_score).toBeGreaterThanOrEqual(1);

    // Community feedback RLS check
    const fbInsertAnon = await anonClient.from("dapper_drop_product_feedback").insert({
      product_id: pubId,
      user_id: userId,
      fit_feedback: "TRUE_TO_SIZE",
      comment: "Anon insert must fail",
    });
    expect(fbInsertAnon.error).not.toBeNull();

    const fbInsertUser = await userClient
      .from("dapper_drop_product_feedback")
      .insert({
        product_id: pubId,
        user_id: userId,
        fit_feedback: "TRUE_TO_SIZE",
        comment: "Clean tapered waist fit.",
      })
      .select("id")
      .single();
    expect(fbInsertUser.error).toBeNull();

    // Duplicate saved product prevention via upsert on user_id, product_id
    const save1 = await userClient
      .from("saved_products")
      .upsert(
        { user_id: userId, product_id: pubId },
        { onConflict: "user_id,product_id" },
      );
    const save2 = await userClient
      .from("saved_products")
      .upsert(
        { user_id: userId, product_id: pubId },
        { onConflict: "user_id,product_id" },
      );
    expect(save1.error).toBeNull();
    expect(save2.error).toBeNull();

    const savedRows = await userClient
      .from("saved_products")
      .select("id")
      .eq("user_id", userId)
      .eq("product_id", pubId);
    expect(savedRows.data).toHaveLength(1);
  });
});
