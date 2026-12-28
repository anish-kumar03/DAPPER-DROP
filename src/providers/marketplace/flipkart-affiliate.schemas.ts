import { z } from "zod";

export const flipkartMoneySchema = z.object({
  amount: z.coerce.number().finite(),
  currency: z.string().trim().min(1).default("INR"),
});

export const flipkartVariantEndpointSchema = z.object({
  resourceName: z.string().trim().optional(),
  get: z.string().url().optional(),
  deltaGet: z.string().url().optional(),
});

export const flipkartCategoryEntrySchema = z.object({
  apiName: z.string().trim().min(1).optional(),
  availableVariants: z.record(z.string(), flipkartVariantEndpointSchema),
});

export const flipkartFeedListingResponseSchema = z.object({
  title: z.string().optional(),
  apiGroups: z.object({
    affiliate: z.object({
      apiListings: z.record(z.string(), flipkartCategoryEntrySchema),
    }),
  }),
});

export const flipkartProductAttributesSchema = z
  .object({
    size: z.string().trim().nullable().optional(),
    color: z.string().trim().nullable().optional(),
    storage: z.string().trim().nullable().optional(),
    sizeUnit: z.string().trim().nullable().optional(),
    displaySize: z.string().trim().nullable().optional(),
  })
  .passthrough();

export const flipkartProductBaseInfoV1Schema = z.object({
  productId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  productDescription: z.string().trim().nullable().optional(),
  imageUrls: z.record(z.string(), z.string().url()).optional(),
  productFamily: z.array(z.string().trim()).optional(),
  maximumRetailPrice: flipkartMoneySchema.nullable().optional(),
  flipkartSellingPrice: flipkartMoneySchema.nullable().optional(),
  flipkartSpecialPrice: flipkartMoneySchema.nullable().optional(),
  productUrl: z.string().trim().url(),
  productBrand: z.string().trim().nullable().optional(),
  inStock: z.boolean().nullable().optional(),
  codAvailable: z.boolean().nullable().optional(),
  discountPercentage: z.coerce.number().finite().optional(),
  offers: z.array(z.unknown()).optional(),
  categoryPath: z.string().trim().optional(),
  attributes: flipkartProductAttributesSchema.nullable().optional(),
  sellerName: z.string().trim().nullable().optional(),
  lastUpdated: z.union([z.string(), z.number()]).nullable().optional(),
});

export const flipkartProductSpecificInfoV1Schema = z
  .object({
    sellerName: z.string().trim().nullable().optional(),
    detailedSpecs: z.array(z.unknown()).optional(),
  })
  .passthrough();

export const flipkartProductEntrySchema = z.object({
  productBaseInfoV1: flipkartProductBaseInfoV1Schema,
  categorySpecificInfoV1: flipkartProductSpecificInfoV1Schema.optional(),
  lastUpdated: z.union([z.string(), z.number()]).nullable().optional(),
});

export const flipkartProductFeedEnvelopeSchema = z.object({
  nextUrl: z.string().url().nullable().optional(),
  validTill: z.union([z.number(), z.string()]).nullable().optional(),
  productInfoList: z.array(z.unknown()).optional(),
  products: z.array(z.unknown()).optional(),
  lastProductId: z.string().optional(),
});

export const flipkartOfferBannerSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().nullable().optional(),
  url: z.string().trim().url(),
  category: z.string().trim().nullable().optional(),
  startTime: z.union([z.number(), z.string()]).nullable().optional(),
  endTime: z.union([z.number(), z.string()]).nullable().optional(),
  imageUrls: z
    .array(
      z.object({
        url: z.string().trim().url(),
        resolutionType: z.string().trim().optional(),
      }),
    )
    .optional(),
  availability: z.string().trim().optional(),
});

export const flipkartAllOffersResponseSchema = z.object({
  allOffersList: z.array(flipkartOfferBannerSchema).default([]),
});

export const flipkartDotdOffersResponseSchema = z.object({
  dotdList: z.array(flipkartOfferBannerSchema).default([]),
});

export type FlipkartFeedListingResponse = z.infer<
  typeof flipkartFeedListingResponseSchema
>;
export type FlipkartProductEntry = z.infer<typeof flipkartProductEntrySchema>;
export type FlipkartOfferBanner = z.infer<typeof flipkartOfferBannerSchema>;
