import { z } from "zod";
import {
  currencyCodeSchema,
  e164PhoneSchema,
  safeExternalUrlSchema,
  slugSchema,
} from "@/lib/validation/common.schema";

export const uuidSchema = z.string().uuid();

export const productTypeSchema = z.enum(["AFFILIATE", "MANUAL", "OWNED"]);
export const publishingStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const featuredStatusSchema = z.enum(["NONE", "FEATURED", "TRENDING", "HERO"]);
export const stockStatusSchema = z.enum(["IN_STOCK", "OUT_OF_STOCK", "UNKNOWN"]);
export const dealLifecycleStatusSchema = z.enum([
  "ACTIVE",
  "EXPIRED",
  "PAUSED",
  "UNAVAILABLE",
  "NEEDS_VERIFICATION",
]);
export const editorialLabelSchema = z.enum([
  "BEST_DEAL",
  "EDITORS_PICK",
  "LIMITED_OFFER",
]);
export const offerDataSourceSchema = z.enum([
  "API_FEED",
  "ADMIN_MANUAL",
  "PARTNER_EXPORT",
]);
export const offerSyncStatusSchema = z.enum(["ACTIVE", "STALE", "PAUSED", "ERROR"]);
export const notificationTypeSchema = z.enum([
  "PRICE_DROP_ALERT",
  "BACK_IN_STOCK",
  "NEW_DEAL_ALERT",
  "SAVED_PRODUCT_UPDATE",
  "DEAL_EXPIRY_REMINDER",
  "SYSTEM_ALERT",
]);
export const departmentSchema = z.enum([
  "clothing",
  "shoes",
  "accessories",
  "grooming",
]);

/**
 * Validates fixed-point 2-decimal prices stored in NUMERIC(12, 2).
 */
export const numericPriceSchema = z
  .number()
  .finite()
  .positive()
  .max(999_999_999.99)
  .refine(
    (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
    "Price must have at most 2 decimal places.",
  );

export const auditLogStatusSchema = z.enum(["SUCCEEDED", "FAILED", "REJECTED"]);

export const upsertCategorySchema = z.object({
  id: uuidSchema.optional(),
  parentId: uuidSchema.nullable().optional(),
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  department: departmentSchema,
  description: z.string().trim().max(500).nullable().optional(),
  iconName: z.string().trim().max(60).nullable().optional(),
  artworkStorageBucket: z.string().trim().max(100).nullable().optional(),
  artworkStoragePath: z.string().trim().max(300).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
});

export const upsertBrandSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  logoStoragePath: z.string().trim().max(300).nullable().optional(),
  websiteUrl: safeExternalUrlSchema.nullable().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const productSpecificationSchema = z.object({
  key: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120).optional(),
  value: z.string().trim().min(1).max(300),
  group: z.string().trim().min(1).max(80).optional(),
});

export const dapperDropFeedbackFitSchema = z.enum([
  "RUNS_SMALL",
  "TRUE_TO_SIZE",
  "RUNS_LARGE",
  "NOT_APPLICABLE",
]);

export const createDapperDropFeedbackSchema = z.object({
  productId: uuidSchema,
  fitFeedback: dapperDropFeedbackFitSchema.default("TRUE_TO_SIZE"),
  comment: z.string().trim().min(4).max(800),
});

export const recordSearchHistorySchema = z.object({
  queryText: z.string().trim().min(2).max(120),
  departmentFilter: departmentSchema.nullable().optional(),
  resultCount: z.number().int().min(0).max(1_000_000).default(0),
});

export const upsertProductSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(4000).nullable().optional(),
  brandId: uuidSchema,
  categoryId: uuidSchema,
  productType: productTypeSchema.default("AFFILIATE"),
  publishingStatus: publishingStatusSchema.default("DRAFT"),
  featuredStatus: featuredStatusSchema.default("NONE"),
  ownershipOwner: z.string().trim().max(160).nullable().optional(),
  internalSku: z
    .string()
    .trim()
    .max(80)
    .regex(/^[A-Za-z0-9_-]+$/, "Internal SKU must use letters, digits, '-' or '_'.")
    .nullable()
    .optional(),
  ownedInventoryQuantity: z.number().int().min(0).max(1_000_000).nullable().optional(),
  specifications: z.array(productSpecificationSchema).max(40).optional(),
  productRating: z.number().min(0).max(5).nullable().optional(),
  productRatingCount: z.number().int().min(0).max(10_000_000).nullable().optional(),
  ratingSource: z.string().trim().max(120).nullable().optional(),
  model3dUrl: safeExternalUrlSchema.nullable().optional(),
  model3dFormat: z.enum(["GLB", "GLTF"]).nullable().optional(),
  editorialLabels: z.array(editorialLabelSchema).max(3).optional(),
  isDemo: z.boolean().default(false),
});

export const upsertProductOfferSchema = z
  .object({
    id: uuidSchema.optional(),
    productId: uuidSchema,
    marketplaceId: uuidSchema,
    externalProductId: z.string().trim().min(1).max(160),
    sourceProductUrl: safeExternalUrlSchema,
    affiliateUrl: safeExternalUrlSchema,
    sellingPrice: numericPriceSchema,
    mrp: numericPriceSchema.nullable().optional(),
    currency: currencyCodeSchema.default("INR"),
    stockStatus: stockStatusSchema.default("UNKNOWN"),
    sourceLastUpdatedAt: z.string().datetime().nullable().optional(),
    lastCheckedAt: z.string().datetime().nullable().optional(),
    offerExpiry: z.string().datetime().nullable().optional(),
    dataSource: offerDataSourceSchema.default("API_FEED"),
    syncStatus: offerSyncStatusSchema.default("ACTIVE"),
    dealStatus: dealLifecycleStatusSchema.default("ACTIVE"),
    verifiedUntil: z.string().datetime().nullable().optional(),
    staleAfterHours: z.number().int().min(1).max(720).default(24),
    failureStreak: z.number().int().min(0).max(1000).default(0),
    isActive: z.boolean().default(true),
    sellerName: z.string().trim().max(160).nullable().optional(),
    sellerRating: z.number().min(0).max(5).nullable().optional(),
    sellerRatingCount: z.number().int().min(0).max(10_000_000).nullable().optional(),
    isDemo: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.mrp !== undefined && data.mrp !== null && data.mrp < data.sellingPrice) {
      ctx.addIssue({
        code: "custom",
        path: ["mrp"],
        message: "MRP must be greater than or equal to selling price.",
      });
    }
  });

export const recordPriceObservationSchema = z.object({
  offerId: uuidSchema,
  productId: uuidSchema,
  marketplaceId: uuidSchema,
  previousPrice: numericPriceSchema.nullable().optional(),
  newPrice: numericPriceSchema,
  previousMrp: numericPriceSchema.nullable().optional(),
  newMrp: numericPriceSchema.nullable().optional(),
  changeType: z
    .enum(["INITIAL", "PRICE_DROP", "PRICE_INCREASE", "MRP_CHANGE"])
    .default("INITIAL"),
  currency: currencyCodeSchema.default("INR"),
  observedAt: z.string().datetime().optional(),
  sourceReference: z.string().trim().min(1).max(200),
});

export const recordStockObservationSchema = z
  .object({
    offerId: uuidSchema,
    productId: uuidSchema,
    marketplaceId: uuidSchema,
    previousStatus: stockStatusSchema.nullable().optional(),
    newStatus: stockStatusSchema,
    observedAt: z.string().datetime().optional(),
    sourceReference: z.string().trim().min(1).max(200),
    apiCheckSucceeded: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (!data.apiCheckSucceeded && data.newStatus !== "UNKNOWN") {
      ctx.addIssue({
        code: "custom",
        path: ["newStatus"],
        message:
          "Failed API checks must record stock status as UNKNOWN rather than assuming OUT_OF_STOCK.",
      });
    }
  });

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).nullable().optional(),
  avatarUrl: safeExternalUrlSchema.nullable().optional(),
  phoneE164: e164PhoneSchema.nullable().optional(),
});

export const updateUserPreferencesSchema = z.object({
  preferredCurrency: currencyCodeSchema.default("INR"),
  preferredDepartments: z.array(departmentSchema).max(4).default([]),
  preferredSizes: z.record(z.string(), z.string().max(24)).default({}),
  maxBudgetMinor: z.number().int().positive().nullable().optional(),
});

export const updateNotificationPreferencesSchema = z.object({
  emailAlertsEnabled: z.boolean(),
  smsAlertsEnabled: z.boolean(),
  weeklyDigestEnabled: z.boolean(),
  minDiscountPercent: z.number().int().min(1).max(95),
  quietHoursStart: z.number().int().min(0).max(23).nullable().optional(),
  quietHoursEnd: z.number().int().min(0).max(23).nullable().optional(),
  priceDropAlerts: z.boolean().optional(),
  backInStockAlerts: z.boolean().optional(),
  newDealAlerts: z.boolean().optional(),
  savedProductUpdates: z.boolean().optional(),
  dealExpiryReminders: z.boolean().optional(),
  pushAlertsEnabled: z.boolean().optional(),
  unsubscribedAll: z.boolean().optional(),
});

export const saveProductSchema = z.object({
  productId: uuidSchema,
  offerId: uuidSchema.nullable().optional(),
  targetPrice: numericPriceSchema.nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const upsertMarketplaceSchema = z.object({
  id: uuidSchema.optional(),
  code: slugSchema,
  name: z.string().trim().min(1).max(120),
  baseUrl: safeExternalUrlSchema,
  affiliateProgramName: z.string().trim().max(160).nullable().optional(),
  allowedRedirectHosts: z.array(z.string().trim().min(1).max(255)).default([]),
  isActive: z.boolean().default(true),
  syncEnabled: z.boolean().default(false),
});

export const homepageSectionConfigSchema = z.object({
  heroBannerSlug: z.string().trim().max(120).optional(),
  pinnedProductIds: z.array(uuidSchema).max(24).default([]),
  spotlightBrandIds: z.array(uuidSchema).max(12).default([]),
  pinnedCollectionSlugs: z.array(slugSchema).max(12).default([]),
});

export const upsertHomepageSectionSchema = z
  .object({
    sectionKey: slugSchema,
    displayOrder: z.number().int().min(0).max(100),
    isEnabled: z.boolean(),
    eyebrow: z.string().trim().max(120).nullable().optional(),
    title: z.string().trim().min(1).max(180),
    subtitle: z.string().trim().max(400).nullable().optional(),
    ctaLabel: z.string().trim().max(80).nullable().optional(),
    ctaHref: z.string().trim().max(200).nullable().optional(),
    maxItems: z.number().int().min(1).max(24).default(4),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    config: homepageSectionConfigSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Schedule end time must be after the start time.",
      });
    }
  });

export const upsertBannerSchema = z
  .object({
    id: uuidSchema.optional(),
    slug: slugSchema,
    title: z.string().trim().min(1).max(180),
    subtitle: z.string().trim().max(400).nullable().optional(),
    ctaLabel: z.string().trim().max(80).nullable().optional(),
    ctaHref: z.string().trim().max(200).nullable().optional(),
    storageBucket: z.string().trim().max(100).nullable().optional(),
    storagePath: z.string().trim().max(300).nullable().optional(),
    placement: z.enum(["HERO", "DEPARTMENT", "PROMO"]).default("HERO"),
    publishingStatus: publishingStatusSchema.default("DRAFT"),
    sortOrder: z.number().int().min(0).max(1000).default(0),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isSponsored: z.boolean().default(false),
    sponsorName: z.string().trim().max(120).nullable().optional(),
    sponsorshipDisclosure: z.string().trim().max(280).nullable().optional(),
    campaignCode: z.string().trim().max(80).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Banner end time must be after the start time.",
      });
    }
  });

export const upsertEditorialCategorySchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).nullable().optional(),
  sortOrder: z.number().int().min(0).max(500).default(50),
});

export const articleRelatedProductInputSchema = z.object({
  productId: uuidSchema,
  sortOrder: z.number().int().min(0).max(100).default(0),
  editorNote: z.string().trim().max(240).nullable().optional(),
});

export const upsertArticleSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  title: z.string().trim().min(4).max(180),
  excerpt: z.string().trim().max(420).nullable().optional(),
  bodyMarkdown: z.string().trim().min(40).max(40_000),
  articleCategoryId: uuidSchema.nullable().optional(),
  coverStorageBucket: z.enum(["editorial-media"]).nullable().optional(),
  coverStoragePath: z.string().trim().max(320).nullable().optional(),
  coverImageAlt: z.string().trim().max(200).nullable().optional(),
  externalCoverUrl: safeExternalUrlSchema.nullable().optional(),
  authorName: z.string().trim().min(2).max(100).default("Dapper Drop Editorial Desk"),
  authorRole: z.string().trim().max(100).nullable().optional(),
  authorBio: z.string().trim().max(400).nullable().optional(),
  seoTitle: z.string().trim().max(120).nullable().optional(),
  seoDescription: z.string().trim().max(260).nullable().optional(),
  canonicalUrl: safeExternalUrlSchema.nullable().optional(),
  readingTimeMinutes: z.number().int().min(1).max(60).default(5),
  relatedDepartment: departmentSchema.nullable().optional(),
  isFeatured: z.boolean().default(false),
  isSponsored: z.boolean().default(false),
  sponsorName: z.string().trim().max(120).nullable().optional(),
  sponsorshipDisclosure: z.string().trim().max(280).nullable().optional(),
  publishingStatus: publishingStatusSchema.default("DRAFT"),
  publishedAt: z.string().datetime().nullable().optional(),
  scheduledFor: z.string().datetime().nullable().optional(),
  relatedProducts: z.array(articleRelatedProductInputSchema).max(12).default([]),
});

export const acquisitionChannelSchema = z.enum([
  "organic_search",
  "paid_search",
  "social_media",
  "direct",
  "referral",
]);

export const adPlacementSurfaceSchema = z.enum([
  "HOME_INLINE",
  "CATEGORY_INLINE",
  "EDITORIAL_INLINE",
]);

export const upsertMonetizationSettingsSchema = z.object({
  adsenseEnabled: z.boolean(),
  adsensePublisherId: z
    .string()
    .trim()
    .regex(
      /^ca-pub-\d{10,20}$/,
      "Publisher ID must match ca-pub-XXXXXXXXXXXXXXXX format.",
    )
    .nullable()
    .optional(),
  adsTxtPublisherLine: z.string().trim().max(240).nullable().optional(),
  sponsoredPlacementsEnabled: z.boolean().default(true),
  defaultAffiliateDisclosure: z.string().trim().min(20).max(400),
});

export const upsertAdSlotSchema = z.object({
  id: uuidSchema.optional(),
  slotKey: slugSchema,
  name: z.string().trim().min(2).max(120),
  placementSurface: adPlacementSurfaceSchema,
  adsenseSlotId: z
    .string()
    .trim()
    .regex(/^\d{6,20}$/, "AdSense Slot ID must contain 6 to 20 digits.")
    .nullable()
    .optional(),
  adFormat: z.enum(["auto", "rectangle", "horizontal", "fluid"]).default("auto"),
  isEnabled: z.boolean().default(false),
  minHeightPx: z.number().int().min(50).max(600).default(100),
});

export const reconcileAffiliateConversionSchema = z.object({
  marketplaceId: uuidSchema,
  offerId: uuidSchema.nullable().optional(),
  productId: uuidSchema.nullable().optional(),
  outboundClickId: uuidSchema.nullable().optional(),
  externalOrderRef: z.string().trim().min(2).max(120),
  externalProductId: z.string().trim().max(160).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  conversionStatus: z
    .enum(["TENTATIVE", "APPROVED", "DISAPPROVED", "CANCELLED"])
    .default("TENTATIVE"),
  orderAmountMinor: z.number().int().nonnegative().nullable().optional(),
  commissionMinor: z.number().int().nonnegative().nullable().optional(),
  currency: currencyCodeSchema.default("INR"),
  reportedAt: z.string().datetime().optional(),
  reconciledAt: z.string().datetime().nullable().optional(),
  reconciliationNotes: z.string().trim().max(400).nullable().optional(),
});

export const recordAnalyticsVisitSchema = z.object({
  visitorTokenHash: z.string().trim().min(8).max(64),
  pagePath: z.string().trim().min(1).max(240),
  utmSource: z.string().trim().max(100).nullable().optional(),
  utmMedium: z.string().trim().max(100).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  acquisitionChannel: acquisitionChannelSchema.default("direct"),
  isReturning: z.boolean().default(false),
  consentGranted: z.literal(true),
});

export const createAdminAuditLogSchema = z.object({
  actorUserId: uuidSchema.nullable().optional(),
  action: z.string().trim().min(1).max(120),
  entityType: z.string().trim().min(1).max(120),
  entityId: z.string().trim().max(160).nullable().optional(),
  status: auditLogStatusSchema.default("SUCCEEDED"),
  payload: z.record(z.string(), z.unknown()).default({}),
});

export type UpsertCategoryInput = z.infer<typeof upsertCategorySchema>;
export type EditorialLabelInput = z.infer<typeof editorialLabelSchema>;
export type UpsertBrandInput = z.infer<typeof upsertBrandSchema>;
export type UpsertProductInput = z.input<typeof upsertProductSchema>;
export type UpsertProductOfferInput = z.input<typeof upsertProductOfferSchema>;
export type RecordPriceObservationInput = z.infer<typeof recordPriceObservationSchema>;
export type RecordStockObservationInput = z.infer<typeof recordStockObservationSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateUserPreferencesInput = z.infer<typeof updateUserPreferencesSchema>;
export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
export type SaveProductInput = z.infer<typeof saveProductSchema>;
export type UpsertMarketplaceInput = z.input<typeof upsertMarketplaceSchema>;
export type UpsertHomepageSectionInput = z.infer<typeof upsertHomepageSectionSchema>;
export type UpsertBannerInput = z.infer<typeof upsertBannerSchema>;
export type UpsertEditorialCategoryInput = z.infer<
  typeof upsertEditorialCategorySchema
>;
export type ArticleRelatedProductInput = z.infer<
  typeof articleRelatedProductInputSchema
>;
export type UpsertArticleInput = z.infer<typeof upsertArticleSchema>;
export type CreateAdminAuditLogInput = z.input<typeof createAdminAuditLogSchema>;
export type CreateDapperDropFeedbackInput = z.input<
  typeof createDapperDropFeedbackSchema
>;
export type RecordSearchHistoryInput = z.input<typeof recordSearchHistorySchema>;
export type AcquisitionChannelInput = z.infer<typeof acquisitionChannelSchema>;
export type AdPlacementSurfaceInput = z.infer<typeof adPlacementSurfaceSchema>;
export type UpsertMonetizationSettingsInput = z.infer<
  typeof upsertMonetizationSettingsSchema
>;
export type UpsertAdSlotInput = z.infer<typeof upsertAdSlotSchema>;
export type ReconcileAffiliateConversionInput = z.infer<
  typeof reconcileAffiliateConversionSchema
>;
export type RecordAnalyticsVisitInput = z.infer<typeof recordAnalyticsVisitSchema>;
