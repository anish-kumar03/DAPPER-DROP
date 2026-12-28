import "server-only";

import { maskEmail, maskPhoneE164 } from "@/features/auth/utils/phone";
import {
  adminProductCmsSchema,
  adminProductQuickActionSchema,
  adminUserModerationSchema,
  type AdminProductCmsInput,
} from "@/features/admin/schemas";
import {
  DEFAULT_STALE_AFTER_HOURS,
  evaluateDealPriceTransition,
} from "@/features/deals/utils/deal-lifecycle";
import type { DatabaseAppRole } from "@/lib/auth/roles";
import { isSuperAdminRole } from "@/lib/auth/roles";
import {
  editorialLabelSchema,
  upsertBannerSchema,
  upsertBrandSchema,
  upsertCategorySchema,
  upsertHomepageSectionSchema,
  uuidSchema,
  type EditorialLabelInput,
  type UpsertBannerInput,
  type UpsertBrandInput,
  type UpsertCategoryInput,
  type UpsertHomepageSectionInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  adminRepository,
  brandRepository,
  categoryRepository,
  offerRepository,
  productRepository,
  roleRepository,
} from "@/repositories";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { NotFoundError, ValidationError } from "@/utils/errors";

export interface MaskedAdminUserRow {
  id: string;
  fullName: string | null;
  emailHint: string | null;
  phoneHint: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  status: string;
  deletionRequestedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string;
  roles: DatabaseAppRole[];
}

function sanitizeEditorialLabels(
  labels: readonly string[] | null | undefined,
): EditorialLabelInput[] {
  if (!labels) {
    return [];
  }
  const valid: EditorialLabelInput[] = [];
  for (const label of labels) {
    const parsed = editorialLabelSchema.safeParse(label);
    if (parsed.success && !valid.includes(parsed.data)) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

function summarizeProductForAudit(
  product: productRepository.AdminProductDetailed | null,
): Record<string, unknown> | null {
  if (!product) {
    return null;
  }
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    productType: product.product_type,
    publishingStatus: product.publishing_status,
    featuredStatus: product.featured_status,
    editorialLabels: product.editorial_labels,
    internalSku: product.internal_sku,
    offerCount: product.offers.length,
    variantCount: product.variants.length,
    imageCount: product.images.length,
  };
}

export async function saveAdminProductWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<productRepository.AdminProductDetailed> {
  const input: AdminProductCmsInput = parseWithSchema(
    adminProductCmsSchema,
    params.rawInput,
    "Invalid product CMS payload.",
  );

  const conflicts = await productRepository.findDuplicateProductConflicts(
    params.client,
    {
      slug: input.slug,
      internalSku: input.productType === "OWNED" ? (input.internalSku ?? null) : null,
      marketplaceId: input.offer?.marketplaceId ?? null,
      externalProductId: input.offer?.externalProductId ?? null,
      excludeProductId: input.id,
    },
  );

  if (conflicts.length > 0) {
    await adminRepository.recordAdminAuditLog(params.client, {
      actorUserId: params.actorUserId,
      action: input.id ? "PRODUCT_UPDATE" : "PRODUCT_CREATE",
      entityType: "products",
      entityId: input.id ?? null,
      status: "REJECTED",
      payload: {
        conflicts,
        slug: input.slug,
      },
    });
    throw new ValidationError("Duplicate product identifier detected.", conflicts);
  }

  const beforeProduct = input.id
    ? await productRepository.getAdminProductById(params.client, input.id)
    : null;

  const savedProduct = await productRepository.upsertProduct(params.client, {
    id: input.id,
    slug: input.slug,
    title: input.title,
    description: input.description ?? null,
    brandId: input.brandId,
    categoryId: input.categoryId,
    productType: input.productType,
    publishingStatus: input.publishingStatus,
    featuredStatus: input.featuredStatus,
    editorialLabels: input.editorialLabels,
    ownershipOwner: input.ownershipOwner ?? null,
    internalSku: input.internalSku ?? null,
    ownedInventoryQuantity: input.ownedInventoryQuantity ?? null,
  });

  await productRepository.replaceProductChildRecords(params.client, savedProduct.id, {
    categoryId: input.categoryId,
    tags: input.tags,
    variants: input.variants,
    images: input.images,
  });

  if (input.offer) {
    const previousOffer = beforeProduct?.offers.find(
      (o) =>
        o.marketplace_id === input.offer?.marketplaceId || o.id === input.offer?.id,
    );

    const checkedAtIso = input.offer.lastCheckedAt ?? new Date().toISOString();
    const checkedAtMs = Date.parse(checkedAtIso);
    const verifiedUntilIso = new Date(
      (Number.isFinite(checkedAtMs) ? checkedAtMs : Date.now()) +
        DEFAULT_STALE_AFTER_HOURS * 60 * 60 * 1000,
    ).toISOString();
    const expiryMs = input.offer.offerExpiry
      ? Date.parse(input.offer.offerExpiry)
      : Number.NaN;
    const isExpired = Number.isFinite(expiryMs) && expiryMs <= Date.now();

    const savedOffer = await offerRepository.upsertOffer(params.client, {
      id: input.offer.id ?? previousOffer?.id,
      productId: savedProduct.id,
      marketplaceId: input.offer.marketplaceId,
      externalProductId: input.offer.externalProductId,
      sourceProductUrl: input.offer.sourceProductUrl,
      affiliateUrl: input.offer.affiliateUrl,
      sellingPrice: input.offer.sellingPrice,
      mrp: input.offer.originalPrice ?? null,
      currency: input.offer.currency,
      stockStatus: input.offer.stockStatus,
      lastCheckedAt: checkedAtIso,
      verifiedUntil: verifiedUntilIso,
      staleAfterHours: DEFAULT_STALE_AFTER_HOURS,
      offerExpiry: input.offer.offerExpiry ?? null,
      dataSource: input.productType === "AFFILIATE" ? "API_FEED" : "ADMIN_MANUAL",
      syncStatus: "ACTIVE",
      dealStatus: isExpired ? "EXPIRED" : "ACTIVE",
      failureStreak: 0,
      isActive: true,
    });

    const priceTransition = evaluateDealPriceTransition({
      previousSellingDecimal: previousOffer?.selling_price ?? null,
      previousMrpDecimal: previousOffer?.mrp ?? null,
      nextSellingDecimal: savedOffer.selling_price,
      nextMrpDecimal: savedOffer.mrp ?? null,
    });

    if (priceTransition.shouldRecordHistory) {
      await offerRepository.recordPriceObservation(params.client, {
        offerId: savedOffer.id,
        productId: savedProduct.id,
        marketplaceId: savedOffer.marketplace_id,
        previousPrice: previousOffer?.selling_price ?? null,
        newPrice: savedOffer.selling_price,
        previousMrp: previousOffer?.mrp ?? null,
        newMrp: savedOffer.mrp ?? null,
        changeType:
          priceTransition.changeType === "NO_CHANGE"
            ? "MRP_CHANGE"
            : priceTransition.changeType,
        currency: input.offer.currency,
        sourceReference: `admin:${params.actorUserId.slice(0, 8)}`,
      });
    }

    if (!previousOffer || previousOffer.stock_status !== savedOffer.stock_status) {
      await offerRepository.recordStockObservation(params.client, {
        offerId: savedOffer.id,
        productId: savedProduct.id,
        marketplaceId: savedOffer.marketplace_id,
        previousStatus: previousOffer?.stock_status ?? null,
        newStatus: input.offer.stockStatus,
        sourceReference: `admin:${params.actorUserId.slice(0, 8)}`,
        apiCheckSucceeded: true,
      });
    }
  }

  const afterProduct = await productRepository.getAdminProductById(
    params.client,
    savedProduct.id,
  );
  if (!afterProduct) {
    throw new NotFoundError("Saved product could not be reloaded.");
  }

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: input.id ? "PRODUCT_UPDATED" : "PRODUCT_CREATED",
    entityType: "products",
    entityId: savedProduct.id,
    status: "SUCCEEDED",
    payload: {
      before: summarizeProductForAudit(beforeProduct),
      after: summarizeProductForAudit(afterProduct),
    },
  });

  return afterProduct;
}

export async function runProductQuickActionWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<productRepository.AdminProductDetailed> {
  const input = parseWithSchema(
    adminProductQuickActionSchema,
    params.rawInput,
    "Invalid product action payload.",
  );

  const existing = await productRepository.getAdminProductById(
    params.client,
    input.productId,
  );
  if (!existing) {
    throw new NotFoundError("Target product was not found.");
  }

  if (input.action === "DUPLICATE") {
    const suffix = Date.now().toString(36).slice(-5);
    const duplicateSlug = `${existing.slug}-copy-${suffix}`.slice(0, 120);
    const duplicated = await productRepository.upsertProduct(params.client, {
      slug: duplicateSlug,
      title: `${existing.title} (Copy)`.slice(0, 240),
      description: existing.description,
      brandId: existing.brand_id,
      categoryId: existing.category_id,
      productType: existing.product_type,
      publishingStatus: "DRAFT",
      featuredStatus: "NONE",
      editorialLabels: sanitizeEditorialLabels(existing.editorial_labels),
      ownershipOwner: existing.ownership_owner,
      internalSku: existing.internal_sku
        ? `${existing.internal_sku}-COPY-${suffix}`
        : null,
      ownedInventoryQuantity: existing.owned_inventory_quantity,
    });

    await productRepository.replaceProductChildRecords(params.client, duplicated.id, {
      categoryId: existing.category_id,
      tags: existing.tags.map((t) => t.tag),
      variants: existing.variants.map((v) => ({
        sku: `${v.sku}-${suffix}`.slice(0, 80),
        variantLabel: v.variant_label,
        sizeCode: v.size_code,
        colorName: v.color_name,
        colorHex: v.color_hex,
        inventoryQuantity: v.inventory_quantity,
      })),
      images: existing.images.map((img) => ({
        storageBucket:
          img.storage_bucket === "product-uploads" ||
          img.storage_bucket === "editorial-media"
            ? img.storage_bucket
            : null,
        storagePath: img.storage_path,
        externalUrl: img.external_url,
        altText: img.alt_text,
        sortOrder: img.sort_order,
        isPrimary: img.is_primary,
        imageSource:
          img.image_source === "ADMIN_UPLOAD" || img.image_source === "CAMPAIGN_ART"
            ? img.image_source
            : "PARTNER_FEED",
      })),
    });

    const reloaded = await productRepository.getAdminProductById(
      params.client,
      duplicated.id,
    );
    if (!reloaded) {
      throw new NotFoundError("Duplicated product could not be loaded.");
    }

    await adminRepository.recordAdminAuditLog(params.client, {
      actorUserId: params.actorUserId,
      action: "PRODUCT_DUPLICATED",
      entityType: "products",
      entityId: reloaded.id,
      status: "SUCCEEDED",
      payload: {
        sourceProductId: existing.id,
        after: summarizeProductForAudit(reloaded),
      },
    });

    return reloaded;
  }

  const nextStatus =
    input.action === "PUBLISH"
      ? "PUBLISHED"
      : input.action === "UNPUBLISH"
        ? "DRAFT"
        : "ARCHIVED";

  await productRepository.upsertProduct(params.client, {
    id: existing.id,
    slug: existing.slug,
    title: existing.title,
    description: existing.description,
    brandId: existing.brand_id,
    categoryId: existing.category_id,
    productType: existing.product_type,
    publishingStatus: nextStatus,
    featuredStatus: existing.featured_status,
    editorialLabels: sanitizeEditorialLabels(existing.editorial_labels),
    ownershipOwner: existing.ownership_owner,
    internalSku: existing.internal_sku,
    ownedInventoryQuantity: existing.owned_inventory_quantity,
  });

  const updated = await productRepository.getAdminProductById(
    params.client,
    existing.id,
  );
  if (!updated) {
    throw new NotFoundError("Updated product could not be loaded.");
  }

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: `PRODUCT_${input.action}`,
    entityType: "products",
    entityId: existing.id,
    status: "SUCCEEDED",
    payload: {
      before: { publishingStatus: existing.publishing_status },
      after: { publishingStatus: updated.publishing_status },
    },
  });

  return updated;
}

export async function deleteAdminProductWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  productId: string;
}): Promise<void> {
  const validId = parseWithSchema(uuidSchema, params.productId);
  const existing = await productRepository.getAdminProductById(params.client, validId);
  if (!existing) {
    throw new NotFoundError("Product was not found.");
  }

  await productRepository.deleteProduct(params.client, validId);

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "PRODUCT_DELETED",
    entityType: "products",
    entityId: validId,
    status: "SUCCEEDED",
    payload: {
      before: summarizeProductForAudit(existing),
      after: null,
    },
  });
}

export async function saveAdminCategoryWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<categoryRepository.CategoryRow> {
  const input: UpsertCategoryInput = parseWithSchema(
    upsertCategorySchema,
    params.rawInput,
    "Invalid category payload.",
  );

  if (input.id && input.parentId === input.id) {
    throw new ValidationError("A category cannot be assigned as its own parent.");
  }

  const before = input.id
    ? await categoryRepository.getCategoryById(params.client, input.id)
    : null;
  const saved = await categoryRepository.upsertCategory(params.client, input);

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: input.id ? "CATEGORY_UPDATED" : "CATEGORY_CREATED",
    entityType: "categories",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      before: before
        ? {
            slug: before.slug,
            isActive: before.is_active,
            sortOrder: before.sort_order,
          }
        : null,
      after: {
        slug: saved.slug,
        isActive: saved.is_active,
        sortOrder: saved.sort_order,
      },
    },
  });

  return saved;
}

export async function deleteAdminCategoryWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  categoryId: string;
}): Promise<void> {
  const validId = parseWithSchema(uuidSchema, params.categoryId);
  const existing = await categoryRepository.getCategoryById(params.client, validId);
  if (!existing) {
    throw new NotFoundError("Category was not found.");
  }

  await categoryRepository.deleteCategory(params.client, validId);

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "CATEGORY_DELETED",
    entityType: "categories",
    entityId: validId,
    status: "SUCCEEDED",
    payload: {
      before: { slug: existing.slug, name: existing.name },
      after: null,
    },
  });
}

export async function saveAdminBrandWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<brandRepository.BrandRow> {
  const input: UpsertBrandInput = parseWithSchema(
    upsertBrandSchema,
    params.rawInput,
    "Invalid brand payload.",
  );

  const before = input.id
    ? await brandRepository.getBrandById(params.client, input.id)
    : null;
  const saved = await brandRepository.upsertBrand(params.client, input);

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: input.id ? "BRAND_UPDATED" : "BRAND_CREATED",
    entityType: "brands",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      before: before
        ? {
            slug: before.slug,
            isFeatured: before.is_featured,
            isActive: before.is_active,
          }
        : null,
      after: {
        slug: saved.slug,
        isFeatured: saved.is_featured,
        isActive: saved.is_active,
      },
    },
  });

  return saved;
}

export async function saveAdminBannerWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<adminRepository.BannerRow> {
  const input: UpsertBannerInput = parseWithSchema(
    upsertBannerSchema,
    params.rawInput,
    "Invalid banner payload.",
  );

  const saved = await adminRepository.upsertBanner(
    params.client,
    input,
    params.actorUserId,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: input.id ? "BANNER_UPDATED" : "BANNER_CREATED",
    entityType: "banners",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      after: {
        slug: saved.slug,
        placement: saved.placement,
        publishingStatus: saved.publishing_status,
        sortOrder: saved.sort_order,
        startsAt: saved.starts_at,
        endsAt: saved.ends_at,
      },
    },
  });

  return saved;
}

export async function deleteAdminBannerWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  bannerId: string;
}): Promise<void> {
  const validId = parseWithSchema(uuidSchema, params.bannerId);
  await adminRepository.deleteBanner(params.client, validId);
  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "BANNER_DELETED",
    entityType: "banners",
    entityId: validId,
    status: "SUCCEEDED",
    payload: {},
  });
}

export async function saveAdminHomepageSectionWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}): Promise<adminRepository.HomepageSectionRow> {
  const input: UpsertHomepageSectionInput = parseWithSchema(
    upsertHomepageSectionSchema,
    params.rawInput,
    "Invalid homepage section payload.",
  );

  const saved = await adminRepository.upsertHomepageSection(
    params.client,
    input,
    params.actorUserId,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "HOMEPAGE_SECTION_UPDATED",
    entityType: "homepage_sections",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      after: {
        sectionKey: saved.section_key,
        displayOrder: saved.display_order,
        isEnabled: saved.is_enabled,
        startsAt: saved.starts_at,
        endsAt: saved.ends_at,
      },
    },
  });

  return saved;
}

export async function getMaskedAdminUsersDirectory(params: {
  client: AppSupabaseClient;
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: MaskedAdminUserRow[]; total: number }> {
  const raw = await roleRepository.listLimitedUsersAdmin(params.client, {
    q: params.q,
    page: params.page,
    limit: params.limit,
  });

  return {
    total: raw.total,
    items: raw.items.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      emailHint: u.email ? maskEmail(u.email) : null,
      phoneHint: u.phoneE164 ? maskPhoneE164(u.phoneE164) : null,
      emailVerified: u.emailVerified,
      phoneVerified: u.phoneVerified,
      status: u.status,
      deletionRequestedAt: u.deletionRequestedAt,
      lastSignInAt: u.lastSignInAt,
      createdAt: u.createdAt,
      roles: u.roles,
    })),
  };
}

export async function moderateAdminUserStatus(params: {
  actorUserId: string;
  actorRoles: readonly DatabaseAppRole[];
  rawInput: unknown;
}): Promise<{ id: string; status: string }> {
  const input = parseWithSchema(
    adminUserModerationSchema,
    params.rawInput,
    "Invalid user moderation payload.",
  );

  return roleRepository.moderateUserStatusByAdmin({
    actorUserId: params.actorUserId,
    actorIsSuperAdmin: isSuperAdminRole(params.actorRoles),
    targetUserId: input.targetUserId,
    status: input.status,
  });
}
