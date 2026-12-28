// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PriceDisplay } from "@/components/common/price-display";
import { ToastProvider } from "@/components/common/toast-provider";
import { ProductCard } from "@/features/catalog/components/product-card";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import {
  buildDiscoveryQueryString,
  filterAndSortProducts,
  parseCatalogQueryParams,
  validateComparisonCompatibility,
} from "@/features/catalog/utils/catalog-query";
import { SavedDealsProvider } from "@/features/saved/saved-deals-context";
import { FixtureSearchProvider } from "@/providers/search/fixture-search.provider";
import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const { fill: _fill, unoptimized: _unopt, priority: _prio, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...rest} />;
  },
}));

describe("Phase 07 Discovery Query & Compatibility Logic", () => {
  it("parses composable URL filter and sorting parameters", () => {
    const parsed = parseCatalogQueryParams({
      q: "Oxford ",
      department: "clothing",
      category: "shirts",
      brand: "northloom-atelier",
      minPrice: "999",
      maxPrice: "2999",
      minDiscount: "20",
      maxDiscount: "60",
      marketplace: "flipkart",
      availability: "IN_STOCK",
      size: "M",
      color: "Sky Blue",
      minRating: "4",
      sort: "trending",
      page: "2",
    });

    expect(parsed.q).toBe("Oxford");
    expect(parsed.department).toBe("clothing");
    expect(parsed.category).toBe("shirts");
    expect(parsed.brand).toBe("northloom-atelier");
    expect(parsed.minPrice).toBe(999);
    expect(parsed.maxPrice).toBe(2999);
    expect(parsed.minDiscount).toBe(20);
    expect(parsed.maxDiscount).toBe(60);
    expect(parsed.marketplace).toBe("flipkart");
    expect(parsed.availability).toBe("IN_STOCK");
    expect(parsed.size).toBe("M");
    expect(parsed.color).toBe("Sky Blue");
    expect(parsed.minRating).toBe(4);
    expect(parsed.sort).toBe("trending");
    expect(parsed.page).toBe(2);
  });

  it("maps legacy featured sort cleanly and serializes query strings", () => {
    const parsed = parseCatalogQueryParams({ sort: "featured", minPrice: "500" });
    expect(parsed.sort).toBe("featured");

    const qs = buildDiscoveryQueryString(parsed, { sort: "popular", page: undefined });
    expect(qs).toContain("minPrice=500");
    expect(qs).toContain("sort=popular");
    expect(buildDiscoveryQueryString(parsed)).toBe("minPrice=500");
  });

  it("filters fixtures accurately across discount, price, size, rating, and availability", () => {
    const results = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      q: "oxford",
      minPriceInr: 1000,
      maxPriceInr: 2500,
      minDiscountPercent: 30,
      inStockOnly: true,
      sort: "price_asc",
    });

    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0]?.slug).toBe("brushed-oxford-button-down-sky-blue");

    const ratedOnly = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      minRating: 4.5,
    });
    expect(ratedOnly.every((item) => (item.fixtureRating ?? 0) >= 4.5)).toBe(true);
  });

  it("validates category compatibility across comparison selections", () => {
    const sameCategory = validateComparisonCompatibility([
      { department: "clothing", categorySlug: "shirts" },
      { department: "clothing", categorySlug: "shirts" },
    ]);
    expect(sameCategory.compatible).toBe(true);
    expect(sameCategory.warning).toBeNull();

    const differentSubcategory = validateComparisonCompatibility([
      { department: "clothing", categorySlug: "shirts" },
      { department: "clothing", categorySlug: "jeans" },
    ]);
    expect(differentSubcategory.compatible).toBe(true);
    expect(differentSubcategory.warning).toMatch(/different subcategories/i);

    const crossDepartment = validateComparisonCompatibility([
      { department: "clothing", categorySlug: "shirts" },
      { department: "shoes", categorySlug: "sneakers" },
    ]);
    expect(crossDepartment.compatible).toBe(false);
    expect(crossDepartment.warning).toMatch(/clothing, shoes departments/i);
  });

  it("runs FixtureSearchProvider cleanly as SearchProvider fallback", async () => {
    const provider = new FixtureSearchProvider();
    const res = await provider.searchCatalog({
      q: "shirt",
      availability: "ALL",
      sort: "recommended",
      page: 1,
      limit: 6,
    });

    expect(res.dataMode).toBe("fixture");
    expect(res.items.length).toBeGreaterThan(0);

    const suggestions = await provider.getSuggestions({ q: "ox" });
    expect(suggestions.suggestions.some((s) => s.type === "product")).toBe(true);
    expect(suggestions.popularSearches.length).toBeGreaterThan(0);
  });
});

describe("Phase 07 UI Rating Integrity, Genuine 3D/360 Gating & Redirect Safety", () => {
  it("never exposes simulated 360 or 3D toggles when only ordinary photos exist", () => {
    render(
      <ProductGallery
        title="2D Test Shirt"
        department="clothing"
        subcategoryLabel="Shirts"
        isFixture={false}
        images={[
          {
            url: "https://example.com/shirt-front.jpg",
            altText: "Front photo",
            isPrimary: true,
            mediaKind: "PHOTO",
            viewAngle: null,
          },
          {
            url: "https://example.com/shirt-back.jpg",
            altText: "Back photo",
            isPrimary: false,
            mediaKind: "PHOTO",
            viewAngle: null,
          },
        ]}
        model3dUrl={null}
        model3dFormat={null}
      />,
    );

    expect(screen.queryByRole("button", { name: /360° Frame Spin/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Verified 3D Asset/i })).toBeNull();
    expect(screen.getByRole("button", { name: /View photo 1 of 2/i })).toBeTruthy();
  });

  it("enables 360 orbit scrubber and verified GLB viewer ONLY when genuine assets exist", async () => {
    const user = userEvent.setup();
    render(
      <ProductGallery
        title="3D Enabled Sneaker"
        department="shoes"
        subcategoryLabel="Sneakers"
        isFixture={false}
        images={[
          {
            url: "https://example.com/s1.jpg",
            altText: "0 deg",
            isPrimary: true,
            mediaKind: "ORBIT_360",
            viewAngle: 0,
          },
          {
            url: "https://example.com/s2.jpg",
            altText: "180 deg",
            isPrimary: false,
            mediaKind: "ORBIT_360",
            viewAngle: 180,
          },
        ]}
        model3dUrl="https://cdn.example.com/sneaker.glb"
        model3dFormat="GLB"
      />,
    );

    const orbitBtn = screen.getByRole("button", { name: /360° Frame Spin \(2\)/i });
    const modelBtn = screen.getByRole("button", { name: /Verified 3D Asset \(GLB\)/i });
    expect(orbitBtn).toBeTruthy();
    expect(modelBtn).toBeTruthy();

    await user.click(orbitBtn);
    expect(screen.getByLabelText(/Drag to rotate genuine 360° sequence/i)).toBeTruthy();

    await user.click(modelBtn);
    expect(screen.getByText(/Authentic GLB 3D Asset Available/i)).toBeTruthy();
  });

  it("routes database offer CTAs cleanly through /go/[offerId] without exposing raw affiliate secrets", () => {
    const dbItem: DiscoveryCatalogItem = {
      id: "40000000-0000-4000-8000-000000000001",
      slug: "brushed-oxford-button-down-sky-blue",
      title: "Brushed Cotton Oxford Button-Down Shirt",
      description: "Combed Oxford shirt",
      brandId: "20000000-0000-4000-8000-000000000001",
      brand: "Northloom Atelier",
      brandSlug: "northloom-atelier",
      department: "clothing",
      categorySlug: "shirts",
      categoryName: "Shirts",
      productType: "AFFILIATE",
      imageUrl: "https://example.com/oxford.jpg",
      imageAlt: "Oxford shirt",
      originalPriceMinor: 299900,
      salePriceMinor: 164900,
      currency: "INR",
      discountPercent: 45,
      stockStatus: "in_stock",
      primaryOfferId: "50000000-0000-4000-8000-000000000001",
      marketplaceCode: "flipkart",
      marketplaceName: "Flipkart",
      sellerName: "Official Seller",
      sellerRating: 4.8,
      productRating: 4.3,
      productRatingCount: 120,
      ratingSource: "Flipkart Product Catalog",
      availableSizes: ["M", "L"],
      availableColors: ["Sky Blue"],
      isFixture: false,
      externalFallbackUrl: "/product/brushed-oxford-button-down-sky-blue",
    };

    render(
      <ToastProvider>
        <SavedDealsProvider>
          <ProductCard product={dbItem} />
        </SavedDealsProvider>
      </ToastProvider>,
    );

    const cta = screen.getByRole("link", {
      name: /Visit partner retailer for Brushed Cotton Oxford Button-Down Shirt/i,
    });
    expect(cta.getAttribute("href")).toBe("/go/50000000-0000-4000-8000-000000000001");
    expect(cta.getAttribute("rel")).toBe("noopener noreferrer sponsored");
    expect(screen.queryByText(/Sample fixture price/i)).toBeNull();
  });

  it("handles zero or unavailable offer pricing gracefully in PriceDisplay without crashing", () => {
    render(
      <PriceDisplay originalPriceMinor={0} salePriceMinor={0} isFixture={false} />,
    );
    expect(screen.getByText(/Pricing currently unavailable/i)).toBeTruthy();
  });
});
