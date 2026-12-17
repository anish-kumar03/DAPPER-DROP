import { expect, test } from "@playwright/test";

const MAJOR_ROUTES = [
  { path: "/", heading: /Style Drops\. Smarter Finds\./i },
  { path: "/men", heading: /Everything curated for the modern men's wardrobe/i },
  { path: "/men/clothing", heading: /Men's Clothing/i },
  { path: "/men/shoes", heading: /Men's Shoes/i },
  { path: "/men/accessories", heading: /Men's Accessories/i },
  { path: "/men/grooming", heading: /Men's Grooming/i },
  { path: "/deals", heading: /Deals & Price Drops/i },
  { path: "/brands", heading: /Featured Brands/i },
  { path: "/search?q=shirt", heading: /Search Dapper Drop/i },
  {
    path: "/product/brushed-oxford-button-down-sky-blue",
    heading: /Brushed Cotton Oxford Button-Down Shirt/i,
  },
  { path: "/compare", heading: /Compare Deals/i },
  { path: "/saved", heading: /Saved Deals/i },
  { path: "/history", heading: /Price History & Drop Tracker/i },
  { path: "/account", heading: /Account Workspace/i },
  { path: "/login", heading: /Sign in to Dapper Drop/i },
  { path: "/register", heading: /Create your Dapper Drop account/i },
  { path: "/admin", heading: /Operations & Merchandising Console/i },
] as const;

const VIEWPORTS = [
  { name: "small-mobile", width: 360, height: 800 },
  { name: "large-mobile", width: 414, height: 896 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "laptop", width: 1280, height: 800 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "wide-desktop", width: 1920, height: 1080 },
] as const;

test.describe("Phase 02 UI System & Multi-Viewport Verification", () => {
  for (const route of MAJOR_ROUTES) {
    test(`loads ${route.path} with status 200 and expected heading`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await expect(
        page.getByRole("heading", { level: 1, name: route.heading }),
      ).toBeVisible();
      expect(consoleErrors).toEqual([]);
    });
  }

  for (const vp of VIEWPORTS) {
    test(`has zero horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const path of [
        "/",
        "/men/clothing",
        "/deals",
        "/product/brushed-oxford-button-down-sky-blue",
      ]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await page.locator("h1").waitFor({ state: "visible" });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Overflow detected on ${path} at ${vp.name}`,
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }
    });
  }

  test("supports desktop mega menu, search submit, and Save Deal workflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // Desktop mega menu opens Clothing subcategories
    await page.getByRole("button", { name: /^Clothing$/i }).click();
    await expect(
      page.getByRole("region", { name: /Clothing subcategories/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Polo T-shirts/i }).first(),
    ).toBeVisible();

    // Save Deal persists to /saved
    await page.goto("/deals");
    const saveButtons = page.getByRole("button", { name: /Save Deal/i });
    await saveButtons.first().click();
    await page.goto("/saved");
    await expect(page.getByText(/You have 1 saved fixture drop/i)).toBeVisible();

    // Search navigation works cleanly
    const searchInput = page
      .getByRole("searchbox", { name: /Search products, brands, or categories/i })
      .first();
    await searchInput.fill("oxford");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=oxford/);
    await expect(
      page
        .getByRole("link", {
          name: "Brushed Cotton Oxford Button-Down Shirt",
          exact: true,
        })
        .locator("visible=true"),
    ).toBeVisible();
  });

  test("supports mobile navigation drawer and bottom nav on 360px screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");

    await expect(
      page.getByRole("navigation", { name: /Mobile bottom navigation/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Open mobile navigation menu/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("link", { name: /All Clothing/i })).toBeVisible();
  });
});
