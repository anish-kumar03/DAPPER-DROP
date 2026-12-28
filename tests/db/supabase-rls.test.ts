import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import {
  adminRepository,
  offerRepository,
  productRepository,
  userRepository,
} from "@/repositories";
import { ForbiddenError, ValidationError } from "@/utils/errors";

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

describe("Live Supabase PostgreSQL schema, constraints & RLS policies", () => {
  let apiUrl = "";
  let anonKey = "";
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let aliceClient: SupabaseClient<Database>;
  let bobClient: SupabaseClient<Database>;
  let adminClient: SupabaseClient<Database>;

  let aliceId = "";
  let bobId = "";
  let adminId = "";

  const createdProductSlugs: string[] = [];

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    apiUrl = creds.API_URL;
    anonKey = creds.ANON_KEY;

    serviceClient = createTypedClient(apiUrl, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(apiUrl, anonKey);

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const password = "TestPassword!234";

    const aliceRes = await serviceClient.auth.admin.createUser({
      email: `alice-${suffix}@dapperdrop.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Alice Tester" },
    });
    if (aliceRes.error || !aliceRes.data.user) {
      throw aliceRes.error ?? new Error("Failed to create Alice user");
    }
    aliceId = aliceRes.data.user.id;

    const bobRes = await serviceClient.auth.admin.createUser({
      email: `bob-${suffix}@dapperdrop.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Bob Tester" },
    });
    if (bobRes.error || !bobRes.data.user) {
      throw bobRes.error ?? new Error("Failed to create Bob user");
    }
    bobId = bobRes.data.user.id;

    const adminRes = await serviceClient.auth.admin.createUser({
      email: `admin-${suffix}@dapperdrop.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Admin Tester" },
    });
    if (adminRes.error || !adminRes.data.user) {
      throw adminRes.error ?? new Error("Failed to create Admin user");
    }
    adminId = adminRes.data.user.id;

    // Grant ADMIN role strictly via privileged service_role
    const grantRes = await serviceClient
      .from("user_roles")
      .insert({ user_id: adminId, role: "ADMIN", granted_by: adminId });
    if (grantRes.error) {
      throw grantRes.error;
    }

    aliceClient = createTypedClient(apiUrl, anonKey);
    const aliceSignIn = await aliceClient.auth.signInWithPassword({
      email: `alice-${suffix}@dapperdrop.test`,
      password,
    });
    if (aliceSignIn.error) throw aliceSignIn.error;

    bobClient = createTypedClient(apiUrl, anonKey);
    const bobSignIn = await bobClient.auth.signInWithPassword({
      email: `bob-${suffix}@dapperdrop.test`,
      password,
    });
    if (bobSignIn.error) throw bobSignIn.error;

    adminClient = createTypedClient(apiUrl, anonKey);
    const adminSignIn = await adminClient.auth.signInWithPassword({
      email: `admin-${suffix}@dapperdrop.test`,
      password,
    });
    if (adminSignIn.error) throw adminSignIn.error;
  });

  afterAll(async () => {
    if (createdProductSlugs.length > 0) {
      await serviceClient.from("products").delete().in("slug", createdProductSlugs);
    }

    for (const userId of [aliceId, bobId, adminId]) {
      if (userId) {
        await serviceClient.auth.admin.deleteUser(userId);
      }
    }
  });

  it("allows anonymous public read of published catalog and hides DRAFT rows & internal logs", async () => {
    const published = await productRepository.listPublishedProducts(anonClient);
    expect(published.length).toBeGreaterThanOrEqual(3);
    expect(published.some((p) => p.slug === "unpublished-draft-blazer-preview")).toBe(
      false,
    );

    const draftDirect = await productRepository.getProductBySlug(
      anonClient,
      "unpublished-draft-blazer-preview",
    );
    expect(draftDirect).toBeNull();

    const ftsResults = await productRepository.searchPublishedProducts(anonClient, {
      queryText: "Oxford",
    });
    expect(
      ftsResults.some((r) => r.slug === "brushed-oxford-button-down-sky-blue"),
    ).toBe(true);
    expect(ftsResults.some((r) => r.slug === "unpublished-draft-blazer-preview")).toBe(
      false,
    );

    const syncLogs = await anonClient.from("sync_logs").select("*");
    expect(syncLogs.data).toEqual([]);
  });

  it("blocks anonymous and non-admin writes to catalog, offers, and homepage config", async () => {
    await expect(
      productRepository.upsertProduct(anonClient, {
        slug: "unauth-anon-product",
        title: "Unauthorized Product",
        brandId: "20000000-0000-4000-8000-000000000001",
        categoryId: "10000000-0000-4000-8000-000000000101",
        productType: "MANUAL",
        publishingStatus: "PUBLISHED",
        featuredStatus: "NONE",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      productRepository.upsertProduct(aliceClient, {
        slug: "unauth-user-product",
        title: "Unauthorized User Product",
        brandId: "20000000-0000-4000-8000-000000000001",
        categoryId: "10000000-0000-4000-8000-000000000101",
        productType: "MANUAL",
        publishingStatus: "PUBLISHED",
        featuredStatus: "NONE",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      adminRepository.upsertHomepageSection(aliceClient, {
        sectionKey: "hero",
        displayOrder: 1,
        isEnabled: false,
        title: "Hijacked Hero",
        maxItems: 4,
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("enforces user ownership across profiles and saved_products and blocks role self-escalation", async () => {
    // Onboarding trigger populated Alice's profile
    const aliceProfile = await userRepository.getOwnProfile(aliceClient, aliceId);
    expect(aliceProfile).not.toBeNull();
    expect(aliceProfile?.full_name).toBe("Alice Tester");

    // Alice can update her own profile name
    const updatedAlice = await userRepository.updateOwnProfile(aliceClient, aliceId, {
      fullName: "Alice Dapper",
    });
    expect(updatedAlice.full_name).toBe("Alice Dapper");

    // Alice CANNOT escalate her own role to ADMIN
    const escalateInsert = await aliceClient
      .from("user_roles")
      .insert({ user_id: aliceId, role: "ADMIN" });
    expect(escalateInsert.error).not.toBeNull();
    expect(escalateInsert.error?.code).toBe("42501");

    // Alice CANNOT tamper with her own profile status
    const statusTamper = await aliceClient
      .from("profiles")
      .update({ status: "SUSPENDED" })
      .eq("id", aliceId);
    expect(statusTamper.error).not.toBeNull();

    // Alice saves a product; Bob cannot view or delete Alice's saved products
    const saved = await userRepository.saveProduct(aliceClient, aliceId, {
      productId: "40000000-0000-4000-8000-000000000001",
      targetPrice: 1499.0,
    });
    expect(saved.user_id).toBe(aliceId);

    const bobViewingAlice = await bobClient
      .from("saved_products")
      .select("*")
      .eq("user_id", aliceId);
    expect(bobViewingAlice.data).toEqual([]);

    const bobSavedList = await userRepository.listSavedProducts(bobClient, bobId);
    expect(bobSavedList).toEqual([]);
  });

  it("grants ADMIN users read/write access to catalog, draft rows, and audit logs", async () => {
    const draftAsAdmin = await productRepository.getProductBySlug(
      adminClient,
      "unpublished-draft-blazer-preview",
    );
    expect(draftAsAdmin).not.toBeNull();
    expect(draftAsAdmin?.publishing_status).toBe("DRAFT");

    const slug = `admin-created-shirt-${Date.now()}`;
    createdProductSlugs.push(slug);

    const created = await productRepository.upsertProduct(adminClient, {
      slug,
      title: "Admin Verified Poplin Shirt",
      brandId: "20000000-0000-4000-8000-000000000001",
      categoryId: "10000000-0000-4000-8000-000000000101",
      productType: "MANUAL",
      publishingStatus: "PUBLISHED",
      featuredStatus: "FEATURED",
    });
    expect(created.slug).toBe(slug);

    const audit = await adminRepository.recordAdminAuditLog(adminClient, {
      actorUserId: adminId,
      action: "PRODUCT_UPSERT",
      entityType: "products",
      entityId: created.id,
      payload: { slug },
    });
    expect(audit.action).toBe("PRODUCT_UPSERT");
  });

  it("enforces product uniqueness, numeric price constraints, and append-only ledgers", async () => {
    // Duplicate slug constraint
    const dupSlugRes = await serviceClient.from("products").insert({
      slug: "brushed-oxford-button-down-sky-blue",
      title: "Duplicate Slug Test",
      brand_id: "20000000-0000-4000-8000-000000000001",
      category_id: "10000000-0000-4000-8000-000000000101",
      product_type: "MANUAL",
      publishing_status: "DRAFT",
      featured_status: "NONE",
    });
    expect(dupSlugRes.error).not.toBeNull();
    expect(dupSlugRes.error?.code).toBe("23505");

    // Price integrity constraint (mrp < selling_price rejected at DB level)
    const badPriceRes = await serviceClient.from("product_offers").insert({
      product_id: "40000000-0000-4000-8000-000000000001",
      marketplace_id: "30000000-0000-4000-8000-000000000001",
      external_product_id: `FK-BAD-PRICE-${Date.now()}`,
      source_product_url: "https://www.flipkart.com/bad-price",
      affiliate_url: "https://dapperdrop.online/go/bad-price",
      selling_price: 2500.0,
      mrp: 1999.0,
      currency: "INR",
      stock_status: "IN_STOCK",
    });
    expect(badPriceRes.error).not.toBeNull();
    expect(badPriceRes.error?.code).toBe("23514");

    // Generated exact discount_percent on seeded offer (2999 -> 1649 = 45%)
    const offers = await offerRepository.listActiveOffersForProduct(
      anonClient,
      "40000000-0000-4000-8000-000000000001",
    );
    expect(offers.length).toBe(2);
    expect(offers[0]?.discount_percent).toBe(45);

    // Failed API stock check constraint at DB level
    const badStockRes = await serviceClient.from("stock_history").insert({
      offer_id: "50000000-0000-4000-8000-000000000001",
      product_id: "40000000-0000-4000-8000-000000000001",
      marketplace_id: "30000000-0000-4000-8000-000000000001",
      previous_status: "IN_STOCK",
      new_status: "OUT_OF_STOCK",
      source_reference: "test:api-failure",
      api_check_succeeded: false,
    });
    expect(badStockRes.error).not.toBeNull();
    expect(badStockRes.error?.code).toBe("23514");

    // Append-only trigger blocks UPDATE and DELETE on price_history
    const mutateHistory = await serviceClient
      .from("price_history")
      .update({ new_price: 100.0 })
      .eq("id", "60000000-0000-4000-8000-000000000001");
    expect(mutateHistory.error).not.toBeNull();

    const deleteHistory = await serviceClient
      .from("price_history")
      .delete()
      .eq("id", "60000000-0000-4000-8000-000000000001");
    expect(deleteHistory.error).not.toBeNull();

    // Repository rejects invalid writes with ValidationError
    await expect(
      offerRepository.upsertOffer(adminClient, {
        productId: "40000000-0000-4000-8000-000000000001",
        marketplaceId: "30000000-0000-4000-8000-000000000001",
        externalProductId: "FK-BAD-ZOD",
        sourceProductUrl: "javascript:alert(1)",
        affiliateUrl: "https://dapperdrop.online/go",
        sellingPrice: 1000,
        mrp: 1500,
        currency: "INR",
        stockStatus: "IN_STOCK",
        dataSource: "API_FEED",
        syncStatus: "ACTIVE",
        isActive: true,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it("enforces admin-only uploads and allowed MIME limits across Storage buckets", async () => {
    const bucketsRes = await serviceClient.storage.listBuckets();
    expect(bucketsRes.error).toBeNull();
    const bucketNames = (bucketsRes.data ?? []).map((b) => b.id);
    expect(bucketNames).toEqual(
      expect.arrayContaining([
        "product-uploads",
        "brand-assets",
        "promotional-banners",
        "editorial-media",
      ]),
    );

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const filePath = `test-${Date.now()}.png`;

    // Regular authenticated user CANNOT upload into product-uploads
    const userUpload = await aliceClient.storage
      .from("product-uploads")
      .upload(filePath, pngBytes, { contentType: "image/png" });
    expect(userUpload.error).not.toBeNull();

    // Admin user CAN upload and clean up valid PNG image
    const adminUpload = await adminClient.storage
      .from("product-uploads")
      .upload(filePath, pngBytes, { contentType: "image/png" });
    expect(adminUpload.error).toBeNull();

    // Disallowed MIME type (e.g. text/html) rejected by bucket policy
    const badMimeUpload = await adminClient.storage
      .from("product-uploads")
      .upload(`bad-${Date.now()}.html`, new Uint8Array([60, 104, 62]), {
        contentType: "text/html",
      });
    expect(badMimeUpload.error).not.toBeNull();

    const cleanup = await adminClient.storage
      .from("product-uploads")
      .remove([filePath]);
    expect(cleanup.error).toBeNull();
  });
});
