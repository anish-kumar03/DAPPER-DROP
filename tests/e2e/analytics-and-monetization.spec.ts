import { expect, test } from "@playwright/test";
import { waitForStreamingSettled } from "./helpers/streaming";

test.describe("Phase 10 Analytics Consent, Affiliate Disclosure, Monetization & Compliance", () => {
  test("blocks GA4/AdSense before consent, persists user choices via banner and /cookies, and protects admin routes", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto("/");
    const banner = page.getByRole("complementary", {
      name: /Privacy & analytics preferences|Privacy and cookie consent/i,
    });
    await expect(banner).toBeVisible();

    // Verify no tracking scripts load prior to explicit opt-in
    const gaScriptsBefore = await page
      .locator('script[src*="googletagmanager.com"]')
      .count();
    const adsenseScriptsBefore = await page
      .locator('script[src*="pagead2.googlesyndication.com"]')
      .count();
    expect(gaScriptsBefore).toBe(0);
    expect(adsenseScriptsBefore).toBe(0);

    // Essential Only dismisses consent bar and keeps advertising/analytics denied
    await page.getByRole("button", { name: /^Essential Only$/i }).click();
    await expect(banner).toBeHidden();

    await page.reload();
    await expect(
      page.getByRole("complementary", {
        name: /Privacy & analytics preferences|Privacy and cookie consent/i,
      }),
    ).toBeHidden();

    // Interactive consent center on /cookies persists changes cleanly
    await page.goto("/cookies");
    await expect(
      page.getByRole("heading", { level: 1, name: /Cookie & Consent Information/i }),
    ).toBeVisible();
    await page
      .locator("#main-content")
      .getByRole("button", { name: /Accept All/i })
      .click();
    await expect(page.getByText(/Consent preferences saved/i)).toBeVisible();

    // Admin monetization & analytics endpoints fail closed for anonymous requests
    const apiMonRes = await request.get("/api/admin/monetization");
    expect([401, 403]).toContain(apiMonRes.status());

    await page.goto("/admin/monetization");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fmonetization/);
  });

  test("renders affiliate disclosure on product detail & public legal/trust routes cleanly with zero overflow or ads on auth", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/product/brushed-oxford-button-down-sky-blue");
    await waitForStreamingSettled(page);
    const main = page.locator("#main-content");
    await expect(
      main.getByText(/Affiliate & External Purchase Disclosure/i),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: /Read Affiliate Disclosure/i }),
    ).toBeVisible();

    // Auth routes never contain AdSense placements
    for (const authPath of ["/login", "/register"]) {
      await page.goto(authPath);
      expect(await page.locator("ins.adsbygoogle").count()).toBe(0);
    }

    // Check all 5 compliance pages on mobile viewport for clean H1 and zero overflow
    await page.setViewportSize({ width: 360, height: 800 });
    const complianceRoutes = [
      { path: "/affiliate-disclosure", heading: /Affiliate Disclosure/i },
      { path: "/privacy", heading: /Privacy Policy/i },
      { path: "/terms", heading: /Terms of Use/i },
      { path: "/cookies", heading: /Cookie & Consent Information/i },
      { path: "/contact", heading: /Contact & Grievance Information/i },
    ];

    for (const route of complianceRoutes) {
      const res = await page.goto(route.path);
      expect(res?.status()).toBe(200);
      await expect(
        page.getByRole("heading", { level: 1, name: route.heading }),
      ).toBeVisible();
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    }
  });
});
