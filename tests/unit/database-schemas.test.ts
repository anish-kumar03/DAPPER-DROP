import { describe, expect, it } from "vitest";
import {
  recordStockObservationSchema,
  upsertProductOfferSchema,
  upsertProductSchema,
} from "@/lib/validation/database.schema";
import {
  computeOfferDiscountPercent,
  resolveNextStockTransition,
  toIntegerMinorUnits,
} from "@/services/offer-pricing.service";
import { ValidationError } from "@/utils/errors";

describe("Database Zod schemas and numeric-safe offer pricing logic", () => {
  it("converts decimal prices into integer minor units accurately", () => {
    expect(toIntegerMinorUnits(1649.0)).toBe(164900);
    expect(toIntegerMinorUnits(19.99)).toBe(1999);
    expect(computeOfferDiscountPercent(2999.0, 1649.0)).toBe(45);
    expect(computeOfferDiscountPercent(null, 1649.0)).toBe(0);
  });

  it("rejects non-positive prices or MRP lower than selling price", () => {
    expect(() => toIntegerMinorUnits(0)).toThrow(ValidationError);
    expect(() => computeOfferDiscountPercent(1000, 1500)).toThrow(ValidationError);
  });

  it("never assumes API failure means OUT_OF_STOCK", () => {
    const failedCheck = resolveNextStockTransition({
      previousStatus: "IN_STOCK",
      apiCheckSucceeded: false,
      reportedStatus: "OUT_OF_STOCK",
    });

    expect(failedCheck).toEqual({
      previousStatus: "IN_STOCK",
      newStatus: "UNKNOWN",
      apiCheckSucceeded: false,
    });
  });

  it("rejects stock history observations marking failed API checks as OUT_OF_STOCK", () => {
    const parsed = recordStockObservationSchema.safeParse({
      offerId: "50000000-0000-4000-8000-000000000001",
      productId: "40000000-0000-4000-8000-000000000001",
      marketplaceId: "30000000-0000-4000-8000-000000000001",
      previousStatus: "IN_STOCK",
      newStatus: "OUT_OF_STOCK",
      sourceReference: "cron:sync-001",
      apiCheckSucceeded: false,
    });

    expect(parsed.success).toBe(false);
  });

  it("validates all three product types and offer price invariants", () => {
    for (const productType of ["AFFILIATE", "MANUAL", "OWNED"] as const) {
      const result = upsertProductSchema.safeParse({
        slug: `test-${productType.toLowerCase()}`,
        title: "Tailored Linen Overshirt",
        brandId: "20000000-0000-4000-8000-000000000001",
        categoryId: "10000000-0000-4000-8000-000000000101",
        productType,
        publishingStatus: "PUBLISHED",
      });
      expect(result.success).toBe(true);
    }

    const badOffer = upsertProductOfferSchema.safeParse({
      productId: "40000000-0000-4000-8000-000000000001",
      marketplaceId: "30000000-0000-4000-8000-000000000001",
      externalProductId: "FK-123",
      sourceProductUrl: "https://www.flipkart.com/item",
      affiliateUrl: "https://dapperdrop.online/go/item",
      sellingPrice: 2000,
      mrp: 1500,
    });
    expect(badOffer.success).toBe(false);
  });
});
