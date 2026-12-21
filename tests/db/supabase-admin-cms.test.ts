import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { adminRepository, productRepository } from "@/repositories";
import {
  deleteAdminBannerWithAudit,
  deleteAdminCategoryWithAudit,
  deleteAdminProductWithAudit,
  moderateAdminUserStatus,
  runProductQuickActionWithAudit,
  saveAdminBannerWithAudit,
  saveAdminBrandWithAudit,
  saveAdminCategoryWithAudit,
  saveAdminHomepageSectionWithAudit,
  saveAdminProductWithAudit,
} from "@/services/admin-cms.service";
import { uploadValidatedAdminImage } from "@/services/media-upload.service";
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

describe("Live Supabase Phase 05 Admin CMS Integration & RLS Enforcement", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let userClient: SupabaseClient<Database>;
  let adminClient: SupabaseClient<Database>;

  let regularUserId = "";
  let adminUserId = "";
  let superAdminUserId = "";

  const createdProductIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdBrandIds: string[] = [];
  const createdBannerIds: string[] = [];
  const createdStorageObjects: Array<{ bucket: string; path: string }> = [];

  const testSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials();
    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY);
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY);

    // Ensure moderation server helper resolves service client against local test instance
    process.env.NEXT_PUBLIC_SUPABASE_URL = creds.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = creds.ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = creds.SERVICE_ROLE_KEY;

    const password = "AdminCmsPassword!234";

    const uRes = await serviceClient.auth.admin.createUser({
      email: `cms-user-${testSuffix}@dapperdrop.test`,
      password,
      email_confirm: true,
    });
    if (uRes.error || !uRes.data.user) throw uRes.error;
    regularUserId = uRes.data.user.id;

    const aRes = await serviceClient.auth.admin.createUser({
      email: `cms-admin-${testSuffix}@dapperdrop.test`,
      password,
      email_confirm: true,
    });
    if (aRes.error || !aRes.data.user) throw aRes.error;
    adminUserId = aRes.data.user.id;

    const sRes = await serviceClient.auth.admin.createUser({
      email: `cms-super-${testSuffix}@dapperdrop.test`,
      password,
      email_confirm: true,
    });
    if (sRes.error || !sRes.data.user) throw sRes.error;
    superAdminUserId = sRes.data.user.id;

    await serviceClient.from("user_roles").insert([
      { user_id: adminUserId, role: "ADMIN", granted_by: adminUserId },
      { user_id: superAdminUserId, role: "SUPER_ADMIN", granted_by: superAdminUserId },
    ]);

    userClient = createTypedClient(creds.API_URL, creds.ANON_KEY);
    await userClient.auth.signInWithPassword({
      email: `cms-user-${testSuffix}@dapperdrop.test`,
      password,
    });

    adminClient = createTypedClient(creds.API_URL, creds.ANON_KEY);
    await adminClient.auth.signInWithPassword({
      email: `cms-admin-${testSuffix}@dapperdrop.test`,
      password,
    });
  });

  afterAll(async () => {
    for (const obj of createdStorageObjects) {
      await serviceClient.storage.from(obj.bucket).remove([obj.path]);
    }
    if (createdBannerIds.length > 0) {
      await serviceClient.from("banners").delete().in("id", createdBannerIds);
    }
    if (createdProductIds.length > 0) {
      await serviceClient.from("products").delete().in("id", createdProductIds);
    }
    if (createdCategoryIds.length > 0) {
      await serviceClient.from("categories").delete().in("id", createdCategoryIds);
    }
    if (createdBrandIds.length > 0) {
      await serviceClient.from("brands").delete().in("id", createdBrandIds);
    }

    await serviceClient.auth.admin.deleteUser(regularUserId);
    await serviceClient.auth.admin.deleteUser(adminUserId);
    await serviceClient.auth.admin.deleteUser(superAdminUserId);
  });

  it("supports full ADMIN CRUD lifecycle for MANUAL & OWNED products with duplicate detection and audit trail", async () => {
    const ownedSlug = `studio-jacket-${testSuffix}`;
    const ownedSku = `DD-OWN-${testSuffix}`.slice(0, 40);

    const created = await saveAdminProductWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: {
        title: "Studio Wool Overshirt",
        slug: ownedSlug,
        brandId: "20000000-0000-4000-8000-000000000001",
        categoryId: "10000000-0000-4000-8000-000000000101",
        description: "First-party editorial overshirt.",
        productType: "OWNED",
        publishingStatus: "DRAFT",
        featuredStatus: "FEATURED",
        ownershipOwner: "Dapper Drop Studio",
        internalSku: ownedSku,
        ownedInventoryQuantity: 30,
        tags: ["overshirt", "winter-edit"],
        variants: [
          {
            sku: `${ownedSku}-M`,
            variantLabel: "Charcoal / M",
            sizeCode: "M",
            colorName: "Charcoal",
            colorHex: "#36454F",
            inventoryQuantity: 15,
          },
        ],
        images: [
          {
            externalUrl: "https://example.com/images/overshirt.jpg",
            altText: "Studio Wool Overshirt",
            sortOrder: 0,
            isPrimary: true,
            imageSource: "ADMIN_UPLOAD",
          },
        ],
        offer: {
          marketplaceId: "30000000-0000-4000-8000-000000000002",
          externalProductId: ownedSku,
          sourceProductUrl: `https://dapperdrop.online/product/${ownedSlug}`,
          affiliateUrl: `https://dapperdrop.online/product/${ownedSlug}`,
          originalPrice: 4999,
          sellingPrice: 3499,
          stockStatus: "IN_STOCK",
        },
      },
    });
    createdProductIds.push(created.id);
    expect(created.publishing_status).toBe("DRAFT");
    expect(created.internal_sku).toBe(ownedSku);

    // Draft is hidden from anonymous users
    const anonDraftRead = await anonClient
      .from("products")
      .select("id")
      .eq("id", created.id)
      .maybeSingle();
    expect(anonDraftRead.data).toBeNull();

    // Duplicate slug/SKU must reject & audit
    await expect(
      saveAdminProductWithAudit({
        client: adminClient,
        actorUserId: adminUserId,
        rawInput: {
          title: "Duplicate Attempt",
          slug: ownedSlug,
          brandId: "20000000-0000-4000-8000-000000000001",
          categoryId: "10000000-0000-4000-8000-000000000101",
          productType: "OWNED",
          ownershipOwner: "Dapper Drop Studio",
          internalSku: ownedSku,
        },
      }),
    ).rejects.toThrow(ValidationError);

    // Publish -> visible publicly; Duplicate -> DRAFT copy; Delete -> removed cleanly
    const published = await runProductQuickActionWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: { productId: created.id, action: "PUBLISH" },
    });
    expect(published.publishing_status).toBe("PUBLISHED");

    const anonPubRead = await anonClient
      .from("products")
      .select("id, publishing_status")
      .eq("id", created.id)
      .maybeSingle();
    expect(anonPubRead.data?.publishing_status).toBe("PUBLISHED");

    const duplicate = await runProductQuickActionWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: { productId: created.id, action: "DUPLICATE" },
    });
    createdProductIds.push(duplicate.id);
    expect(duplicate.publishing_status).toBe("DRAFT");
    expect(duplicate.slug).toContain("-copy-");

    await deleteAdminProductWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      productId: duplicate.id,
    });
    const afterDelete = await productRepository.getAdminProductById(
      adminClient,
      duplicate.id,
    );
    expect(afterDelete).toBeNull();
  });

  it("enforces RLS on categories, brands, homepage banners/sections, and Storage buckets", async () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);

    // Standard USER cannot upload to category-artwork
    await expect(
      uploadValidatedAdminImage({
        client: userClient,
        bucket: "category-artwork",
        entitySlug: `user-blocked-${testSuffix}`,
        mimeType: "image/png",
        bytes: validPng,
      }),
    ).rejects.toThrow();

    // ADMIN succeeds uploading validated PNG & creating category/brand/banner
    const catArtwork = await uploadValidatedAdminImage({
      client: adminClient,
      bucket: "category-artwork",
      entitySlug: `cat-art-${testSuffix}`,
      mimeType: "image/png",
      bytes: validPng,
    });
    createdStorageObjects.push({ bucket: catArtwork.bucket, path: catArtwork.path });

    const cat = await saveAdminCategoryWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `overshirts-${testSuffix}`,
        name: "Utility Overshirts",
        department: "clothing",
        parentId: "10000000-0000-4000-8000-000000000101",
        artworkStorageBucket: catArtwork.bucket,
        artworkStoragePath: catArtwork.path,
        sortOrder: 99,
        isActive: true,
      },
    });
    createdCategoryIds.push(cat.id);

    const brand = await saveAdminBrandWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `atelier-${testSuffix}`,
        name: "Atelier Studio",
        isFeatured: true,
        isActive: true,
      },
    });
    createdBrandIds.push(brand.id);

    const banner = await saveAdminBannerWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: {
        slug: `promo-${testSuffix}`,
        title: "End of Season Campaign",
        placement: "HERO",
        publishingStatus: "PUBLISHED",
        sortOrder: 5,
        startsAt: "2026-12-01T00:00:00Z",
        endsAt: "2026-12-31T23:59:59Z",
      },
    });
    createdBannerIds.push(banner.id);

    const sec = await saveAdminHomepageSectionWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      rawInput: {
        sectionKey: "todays-best-deals",
        displayOrder: 3,
        isEnabled: true,
        title: "Today's Best Deals",
        maxItems: 6,
        config: {
          heroBannerSlug: banner.slug,
          spotlightBrandIds: [brand.id],
          pinnedProductIds: [],
          pinnedCollectionSlugs: ["winter-edit"],
        },
      },
    });
    expect(sec.max_items).toBe(6);

    await deleteAdminBannerWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      bannerId: banner.id,
    });
    await deleteAdminCategoryWithAudit({
      client: adminClient,
      actorUserId: adminUserId,
      categoryId: cat.id,
    });
  });

  it("gates get_admin_dashboard_metrics RPC and prevents ADMIN from suspending SUPER_ADMIN", async () => {
    await expect(adminRepository.getAdminDashboardMetrics(userClient)).rejects.toThrow(
      ForbiddenError,
    );

    const metrics = await adminRepository.getAdminDashboardMetrics(adminClient);
    expect(metrics.totalProducts).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(metrics.topCategories)).toBe(true);
    expect(Array.isArray(metrics.popularDeals)).toBe(true);

    // ADMIN can suspend/reactivate standard USER
    const suspended = await moderateAdminUserStatus({
      actorUserId: adminUserId,
      actorRoles: ["ADMIN"],
      rawInput: { targetUserId: regularUserId, status: "SUSPENDED" },
    });
    expect(suspended.status).toBe("SUSPENDED");

    const reactivated = await moderateAdminUserStatus({
      actorUserId: adminUserId,
      actorRoles: ["ADMIN"],
      rawInput: { targetUserId: regularUserId, status: "ACTIVE" },
    });
    expect(reactivated.status).toBe("ACTIVE");

    // ADMIN cannot moderate a SUPER_ADMIN account
    await expect(
      moderateAdminUserStatus({
        actorUserId: adminUserId,
        actorRoles: ["ADMIN"],
        rawInput: { targetUserId: superAdminUserId, status: "SUSPENDED" },
      }),
    ).rejects.toThrow(ForbiddenError);
  });
});
