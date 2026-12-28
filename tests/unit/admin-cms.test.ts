import { describe, expect, it } from "vitest";
import {
  adminProductCmsSchema,
  adminUserModerationSchema,
} from "@/features/admin/schemas";
import {
  parseHomepageSectionConfig,
  previewOfferDiscountPercent,
  slugifyValue,
} from "@/features/admin/utils/formatters";
import {
  buildSafeStorageObjectPath,
  validateImageUploadBuffer,
} from "@/services/media-upload.service";
import { ValidationError } from "@/utils/errors";

const SAMPLE_UUID_BRAND = "20000000-0000-4000-8000-000000000001";
const SAMPLE_UUID_CAT = "10000000-0000-4000-8000-000000000101";
const SAMPLE_UUID_MKT = "30000000-0000-4000-8000-000000000001";

describe("Phase 05 Admin CMS Validation & Media Security", () => {
  it("enforces OWNED product ownership and internal SKU metadata", () => {
    const missingOwnedFields = adminProductCmsSchema.safeParse({
      title: "Studio Linen Shirt",
      slug: "studio-linen-shirt",
      brandId: SAMPLE_UUID_BRAND,
      categoryId: SAMPLE_UUID_CAT,
      productType: "OWNED",
      publishingStatus: "DRAFT",
    });

    expect(missingOwnedFields.success).toBe(false);
    if (!missingOwnedFields.success) {
      const paths = missingOwnedFields.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("ownershipOwner");
      expect(paths).toContain("internalSku");
    }

    const validOwned = adminProductCmsSchema.safeParse({
      title: "Studio Linen Shirt",
      slug: "studio-linen-shirt",
      brandId: SAMPLE_UUID_BRAND,
      categoryId: SAMPLE_UUID_CAT,
      productType: "OWNED",
      publishingStatus: "PUBLISHED",
      featuredStatus: "FEATURED",
      ownershipOwner: "Dapper Drop Studio",
      internalSku: "DD-OWN-1001",
      ownedInventoryQuantity: 45,
      variants: [
        {
          sku: "DD-OWN-1001-M",
          variantLabel: "Olive / M",
          sizeCode: "M",
          colorName: "Olive",
          colorHex: "#556B2F",
          inventoryQuantity: 20,
        },
      ],
    });

    expect(validOwned.success).toBe(true);
  });

  it("blocks mixing CAMPAIGN_ART into the product-uploads bucket", () => {
    const invalidImage = adminProductCmsSchema.safeParse({
      title: "Oxford Shirt",
      slug: "oxford-shirt",
      brandId: SAMPLE_UUID_BRAND,
      categoryId: SAMPLE_UUID_CAT,
      productType: "MANUAL",
      images: [
        {
          storageBucket: "product-uploads",
          storagePath: "banners/hero-art.png",
          altText: "Campaign illustration",
          imageSource: "CAMPAIGN_ART",
        },
      ],
    });

    expect(invalidImage.success).toBe(false);
  });

  it("rejects inverted MRP < selling price in product offers", () => {
    const invalidPricing = adminProductCmsSchema.safeParse({
      title: "Slim Chino",
      slug: "slim-chino",
      brandId: SAMPLE_UUID_BRAND,
      categoryId: SAMPLE_UUID_CAT,
      productType: "MANUAL",
      offer: {
        marketplaceId: SAMPLE_UUID_MKT,
        externalProductId: "MAN-CHINO-1",
        sourceProductUrl: "https://example.com/p/chino",
        affiliateUrl: "https://example.com/aff/chino",
        originalPrice: 999,
        sellingPrice: 1499,
      },
    });

    expect(invalidPricing.success).toBe(false);
  });

  it("validates genuine PNG/JPEG/WebP/SVG magic bytes and blocks malicious payloads", () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    expect(() =>
      validateImageUploadBuffer({
        bucket: "product-uploads",
        mimeType: "image/png",
        bytes: validPng,
      }),
    ).not.toThrow();

    const htmlSpoofAsPng = new TextEncoder().encode(
      "<html><script>alert(1)</script></html>",
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "product-uploads",
        mimeType: "image/png",
        bytes: htmlSpoofAsPng,
      }),
    ).toThrow(ValidationError);

    const maliciousSvg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "brand-assets",
        mimeType: "image/svg+xml",
        bytes: maliciousSvg,
      }),
    ).toThrow(ValidationError);

    const safeSvg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="20" height="20"/></svg>',
    );
    expect(() =>
      validateImageUploadBuffer({
        bucket: "brand-assets",
        mimeType: "image/svg+xml",
        bytes: safeSvg,
      }),
    ).not.toThrow();

    // SVG must be disallowed in product-uploads
    expect(() =>
      validateImageUploadBuffer({
        bucket: "product-uploads",
        mimeType: "image/svg+xml",
        bytes: safeSvg,
      }),
    ).toThrow(ValidationError);
  });

  it("sanitizes path traversal attempts in buildSafeStorageObjectPath", () => {
    const safePath = buildSafeStorageObjectPath({
      entitySlug: "../../etc/passwd!!Hero Shirt",
      mimeType: "image/webp",
    });

    expect(safePath).not.toContain("..");
    expect(safePath).toMatch(/^etc-passwd-hero-shirt\/\d{8}-[a-f0-9]{10}\.webp$/);
  });

  it("computes accurate pricing discount previews, slugs, and config parsing", () => {
    expect(previewOfferDiscountPercent("2999", "1499")).toBe(50);
    expect(previewOfferDiscountPercent("1000", "1200")).toBe(0);
    expect(slugifyValue("  Tailored Linen Shirt!! (2026) ")).toBe(
      "tailored-linen-shirt-2026",
    );
    expect(
      parseHomepageSectionConfig({
        heroBannerSlug: "autumn-drop",
        pinnedProductIds: ["id-1", 42],
        spotlightBrandIds: ["b-1"],
      }),
    ).toEqual({
      heroBannerSlug: "autumn-drop",
      pinnedProductIds: ["id-1"],
      spotlightBrandIds: ["b-1"],
      pinnedCollectionSlugs: [],
    });

    expect(
      adminUserModerationSchema.safeParse({
        targetUserId: SAMPLE_UUID_BRAND,
        status: "SUSPENDED",
      }).success,
    ).toBe(true);
  });
});
