import { z } from "zod";
import {
  currencyCodeSchema,
  safeExternalUrlSchema,
  slugSchema,
} from "@/lib/validation/common.schema";
import {
  editorialLabelSchema,
  featuredStatusSchema,
  numericPriceSchema,
  productTypeSchema,
  publishingStatusSchema,
  stockStatusSchema,
  uuidSchema,
} from "@/lib/validation/database.schema";

export const ALLOWED_MEDIA_BUCKETS = [
  "product-uploads",
  "brand-assets",
  "promotional-banners",
  "editorial-media",
  "category-artwork",
] as const;

export type MediaBucketId = (typeof ALLOWED_MEDIA_BUCKETS)[number];

export interface BucketUploadPolicy {
  maxBytes: number;
  allowedMimeTypes: readonly string[];
}

export const BUCKET_UPLOAD_POLICIES: Record<MediaBucketId, BucketUploadPolicy> = {
  "product-uploads": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
  "brand-assets": {
    maxBytes: 2 * 1024 * 1024,
    allowedMimeTypes: ["image/svg+xml", "image/png", "image/webp"],
  },
  "promotional-banners": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "editorial-media": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "category-artwork": {
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
};

export const productVariantInputSchema = z.object({
  id: uuidSchema.optional(),
  sku: z
    .string()
    .trim()
    .min(1, "Variant SKU is required.")
    .max(80)
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may contain letters, numbers, '-' or '_'."),
  variantLabel: z.string().trim().min(1, "Variant label is required.").max(120),
  sizeCode: z.string().trim().max(32).nullable().optional(),
  colorName: z.string().trim().max(60).nullable().optional(),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color hex must match #RRGGBB.")
    .nullable()
    .optional(),
  inventoryQuantity: z.number().int().min(0).max(1_000_000).nullable().optional(),
});

export const productImageInputSchema = z
  .object({
    id: uuidSchema.optional(),
    storageBucket: z.enum(["product-uploads", "editorial-media"]).nullable().optional(),
    storagePath: z.string().trim().max(300).nullable().optional(),
    externalUrl: safeExternalUrlSchema.nullable().optional(),
    altText: z.string().trim().min(2, "Image alt text is required.").max(240),
    sortOrder: z.number().int().min(0).max(100).default(0),
    isPrimary: z.boolean().default(false),
    imageSource: z.enum(["PARTNER_FEED", "ADMIN_UPLOAD", "CAMPAIGN_ART"]),
  })
  .superRefine((data, ctx) => {
    const hasStorage = Boolean(data.storageBucket && data.storagePath);
    const hasExternal = Boolean(data.externalUrl);
    if (!hasStorage && !hasExternal) {
      ctx.addIssue({
        code: "custom",
        path: ["externalUrl"],
        message: "Provide either a validated Storage upload or an approved image URL.",
      });
    }
    // Keep AI/promotional campaign art strictly isolated from product photography uploads
    if (
      data.imageSource === "CAMPAIGN_ART" &&
      data.storageBucket === "product-uploads"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["imageSource"],
        message:
          "Promotional campaign artwork cannot be stored in product-uploads as a product photograph.",
      });
    }
  });

export const adminProductOfferInputSchema = z
  .object({
    id: uuidSchema.optional(),
    marketplaceId: uuidSchema,
    externalProductId: z
      .string()
      .trim()
      .min(1, "External / Internal offer ID is required.")
      .max(160),
    sourceProductUrl: safeExternalUrlSchema,
    affiliateUrl: safeExternalUrlSchema,
    originalPrice: numericPriceSchema.nullable().optional(),
    sellingPrice: numericPriceSchema,
    currency: currencyCodeSchema.default("INR"),
    stockStatus: stockStatusSchema.default("UNKNOWN"),
    lastCheckedAt: z.string().datetime().nullable().optional(),
    offerExpiry: z.string().datetime().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.originalPrice !== undefined &&
      data.originalPrice !== null &&
      data.originalPrice < data.sellingPrice
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["originalPrice"],
        message: "Original price (MRP) must be greater than or equal to selling price.",
      });
    }
  });

export const adminProductCmsSchema = z
  .object({
    id: uuidSchema.optional(),
    title: z.string().trim().min(2, "Product name is required.").max(240),
    slug: slugSchema,
    brandId: uuidSchema,
    categoryId: uuidSchema,
    description: z.string().trim().max(4000).nullable().optional(),
    productType: productTypeSchema,
    publishingStatus: publishingStatusSchema.default("DRAFT"),
    featuredStatus: featuredStatusSchema.default("NONE"),
    editorialLabels: z.array(editorialLabelSchema).max(3).default([]),
    ownershipOwner: z.string().trim().max(160).nullable().optional(),
    internalSku: z
      .string()
      .trim()
      .max(80)
      .regex(/^[A-Za-z0-9_-]+$/, "Internal SKU must use letters, numbers, '-' or '_'.")
      .nullable()
      .optional(),
    ownedInventoryQuantity: z
      .number()
      .int()
      .min(0)
      .max(1_000_000)
      .nullable()
      .optional(),
    tags: z.array(slugSchema).max(20).default([]),
    variants: z.array(productVariantInputSchema).max(30).default([]),
    images: z.array(productImageInputSchema).max(15).default([]),
    offer: adminProductOfferInputSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.productType === "OWNED") {
      if (!data.ownershipOwner || data.ownershipOwner.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["ownershipOwner"],
          message: "Owned products require ownership information.",
        });
      }
      if (!data.internalSku || data.internalSku.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["internalSku"],
          message: "Owned products require an internal product identifier (SKU).",
        });
      }
    }
  });

export const adminProductQuickActionSchema = z.object({
  productId: uuidSchema,
  action: z.enum(["PUBLISH", "UNPUBLISH", "ARCHIVE", "DUPLICATE"]),
});

export const adminProductFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  productType: z.enum(["ALL", "AFFILIATE", "MANUAL", "OWNED"]).default("ALL"),
  publishingStatus: z.enum(["ALL", "DRAFT", "PUBLISHED", "ARCHIVED"]).default("ALL"),
  featuredStatus: z
    .enum(["ALL", "NONE", "FEATURED", "TRENDING", "HERO"])
    .default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const adminUserModerationSchema = z.object({
  targetUserId: uuidSchema,
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const adminDashboardMetricsSchema = z.object({
  totalProducts: z.number().int().nonnegative(),
  publishedProducts: z.number().int().nonnegative(),
  draftProducts: z.number().int().nonnegative(),
  archivedProducts: z.number().int().nonnegative(),
  featuredProducts: z.number().int().nonnegative(),
  inStockProducts: z.number().int().nonnegative(),
  outOfStockProducts: z.number().int().nonnegative(),
  unknownStockProducts: z.number().int().nonnegative(),
  expiredOffers: z.number().int().nonnegative(),
  productViews: z.number().int().nonnegative(),
  savedProducts: z.number().int().nonnegative(),
  outboundClicks: z.number().int().nonnegative(),
  topCategories: z.array(
    z.object({
      id: uuidSchema,
      slug: z.string(),
      name: z.string(),
      department: z.string(),
      product_count: z.number().int().nonnegative(),
      engagement_count: z.number().int().nonnegative(),
    }),
  ),
  popularDeals: z.array(
    z.object({
      id: uuidSchema,
      slug: z.string(),
      title: z.string(),
      product_type: productTypeSchema,
      publishing_status: publishingStatusSchema,
      view_count: z.number().int().nonnegative(),
      save_count: z.number().int().nonnegative(),
      click_count: z.number().int().nonnegative(),
    }),
  ),
});

export const adminPhase10AnalyticsReportSchema = z.object({
  windowDays: z.number().int().min(1).max(365),
  dailyVisitors: z.number().int().nonnegative(),
  totalUniqueVisitors: z.number().int().nonnegative(),
  returningVisitors: z.number().int().nonnegative(),
  totalPageViews: z.number().int().nonnegative(),
  totalProductViews: z.number().int().nonnegative(),
  totalSavedDeals: z.number().int().nonnegative(),
  totalSearches: z.number().int().nonnegative(),
  totalOutboundClicks: z.number().int().nonnegative(),
  clickThroughRatePercent: z.coerce.number().nonnegative(),
  notificationOptInUsers: z.number().int().nonnegative(),
  notificationsSent: z.number().int().nonnegative(),
  notificationsRead: z.number().int().nonnegative(),
  notificationsFailed: z.number().int().nonnegative(),
  dailyVisitorSeries: z.array(
    z.object({
      day: z.string(),
      unique_visitors: z.number().int().nonnegative(),
      returning_visitors: z.number().int().nonnegative(),
      page_views: z.number().int().nonnegative(),
    }),
  ),
  topBrands: z.array(
    z.object({
      id: uuidSchema,
      slug: z.string(),
      name: z.string(),
      product_count: z.number().int().nonnegative(),
      click_count: z.number().int().nonnegative(),
      save_count: z.number().int().nonnegative(),
    }),
  ),
  topSearches: z.array(
    z.object({
      query_text: z.string(),
      search_count: z.number().int().nonnegative(),
      avg_results: z.coerce.number().nonnegative().nullable(),
    }),
  ),
  clicksByMarketplace: z.array(
    z.object({
      marketplace_id: uuidSchema,
      marketplace_code: z.string(),
      marketplace_name: z.string(),
      click_count: z.number().int().nonnegative(),
    }),
  ),
  clicksByCategory: z.array(
    z.object({
      category_id: uuidSchema,
      category_slug: z.string(),
      category_name: z.string(),
      department: z.string(),
      click_count: z.number().int().nonnegative(),
    }),
  ),
  clicksByProduct: z.array(
    z.object({
      product_id: uuidSchema,
      product_slug: z.string(),
      product_title: z.string(),
      click_count: z.number().int().nonnegative(),
    }),
  ),
  clicksByChannel: z.array(
    z.object({
      channel: z.string(),
      click_count: z.number().int().nonnegative(),
    }),
  ),
  campaignPerformance: z.array(
    z.object({
      campaign: z.string(),
      utm_source: z.string(),
      channel: z.string(),
      click_count: z.number().int().nonnegative(),
      conversion_count: z.number().int().nonnegative(),
      approved_commission_minor: z.coerce.number().nonnegative(),
    }),
  ),
  conversionSummary: z.object({
    totalReported: z.number().int().nonnegative(),
    approvedCount: z.number().int().nonnegative(),
    tentativeCount: z.number().int().nonnegative(),
    disapprovedCount: z.number().int().nonnegative(),
    approvedOrderAmountMinor: z.coerce.number().nonnegative(),
    approvedCommissionMinor: z.coerce.number().nonnegative(),
  }),
});

export type AdminProductCmsInput = z.infer<typeof adminProductCmsSchema>;
export type AdminProductFilterInput = z.infer<typeof adminProductFilterSchema>;
export type AdminDashboardMetrics = z.infer<typeof adminDashboardMetricsSchema>;
export type AdminPhase10AnalyticsReport = z.infer<
  typeof adminPhase10AnalyticsReportSchema
>;
export type ProductVariantInput = z.infer<typeof productVariantInputSchema>;
export type ProductImageInput = z.infer<typeof productImageInputSchema>;
