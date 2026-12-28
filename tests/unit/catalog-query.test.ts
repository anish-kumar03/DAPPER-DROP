import { describe, expect, it } from "vitest";
import { getEnabledHomepageSections } from "@/config/homepage";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import {
  filterAndSortProducts,
  paginateItems,
  parseCatalogQueryParams,
} from "@/features/catalog/utils/catalog-query";

describe("Catalog query, taxonomy, and homepage configuration", () => {
  it("defines all 34 expected subcategories across 4 departments", () => {
    const counts = Object.fromEntries(
      STOREFRONT_CATEGORIES.map((group) => [group.slug, group.subcategories.length]),
    );
    expect(counts).toEqual({
      clothing: 12,
      shoes: 8,
      accessories: 6,
      grooming: 8,
    });
  });

  it("exposes all 15 enabled homepage content sections in strict order", () => {
    const sections = getEnabledHomepageSections();
    expect(sections).toHaveLength(15);
    expect(sections[0]?.id).toBe("hero");
    expect(sections[1]?.id).toBe("shop-by-category");
    expect(sections[sections.length - 1]?.id).toBe("newsletter");
  });

  it("filters products by department, category, budget ceiling, and discount", () => {
    const clothingShirts = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      department: "clothing",
      category: "shirts",
    });
    expect(clothingShirts.length).toBeGreaterThanOrEqual(4);
    expect(clothingShirts.every((p) => p.department === "clothing")).toBe(true);

    const under999 = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      maxPriceInr: 999,
    });
    expect(under999.length).toBeGreaterThan(0);
    expect(under999.every((p) => p.salePriceMinor <= 99900)).toBe(true);

    const highDiscount = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
      minDiscountPercent: 45,
      sort: "discount_desc",
    });
    expect(highDiscount.length).toBeGreaterThan(0);
  });

  it("parses untrusted query parameters safely and falls back on invalid inputs", () => {
    const parsed = parseCatalogQueryParams({
      q: "  oxford  ",
      sort: "price_asc",
      maxPrice: "1999",
      inStockOnly: "true",
      page: "2",
    });

    expect(parsed.q).toBe("oxford");
    expect(parsed.sort).toBe("price_asc");
    expect(parsed.maxPrice).toBe(1999);
    expect(parsed.inStockOnly).toBe(true);
    expect(parsed.page).toBe(2);

    const invalidFallback = parseCatalogQueryParams(
      {
        sort: "malicious_sort",
        page: "-9",
      },
      "shoes",
    );
    expect(invalidFallback.department).toBe("shoes");
    expect(invalidFallback.sort).toBe("featured");
    expect(invalidFallback.page).toBe(1);
  });

  it("paginates items with safe boundary clamping", () => {
    const page1 = paginateItems(DEMO_FIXTURE_PRODUCTS, 1, 8);
    expect(page1.items).toHaveLength(8);
    expect(page1.totalPages).toBeGreaterThan(1);

    const overflowPage = paginateItems(DEMO_FIXTURE_PRODUCTS, 999, 8);
    expect(overflowPage.currentPage).toBe(overflowPage.totalPages);
  });
});
