import { expect, test } from "@playwright/test";

test.describe("Phase 09 Technical SEO, Sitemap, Robots, Structured Data & Editorial Guides", () => {
  test("serves clean robots.txt rules and valid dynamic XML sitemap excluding private/search URLs", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /api/");
    expect(robotsText).toContain("Disallow: /account");
    expect(robotsText).toContain("Disallow: /login");
    expect(robotsText).toContain("Disallow: /search");
    expect(robotsText).toContain("Sitemap:");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const xml = await sitemapRes.text();
    expect(xml).toContain("<urlset");
    expect(xml).toContain("/men/clothing/shirts");
    expect(xml).toContain("/men/clothing/jeans");
    expect(xml).toContain("/men/shoes/sneakers");
    expect(xml).toContain("/men/accessories/belts");
    expect(xml).toContain("/men/grooming/skincare");
    expect(xml).toContain("/deals/under-499");
    expect(xml).toContain("/deals/under-999");
    expect(xml).toContain("/brands/");
    expect(xml).toContain("/guides");

    for (const disallowed of [
      "/admin",
      "/login",
      "/account",
      "/search",
      "/saved",
      "/compare",
    ]) {
      expect(xml).not.toContain(`${disallowed}<`);
    }
  });

  test("enforces clean query-free canonicals, structured JSON-LD, and internal links across indexable routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });

    const canonicalChecks = [
      {
        path: "/men/clothing/shirts?maxPrice=999&sort=price_asc",
        expectedSuffix: "/men/clothing/shirts",
      },
      { path: "/deals/under-499?sort=newest", expectedSuffix: "/deals/under-499" },
      { path: "/deals/under-999", expectedSuffix: "/deals/under-999" },
      {
        path: "/brands/northloom-atelier",
        expectedSuffix: "/brands/northloom-atelier",
      },
      { path: "/guides?topic=budget-shirts", expectedSuffix: "/guides" },
      {
        path: "/guides/five-piece-smart-casual-rotation",
        expectedSuffix: "/guides/five-piece-smart-casual-rotation",
      },
      {
        path: "/product/brushed-oxford-button-down-sky-blue",
        expectedSuffix: "/product/brushed-oxford-button-down-sky-blue",
      },
    ];

    for (const check of canonicalChecks) {
      const res = await page.goto(check.path);
      expect(res?.status()).toBe(200);
      const canonicalHref = await page
        .locator('link[rel="canonical"]')
        .first()
        .getAttribute("href");
      expect(canonicalHref).toBeTruthy();
      expect(canonicalHref).toContain(check.expectedSuffix);
      expect(canonicalHref).not.toContain("?");
    }

    // Validate JSON-LD parseability & Schema.org types on Product page
    await page.goto("/product/brushed-oxford-button-down-sky-blue");
    const productSchemas = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const parsedProduct = productSchemas
      .map((s) => JSON.parse(s) as Record<string, unknown> | Record<string, unknown>[])
      .flat();
    expect(parsedProduct.some((node) => node["@type"] === "Product")).toBe(true);
    expect(parsedProduct.some((node) => node["@type"] === "BreadcrumbList")).toBe(true);

    // Validate Article + BreadcrumbList JSON-LD on Editorial Guide page
    await page.goto("/guides/oxford-vs-poplin-budget-shirt-guide");
    await expect(
      page.getByRole("heading", { level: 1, name: /Oxford vs Poplin/i }),
    ).toBeVisible();
    const articleSchemas = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const parsedArticle = articleSchemas
      .map((s) => JSON.parse(s) as Record<string, unknown> | Record<string, unknown>[])
      .flat();
    expect(parsedArticle.some((node) => node["@type"] === "Article")).toBe(true);
    expect(parsedArticle.some((node) => node["@type"] === "BreadcrumbList")).toBe(true);

    // Validate Organization + WebSite JSON-LD on Home
    await page.goto("/");
    const rootSchemas = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const parsedRoot = rootSchemas
      .map((s) => JSON.parse(s) as Record<string, unknown> | Record<string, unknown>[])
      .flat();
    expect(parsedRoot.some((node) => node["@type"] === "Organization")).toBe(true);
    expect(parsedRoot.some((node) => node["@type"] === "WebSite")).toBe(true);
  });

  test("marks private/search/utility routes noindex and protects /admin/editorial", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    for (const noindexPath of [
      "/login",
      "/register",
      "/verify-otp",
      "/search?q=oxford",
      "/saved",
      "/compare",
    ]) {
      await page.goto(noindexPath);
      const robotsContent = await page
        .locator('meta[name="robots"]')
        .first()
        .getAttribute("content");
      expect(robotsContent ?? "").toContain("noindex");
    }

    const adminEditorialApi = await request.get("/api/admin/editorial");
    expect([401, 403]).toContain(adminEditorialApi.status());

    await page.goto("/admin/editorial");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Feditorial/);

    // Verify public links across /guides resolve without 404/500 errors
    await page.goto("/guides");
    const internalLinks = await page
      .locator('main a[href^="/"]')
      .evaluateAll((els) =>
        Array.from(
          new Set(els.map((el) => el.getAttribute("href")).filter(Boolean) as string[]),
        ),
      );
    for (const href of internalLinks.slice(0, 12)) {
      const res = await request.get(href);
      expect(res.status(), `Broken link check for ${href}`).toBeLessThan(400);
    }
  });
});
