import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/config/env.server";
import { slugifyValue } from "@/features/admin/utils/formatters";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { slugSchema } from "@/lib/validation/common.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import {
  MarketplaceProviderError,
  type MarketplaceCategoryFeed,
  type MarketplaceProductPage,
  type MarketplaceProvider,
  type NormalizedMarketplaceOfferCampaign,
  type NormalizedMarketplaceProduct,
} from "@/providers/marketplace/marketplace-provider";
import { MockDevMarketplaceProvider } from "@/providers/marketplace/mock-dev-marketplace.provider";
import {
  adminRepository,
  brandRepository,
  categoryRepository,
  marketplaceRepository,
  offerRepository,
  productRepository,
} from "@/repositories";
import type {
  MarketplaceCategoryRow,
  SyncJobType,
  SyncLogRow,
} from "@/repositories/marketplace.repository";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { evaluateDealPriceTransition } from "@/features/deals/utils/deal-lifecycle";
import { logger } from "@/services/logger.service";
import { queueVerifiedDealNotifications } from "@/services/notification-dispatch.service";
import { resolveNextStockTransition } from "@/services/offer-pricing.service";
import { ConfigurationError, NotFoundError, ValidationError } from "@/utils/errors";

export const marketplaceSyncInputSchema = z
  .object({
    mode: z.enum([
      "CATEGORY_FEED",
      "DELTA_FEED",
      "KEYWORD_SEARCH",
      "PRODUCT_LOOKUP",
      "OFFERS_FEED",
      "DOTD_FEED",
      "MOCK_DEMO",
    ]),
    externalCategoryId: z.string().trim().max(120).optional(),
    query: z.string().trim().max(120).optional(),
    externalProductId: z.string().trim().max(160).optional(),
    maxPages: z.coerce.number().int().min(1).max(10).default(2),
    limit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .superRefine((data, ctx) => {
    if (
      data.mode === "KEYWORD_SEARCH" &&
      (!data.query || data.query.trim().length < 2)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["query"],
        message: "Keyword search sync requires a query of at least 2 characters.",
      });
    }
    if (
      data.mode === "PRODUCT_LOOKUP" &&
      (!data.externalProductId || data.externalProductId.trim().length < 2)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["externalProductId"],
        message: "Product lookup requires a valid Flipkart externalProductId.",
      });
    }
  });

export type MarketplaceSyncInput = z.infer<typeof marketplaceSyncInputSchema>;

export interface AffiliateIntegrationStatus {
  providerId: string;
  displayName: string;
  connected: boolean;
  isMockAllowed: boolean;
  marketplaceId: string | null;
  lastSuccessfulSync: SyncLogRow | null;
  lastFailedSync: SyncLogRow | null;
  totals: {
    imported: number;
    updated: number;
    rejected: number;
  };
  latestSyncErrors: Array<{
    id: string;
    jobName: string;
    syncType: string;
    startedAt: string;
    errorSummary: string;
  }>;
  recentLogs: SyncLogRow[];
  mappedCategories: MarketplaceCategoryRow[];
}

export interface MarketplaceSyncResult {
  syncLog: SyncLogRow;
  status: "SUCCEEDED" | "PARTIAL" | "FAILED";
  processedCount: number;
  createdCount: number;
  updatedCount: number;
  rejectedCount: number;
  offersFetched: number;
  errors: string[];
}

export async function getAffiliateIntegrationStatus(
  client: AppSupabaseClient,
): Promise<AffiliateIntegrationStatus> {
  const provider = new FlipkartAffiliateProvider();
  const isMockAllowed = getServerEnv().NODE_ENV !== "production";

  const flipkartMarketplace = await marketplaceRepository.getMarketplaceByCode(
    client,
    "flipkart",
  );

  if (!flipkartMarketplace) {
    return {
      providerId: provider.providerId,
      displayName: provider.displayName,
      connected: provider.isConfigured(),
      isMockAllowed,
      marketplaceId: null,
      lastSuccessfulSync: null,
      lastFailedSync: null,
      totals: { imported: 0, updated: 0, rejected: 0 },
      latestSyncErrors: [],
      recentLogs: [],
      mappedCategories: [],
    };
  }

  const [logs, mappedCategories] = await Promise.all([
    marketplaceRepository.listSyncLogsForMarketplace(
      client,
      flipkartMarketplace.id,
      30,
    ),
    marketplaceRepository.listMarketplaceCategories(client, flipkartMarketplace.id),
  ]);

  const lastSuccessfulSync =
    logs.find((log) => log.status === "SUCCEEDED" || log.status === "PARTIAL") ?? null;
  const lastFailedSync = logs.find((log) => log.status === "FAILED") ?? null;

  let imported = 0;
  let updated = 0;
  let rejected = 0;
  for (const log of logs) {
    imported += log.records_created;
    updated += log.records_updated;
    rejected += log.records_rejected;
  }

  const latestSyncErrors = logs
    .filter((log) => Boolean(log.error_summary))
    .slice(0, 6)
    .map((log) => ({
      id: log.id,
      jobName: log.job_name,
      syncType: log.sync_type,
      startedAt: log.started_at,
      errorSummary: log.error_summary ?? "",
    }));

  return {
    providerId: provider.providerId,
    displayName: provider.displayName,
    connected: provider.isConfigured(),
    isMockAllowed,
    marketplaceId: flipkartMarketplace.id,
    lastSuccessfulSync,
    lastFailedSync,
    totals: {
      imported,
      updated,
      rejected,
    },
    latestSyncErrors,
    recentLogs: logs.slice(0, 12),
    mappedCategories,
  };
}

function buildValidSlug(raw: string, suffixSeed: string): string {
  const base = slugifyValue(raw) || "affiliate-item";
  const parsed = slugSchema.safeParse(base);
  if (parsed.success) {
    return parsed.data;
  }
  const cleanSuffix =
    slugifyValue(suffixSeed).slice(0, 18) || String(Math.floor(Math.random() * 10000));
  return `product-${cleanSuffix}`;
}

async function resolveOrCreateBrandId(
  client: AppSupabaseClient,
  brandName: string,
): Promise<string> {
  const slug = buildValidSlug(brandName, "brand");
  const existing = await brandRepository.getBrandBySlug(client, slug);
  if (existing) {
    return existing.id;
  }
  const created = await brandRepository.upsertBrand(client, {
    slug,
    name: brandName.trim().slice(0, 120) || "Marketplace Brand",
    isFeatured: false,
    isActive: true,
  });
  return created.id;
}

async function resolveCategoryIdForProduct(params: {
  client: AppSupabaseClient;
  item: NormalizedMarketplaceProduct;
  externalCategoryId?: string;
  mappedCategories: readonly MarketplaceCategoryRow[];
  fallbackCategoriesByDept: Map<string, string>;
}): Promise<string> {
  if (params.externalCategoryId) {
    const direct = params.mappedCategories.find(
      (c) => c.external_category_id === params.externalCategoryId && c.category_id,
    );
    if (direct?.category_id) {
      return direct.category_id;
    }
  }

  const byName = params.mappedCategories.find(
    (c) =>
      c.category_id &&
      params.item.externalCategoryName &&
      c.external_category_name.toLowerCase() ===
        params.item.externalCategoryName.toLowerCase(),
  );
  if (byName?.category_id) {
    return byName.category_id;
  }

  const deptId = params.fallbackCategoriesByDept.get(params.item.departmentHint);
  if (deptId) {
    return deptId;
  }

  const firstAny = params.fallbackCategoriesByDept.values().next().value;
  if (!firstAny) {
    throw new NotFoundError("No local categories exist to assign synced products.");
  }
  return firstAny;
}

async function persistNormalizedProduct(params: {
  client: AppSupabaseClient;
  marketplaceId: string;
  marketplaceName: string;
  item: NormalizedMarketplaceProduct;
  categoryId: string;
  sourceReference: string;
}): Promise<{ outcome: "created" | "updated" }> {
  const existingExt = await marketplaceRepository.resolveExternalIdentifier(
    params.client,
    params.marketplaceId,
    params.item.externalProductId,
  );
  const existingOffer = await offerRepository.getOfferByMarketplaceExternalId(
    params.client,
    params.marketplaceId,
    params.item.externalProductId,
  );

  const brandId = await resolveOrCreateBrandId(params.client, params.item.brand);

  let productId = existingExt?.product_id ?? existingOffer?.product_id ?? null;
  let productSlug = "";
  let productTitle = params.item.title.slice(0, 240);
  let publishingStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED" = params.item.isDemo
    ? "DRAFT"
    : "PUBLISHED";
  let outcome: "created" | "updated" = productId ? "updated" : "created";

  if (!productId) {
    let candidateSlug = buildValidSlug(
      params.item.title,
      params.item.externalProductId,
    );
    const conflictingSlug = await productRepository.getProductBySlug(
      params.client,
      candidateSlug,
    );
    if (conflictingSlug) {
      const extSuffix = slugifyValue(params.item.externalProductId).slice(-8) || "item";
      candidateSlug = buildValidSlug(`${candidateSlug}-${extSuffix}`, extSuffix);
    }

    const savedProduct = await productRepository.upsertProduct(params.client, {
      slug: candidateSlug,
      title: params.item.title.slice(0, 240),
      description: params.item.description?.slice(0, 4000) ?? null,
      brandId,
      categoryId: params.categoryId,
      productType: "AFFILIATE",
      // Strict safety gate: DEMO mock items remain DRAFT & is_demo=true so they never pose as live deals
      publishingStatus: params.item.isDemo ? "DRAFT" : "PUBLISHED",
      featuredStatus: "NONE",
      isDemo: params.item.isDemo,
    });
    productId = savedProduct.id;
    productSlug = savedProduct.slug;
    productTitle = savedProduct.title;
    publishingStatus = savedProduct.publishing_status;
    outcome = "created";

    await productRepository.replaceProductChildRecords(params.client, productId, {
      categoryId: params.categoryId,
      tags: params.item.isDemo ? ["demo-fixture"] : [],
      variants: params.item.variants.map((v) => ({
        sku: v.sku.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80) || "DEFAULT",
        variantLabel: v.variantLabel.slice(0, 120),
        sizeCode: v.sizeCode,
        colorName: v.colorName,
      })),
      images: params.item.images.map((img, idx) => ({
        externalUrl: img.url,
        altText: img.altText.slice(0, 240) || params.item.title,
        sortOrder: idx,
        isPrimary: img.isPrimary,
        imageSource: "PARTNER_FEED" as const,
      })),
    });
  } else {
    const existingProduct = await productRepository.getAdminProductById(
      params.client,
      productId,
    );
    if (existingProduct) {
      productSlug = existingProduct.slug;
      productTitle = existingProduct.title;
      publishingStatus = existingProduct.publishing_status;
    }
  }

  await marketplaceRepository.upsertExternalIdentifier(params.client, {
    productId,
    marketplaceId: params.marketplaceId,
    externalProductId: params.item.externalProductId,
    canonicalUrl: params.item.sourceProductUrl,
  });

  const priceTransition = evaluateDealPriceTransition({
    previousSellingDecimal: existingOffer ? existingOffer.selling_price : null,
    previousMrpDecimal: existingOffer ? existingOffer.mrp : null,
    nextSellingDecimal: params.item.sellingPriceDecimal,
    nextMrpDecimal: params.item.mrpDecimal,
  });

  const fetchedAtMs = Date.parse(params.item.fetchedAt);
  const safeFetchedMs = Number.isFinite(fetchedAtMs) ? fetchedAtMs : Date.now();
  const staleAfterHours = existingOffer?.stale_after_hours ?? 24;
  const verifiedUntilIso = new Date(
    safeFetchedMs + staleAfterHours * 3600 * 1000,
  ).toISOString();

  const savedOffer = await offerRepository.upsertOffer(params.client, {
    productId,
    marketplaceId: params.marketplaceId,
    externalProductId: params.item.externalProductId,
    sourceProductUrl: params.item.sourceProductUrl,
    affiliateUrl: params.item.affiliateUrl,
    sellingPrice: params.item.sellingPriceDecimal,
    mrp: params.item.mrpDecimal,
    currency: params.item.currency,
    stockStatus: params.item.stockStatus,
    sourceLastUpdatedAt: params.item.sourceLastUpdatedAt,
    lastCheckedAt: params.item.fetchedAt,
    verifiedUntil: verifiedUntilIso,
    staleAfterHours,
    failureStreak: 0,
    dataSource: params.item.isDemo ? "PARTNER_EXPORT" : "API_FEED",
    syncStatus: "ACTIVE",
    dealStatus: "ACTIVE",
    isActive: true,
    sellerName: params.item.sellerName,
    isDemo: params.item.isDemo,
  });

  if (
    priceTransition.shouldRecordHistory &&
    priceTransition.changeType !== "NO_CHANGE"
  ) {
    await offerRepository.recordPriceObservation(params.client, {
      offerId: savedOffer.id,
      productId,
      marketplaceId: params.marketplaceId,
      previousPrice: existingOffer ? existingOffer.selling_price : null,
      newPrice: savedOffer.selling_price,
      previousMrp: existingOffer ? existingOffer.mrp : null,
      newMrp: savedOffer.mrp,
      changeType: priceTransition.changeType,
      currency: savedOffer.currency === "USD" ? "USD" : "INR",
      observedAt: params.item.fetchedAt,
      sourceReference: params.sourceReference,
    });

    if (priceTransition.dealEventType === "PRICE_DROP") {
      await offerRepository.recordDealEvent(params.client, {
        offerId: savedOffer.id,
        productId,
        marketplaceId: params.marketplaceId,
        eventType: "PRICE_DROP",
        previousPrice: existingOffer ? existingOffer.selling_price : null,
        newPrice: savedOffer.selling_price,
        discountPercent: savedOffer.discount_percent ?? params.item.discountPercent,
      });
    } else if (priceTransition.dealEventType === "PRICE_INCREASE") {
      await offerRepository.recordDealEvent(params.client, {
        offerId: savedOffer.id,
        productId,
        marketplaceId: params.marketplaceId,
        eventType: "PRICE_INCREASE",
        previousPrice: existingOffer ? existingOffer.selling_price : null,
        newPrice: savedOffer.selling_price,
        discountPercent: savedOffer.discount_percent ?? params.item.discountPercent,
      });
    }
  }

  const stockTransition = resolveNextStockTransition({
    previousStatus: existingOffer ? existingOffer.stock_status : null,
    apiCheckSucceeded: true,
    reportedStatus: params.item.stockStatus,
  });

  const stockChanged =
    !existingOffer || existingOffer.stock_status !== stockTransition.newStatus;

  if (stockChanged) {
    await offerRepository.recordStockObservation(params.client, {
      offerId: savedOffer.id,
      productId,
      marketplaceId: params.marketplaceId,
      previousStatus: stockTransition.previousStatus,
      newStatus: stockTransition.newStatus,
      observedAt: params.item.fetchedAt,
      sourceReference: params.sourceReference,
      apiCheckSucceeded: true,
    });

    if (
      existingOffer?.stock_status === "OUT_OF_STOCK" &&
      stockTransition.newStatus === "IN_STOCK"
    ) {
      await offerRepository.recordDealEvent(params.client, {
        offerId: savedOffer.id,
        productId,
        marketplaceId: params.marketplaceId,
        eventType: "BACK_IN_STOCK",
        previousPrice: existingOffer ? existingOffer.selling_price : null,
        newPrice: savedOffer.selling_price,
        discountPercent: savedOffer.discount_percent ?? params.item.discountPercent,
      });
    } else if (
      existingOffer?.stock_status === "IN_STOCK" &&
      stockTransition.newStatus === "OUT_OF_STOCK"
    ) {
      await offerRepository.recordDealEvent(params.client, {
        offerId: savedOffer.id,
        productId,
        marketplaceId: params.marketplaceId,
        eventType: "OUT_OF_STOCK",
        previousPrice: existingOffer ? existingOffer.selling_price : null,
        newPrice: savedOffer.selling_price,
        discountPercent: savedOffer.discount_percent ?? params.item.discountPercent,
      });
    }
  }

  // Queue verified opt-in notifications safely (skip DEMO, DRAFT, or unverified items)
  if (!params.item.isDemo && publishingStatus === "PUBLISHED" && productSlug) {
    const sharedAlertPayload = {
      productId,
      productSlug,
      productTitle,
      brandName: params.item.brand,
      publishingStatus,
      isDemo: false,
      offerId: savedOffer.id,
      marketplaceName: params.marketplaceName,
      dealStatus: "ACTIVE" as const,
      isActiveOffer: true,
      stockStatus:
        savedOffer.stock_status === "IN_STOCK"
          ? ("in_stock" as const)
          : savedOffer.stock_status === "OUT_OF_STOCK"
            ? ("out_of_stock" as const)
            : ("unknown" as const),
      lastCheckedAt: savedOffer.last_checked_at,
      verifiedUntil: savedOffer.verified_until,
      offerExpiry: savedOffer.offer_expiry,
      staleAfterHours: savedOffer.stale_after_hours,
      previousPriceMinor: priceTransition.previousSellingMinor,
      currentPriceMinor: priceTransition.newSellingMinor,
      mrpMinor: priceTransition.newMrpMinor,
      discountPercent: savedOffer.discount_percent ?? params.item.discountPercent,
      currency: (savedOffer.currency === "USD" ? "USD" : "INR") as "USD" | "INR",
    };

    try {
      if (priceTransition.dealEventType === "PRICE_DROP") {
        await queueVerifiedDealNotifications(params.client, {
          ...sharedAlertPayload,
          type: "PRICE_DROP_ALERT",
        });
      } else if (
        existingOffer?.stock_status === "OUT_OF_STOCK" &&
        stockTransition.newStatus === "IN_STOCK"
      ) {
        await queueVerifiedDealNotifications(params.client, {
          ...sharedAlertPayload,
          type: "BACK_IN_STOCK",
        });
      } else if (outcome === "created") {
        await queueVerifiedDealNotifications(params.client, {
          ...sharedAlertPayload,
          type: "NEW_DEAL_ALERT",
        });
      } else if (priceTransition.shouldRecordHistory || stockChanged) {
        await queueVerifiedDealNotifications(params.client, {
          ...sharedAlertPayload,
          type: "SAVED_PRODUCT_UPDATE",
        });
      }
    } catch (alertErr) {
      logger.warn("Notification queueing skipped due to non-fatal error", {
        offerId: savedOffer.id,
        reason: alertErr instanceof Error ? alertErr.message : "unknown",
      });
    }
  }

  return { outcome };
}

/**
 * Records a safe UNKNOWN transition when a partner product lookup times out or fails,
 * enforcing the policy that API errors MUST NEVER mark inventory OUT_OF_STOCK.
 */
export async function recordFailedOfferVerification(params: {
  client: AppSupabaseClient;
  marketplaceId: string;
  externalProductId: string;
  sourceReference: string;
}): Promise<boolean> {
  const existing = await offerRepository.getOfferByMarketplaceExternalId(
    params.client,
    params.marketplaceId,
    params.externalProductId,
  );
  if (!existing) {
    return false;
  }

  const transition = resolveNextStockTransition({
    previousStatus: existing.stock_status,
    apiCheckSucceeded: false,
    reportedStatus: "UNKNOWN",
  });
  const nextStreak = existing.failure_streak + 1;

  await params.client
    .from("product_offers")
    .update({
      stock_status: transition.newStatus,
      failure_streak: nextStreak,
      deal_status:
        existing.deal_status === "ACTIVE" ? "NEEDS_VERIFICATION" : existing.deal_status,
    })
    .eq("id", existing.id);

  await offerRepository.recordStockObservation(params.client, {
    offerId: existing.id,
    productId: existing.product_id,
    marketplaceId: existing.marketplace_id,
    previousStatus: transition.previousStatus,
    newStatus: transition.newStatus,
    sourceReference: params.sourceReference,
    apiCheckSucceeded: false,
  });

  return true;
}

function selectTargetCategoryFeed(
  categories: readonly MarketplaceCategoryFeed[],
  mappedCategories: readonly MarketplaceCategoryRow[],
  requestedExternalCategoryId?: string,
): MarketplaceCategoryFeed | null {
  if (categories.length === 0) {
    return null;
  }
  if (requestedExternalCategoryId) {
    const exact = categories.find(
      (c) => c.externalCategoryId === requestedExternalCategoryId,
    );
    if (exact) {
      return exact;
    }
  }
  for (const mapped of mappedCategories) {
    const match = categories.find(
      (c) => c.externalCategoryId === mapped.external_category_id,
    );
    if (match) {
      return match;
    }
  }
  return (
    categories.find((c) => c.externalCategoryId.toLowerCase().includes("mens")) ??
    categories[0] ??
    null
  );
}

/**
 * Executes a validated marketplace sync workflow, tracking sync logs, deduplicating
 * external identifiers, preserving partial batches, and honoring DEMO separation.
 */
export async function runMarketplaceSync(params: {
  client?: AppSupabaseClient;
  actorUserId?: string | null;
  rawInput: unknown;
  providerOverride?: MarketplaceProvider;
}): Promise<MarketplaceSyncResult> {
  const input = parseWithSchema(
    marketplaceSyncInputSchema,
    params.rawInput,
    "Invalid marketplace synchronization payload.",
  );

  const dbClient = params.client ?? createSupabaseAdminClient();
  const provider: MarketplaceProvider =
    params.providerOverride ??
    (input.mode === "MOCK_DEMO"
      ? new MockDevMarketplaceProvider()
      : new FlipkartAffiliateProvider());

  const targetMarketplaceCode =
    input.mode === "MOCK_DEMO" ? "flipkart" : provider.marketplaceCode;
  const marketplace = await marketplaceRepository.getMarketplaceByCode(
    dbClient,
    targetMarketplaceCode,
  );
  if (!marketplace) {
    throw new NotFoundError(
      `Marketplace "${targetMarketplaceCode}" is not configured in database.`,
    );
  }

  const syncType: SyncJobType = input.mode;
  const jobName = `${provider.providerId}:${input.mode.toLowerCase()}`;

  const startedLog = await marketplaceRepository.createSyncLog(dbClient, {
    marketplaceId: marketplace.id,
    jobName,
    syncType,
    metadata: {
      providerId: provider.providerId,
      mode: input.mode,
      externalCategoryId: input.externalCategoryId ?? null,
      isMock: provider.isMock,
    },
  });

  let processedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let rejectedCount = 0;
  let offersFetched = 0;
  const errors: string[] = [];

  try {
    const [allLocalCategories, mappedCategories] = await Promise.all([
      categoryRepository.listAllCategoriesAdmin(dbClient),
      marketplaceRepository.listMarketplaceCategories(dbClient, marketplace.id),
    ]);

    const fallbackCategoriesByDept = new Map<string, string>();
    for (const cat of allLocalCategories) {
      if (cat.is_active && !fallbackCategoriesByDept.has(cat.department)) {
        fallbackCategoriesByDept.set(cat.department, cat.id);
      }
    }

    if (input.mode === "OFFERS_FEED" || input.mode === "DOTD_FEED") {
      const kind = input.mode === "DOTD_FEED" ? "DOTD" : "ALL";
      const campaigns: readonly NormalizedMarketplaceOfferCampaign[] =
        await provider.getOffers({ kind });
      offersFetched = campaigns.length;
      processedCount = campaigns.length;

      const finalStatus = "SUCCEEDED";
      const completed = await marketplaceRepository.completeSyncLog(dbClient, {
        syncLogId: startedLog.id,
        status: finalStatus,
        recordsProcessed: processedCount,
        recordsCreated: 0,
        recordsUpdated: 0,
        recordsRejected: 0,
        metadata: {
          offerKind: kind,
          sampleTitles: campaigns.slice(0, 5).map((c) => c.title),
        },
      });

      if (params.actorUserId) {
        await adminRepository.recordAdminAuditLog(dbClient, {
          actorUserId: params.actorUserId,
          action: "MARKETPLACE_SYNC_COMPLETED",
          entityType: "sync_logs",
          entityId: completed.id,
          status: "SUCCEEDED",
          payload: { jobName, offersFetched, mode: input.mode },
        });
      }

      return {
        syncLog: completed,
        status: finalStatus,
        processedCount,
        createdCount,
        updatedCount,
        rejectedCount,
        offersFetched,
        errors,
      };
    }

    const pagesToPersist: Array<{
      page: MarketplaceProductPage;
      externalCategoryId?: string;
    }> = [];

    if (input.mode === "CATEGORY_FEED" || input.mode === "DELTA_FEED") {
      let categories = await provider.getProviderCategories();
      const selected = selectTargetCategoryFeed(
        categories,
        mappedCategories,
        input.externalCategoryId,
      );
      if (!selected) {
        throw new ValidationError("No matching provider category feed found.");
      }

      await marketplaceRepository.upsertMarketplaceCategory(dbClient, {
        marketplaceId: marketplace.id,
        externalCategoryId: selected.externalCategoryId,
        externalCategoryName: selected.externalCategoryName,
        feedEndpoint:
          input.mode === "DELTA_FEED"
            ? (selected.deltaFeedUrl ?? selected.getFeedUrl)
            : selected.getFeedUrl,
      });

      const selectedExternalCategoryId = selected.externalCategoryId;
      let nextCursorUrl: string | null =
        input.mode === "DELTA_FEED" ? selected.deltaFeedUrl : selected.getFeedUrl;
      if (!nextCursorUrl) {
        throw new ValidationError(
          `Provider category "${selectedExternalCategoryId}" has no delta feed URL.`,
        );
      }

      let retriedExpiredUrl = false;
      for (let pageNum = 1; pageNum <= input.maxPages && nextCursorUrl; pageNum++) {
        try {
          const fetchedPage: MarketplaceProductPage =
            input.mode === "DELTA_FEED"
              ? await provider.getDeltaFeed({ deltaFeedUrl: nextCursorUrl })
              : await provider.getProductFeed({ feedUrl: nextCursorUrl });
          pagesToPersist.push({
            page: fetchedPage,
            externalCategoryId: selectedExternalCategoryId,
          });
          nextCursorUrl = fetchedPage.nextUrl;
        } catch (err) {
          if (
            err instanceof MarketplaceProviderError &&
            err.reason === "FEED_URL_EXPIRED" &&
            !retriedExpiredUrl
          ) {
            retriedExpiredUrl = true;
            categories = await provider.getProviderCategories();
            const refreshed = selectTargetCategoryFeed(
              categories,
              mappedCategories,
              selectedExternalCategoryId,
            );
            nextCursorUrl = refreshed
              ? input.mode === "DELTA_FEED"
                ? refreshed.deltaFeedUrl
                : refreshed.getFeedUrl
              : null;
            if (nextCursorUrl) {
              pageNum--;
              continue;
            }
          }
          const message =
            err instanceof Error ? err.message : "Feed page fetch failed.";
          errors.push(`Page ${pageNum}: ${message}`);
          break;
        }
      }
    } else if (input.mode === "KEYWORD_SEARCH") {
      const searchPage = await provider.searchProducts({
        query: input.query ?? "",
        limit: input.limit,
      });
      pagesToPersist.push({ page: searchPage });
    } else if (input.mode === "PRODUCT_LOOKUP") {
      const product = await provider.getProduct(input.externalProductId ?? "");
      pagesToPersist.push({
        page: {
          items: product ? [product] : [],
          nextUrl: null,
          validTill: null,
          rejectedCount: product ? 0 : 1,
          rejectionMessages: product ? [] : ["External product ID returned no item."],
        },
      });
    } else if (input.mode === "MOCK_DEMO") {
      const mockPage = await provider.getProductFeed({ feedUrl: "mock://demo" });
      pagesToPersist.push({ page: mockPage });
    }

    if (pagesToPersist.length === 0 && errors.length > 0) {
      throw new MarketplaceProviderError(
        provider.providerId,
        "UPSTREAM_UNAVAILABLE",
        errors[0] ?? "Provider feed fetch failed.",
      );
    }

    for (const batch of pagesToPersist) {
      rejectedCount += batch.page.rejectedCount;
      errors.push(...batch.page.rejectionMessages);
      processedCount += batch.page.items.length + batch.page.rejectedCount;

      for (const item of batch.page.items) {
        try {
          const categoryId = await resolveCategoryIdForProduct({
            client: dbClient,
            item,
            externalCategoryId: batch.externalCategoryId,
            mappedCategories,
            fallbackCategoriesByDept,
          });

          const saved = await persistNormalizedProduct({
            client: dbClient,
            marketplaceId: marketplace.id,
            marketplaceName: marketplace.name,
            item,
            categoryId,
            sourceReference: `${provider.providerId}:${input.mode}`,
          });

          if (saved.outcome === "created") {
            createdCount++;
          } else {
            updatedCount++;
          }
        } catch (itemErr) {
          rejectedCount++;
          const msg =
            itemErr instanceof Error ? itemErr.message : "Product mapping failed.";
          errors.push(`${item.externalProductId}: ${msg}`);
        }
      }
    }

    const finalStatus: "SUCCEEDED" | "PARTIAL" | "FAILED" =
      errors.length === 0
        ? "SUCCEEDED"
        : createdCount + updatedCount > 0
          ? "PARTIAL"
          : "FAILED";

    const completed = await marketplaceRepository.completeSyncLog(dbClient, {
      syncLogId: startedLog.id,
      status: finalStatus,
      recordsProcessed: processedCount,
      recordsCreated: createdCount,
      recordsUpdated: updatedCount,
      recordsRejected: rejectedCount,
      errorSummary: errors.length > 0 ? errors.slice(0, 5).join(" | ") : null,
      metadata: {
        mode: input.mode,
        isMock: provider.isMock,
      },
    });

    if (params.actorUserId) {
      await adminRepository.recordAdminAuditLog(dbClient, {
        actorUserId: params.actorUserId,
        action: "MARKETPLACE_SYNC_COMPLETED",
        entityType: "sync_logs",
        entityId: completed.id,
        status: finalStatus === "FAILED" ? "FAILED" : "SUCCEEDED",
        payload: {
          jobName,
          status: finalStatus,
          processedCount,
          createdCount,
          updatedCount,
          rejectedCount,
        },
      });
    }

    return {
      syncLog: completed,
      status: finalStatus,
      processedCount,
      createdCount,
      updatedCount,
      rejectedCount,
      offersFetched,
      errors: errors.slice(0, 10),
    };
  } catch (err) {
    const safeMessage =
      err instanceof Error ? err.message : "Marketplace synchronization failed.";
    logger.error("Marketplace sync failed", {
      providerId: provider.providerId,
      mode: input.mode,
      message: safeMessage,
    });

    const failedLog = await marketplaceRepository.completeSyncLog(dbClient, {
      syncLogId: startedLog.id,
      status: createdCount + updatedCount > 0 ? "PARTIAL" : "FAILED",
      recordsProcessed: processedCount,
      recordsCreated: createdCount,
      recordsUpdated: updatedCount,
      recordsRejected: rejectedCount,
      errorSummary: safeMessage,
    });

    if (params.actorUserId) {
      await adminRepository.recordAdminAuditLog(dbClient, {
        actorUserId: params.actorUserId,
        action: "MARKETPLACE_SYNC_FAILED",
        entityType: "sync_logs",
        entityId: failedLog.id,
        status: "FAILED",
        payload: {
          jobName,
          errorSummary: safeMessage.slice(0, 200),
        },
      });
    }

    if (
      err instanceof ConfigurationError ||
      err instanceof ValidationError ||
      err instanceof NotFoundError
    ) {
      throw err;
    }

    throw new MarketplaceProviderError(
      provider.providerId,
      err instanceof MarketplaceProviderError ? err.reason : "UPSTREAM_UNAVAILABLE",
      safeMessage,
      { cause: err },
    );
  }
}
