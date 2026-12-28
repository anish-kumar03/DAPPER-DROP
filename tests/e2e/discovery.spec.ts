import { expect, test } from "@playwright/test";
import { waitForStreamingSettled } from "./helpers/streaming";

test.describe("Phase 07 Discovery Search, Filtering, Detail & Comparison", () => {
  test("supports query-string filters, sorting options, and indexable subcategory browsing", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Indexable category route renders breadcrumb, heading, and related collections
    const catRes = await page.goto("/men/clothing/shirts");
    expect(catRes?.status()).toBe(200);
    await waitForStreamingSettled(page);
    const catMain = page.locator("#main-content");
    await expect(
      catMain.getByRole("heading", { level: 1, name: /Shirts/i }),
    ).toBeVisible();
    await expect(catMain.getByText(/Explore More in Clothing/i)).toBeVisible();

    // 2. Composable filters & Sort dropdown sync query strings on /deals
    await page.goto("/deals");
    await page.getByRole("button", { name: /^Under ₹1,999$/i }).click();
    await expect(page).toHaveURL(/maxPrice=1999/);

    await page.getByRole("button", { name: /^40%\+$/i }).click();
    await expect(page).toHaveURL(/minDiscount=40/);

    await page.getByRole("combobox", { name: /Sort products/i }).click();
    await page.getByRole("option", { name: /Price: Low to High/i }).click();
    await expect(page).toHaveURL(/sort=price_asc/);
  });

  test("renders product detail specs, offers, gallery inspect modal, feedback integrity, and unavailable 404", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/product/brushed-oxford-button-down-sky-blue");
    await waitForStreamingSettled(page);
    const main = page.locator("#main-content");

    await expect(
      main.getByRole("heading", {
        level: 1,
        name: /Brushed Cotton Oxford Button-Down Shirt/i,
      }),
    ).toBeVisible();
    await expect(
      main.getByRole("heading", { level: 2, name: /Available Marketplace Offers/i }),
    ).toBeVisible();
    await expect(
      main.getByText(/External Purchase & Redirect Disclosure/i),
    ).toBeVisible();
    await expect(main.getByText(/Authorized Partner Reviews/i)).toBeVisible();
    await expect(main.getByText(/Dapper Drop Community Fit & Notes/i)).toBeVisible();

    // Open Inspect modal
    await page
      .getByRole("button", {
        name: /Inspect enlarged gallery for Brushed Cotton Oxford Button-Down Shirt/i,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Close modal/i }).click();

    // Unavailable / nonexistent slug renders Product Unavailable not-found boundary cleanly
    const missingRes = await page.goto("/product/non-existent-unavailable-garment-404");
    expect([200, 404]).toContain(missingRes?.status() ?? 0);
    await expect(
      page.getByRole("heading", { level: 1, name: /Product Unavailable/i }),
    ).toBeVisible();
    const noindexCount = await page
      .locator('meta[name="robots"][content*="noindex"]')
      .count();
    expect(noindexCount).toBeGreaterThanOrEqual(1);
  });

  test("renders comparison compatibility alerts and handles SearchBar dropdown + Saved list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Compare items across departments triggers compatibility notice
    await page.goto(
      "/compare?ids=brushed-oxford-button-down-sky-blue,minimal-leather-court-sneakers-white",
    );
    await waitForStreamingSettled(page);
    const compareMain = page.locator("#main-content");
    await expect(
      compareMain.getByRole("heading", { level: 1, name: /Compare Deals/i }),
    ).toBeVisible();
    await expect(
      compareMain.getByText(/Category Compatibility Warning/i),
    ).toBeVisible();

    // SearchBar opens suggestions popover and navigates cleanly
    const searchInput = page
      .getByRole("searchbox", { name: /Search products, brands, or categories/i })
      .first();
    await searchInput.click();
    await searchInput.fill("oxford");
    await expect(page.getByRole("region", { name: /Search suggestions/i })).toBeVisible(
      { timeout: 5000 },
    );
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=oxford/);

    // Duplicate-safe saved toggle & clear
    await page
      .getByRole("button", { name: /Save Deal/i })
      .first()
      .click();
    await page.goto("/saved");
    await expect(page.getByText(/You have 1 saved/i)).toBeVisible();
    await page.getByRole("button", { name: /Clear Saved List/i }).click();
    await expect(page.getByText(/No saved deals yet/i)).toBeVisible();
  });
});
