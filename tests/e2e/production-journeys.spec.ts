import { expect, test } from "@playwright/test";
import { waitForStreamingSettled } from "./helpers/streaming";

test.describe("Phase 11 Critical Journeys, Security Headers & Accessibility Audit", () => {
  test("verifies hardened HTTP security headers and CSRF/admin boundaries", async ({
    page,
    request,
  }) => {
    const homeRes = await page.goto("/");
    expect(homeRes?.status()).toBe(200);
    const headers = homeRes?.headers() ?? {};

    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["x-permitted-cross-domain-policies"]).toBe("none");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()["x-robots-tag"]).toContain("noindex");
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      data: { capabilities: { monitoringConfigured: boolean } };
    };
    expect(healthJson.ok).toBe(true);
    expect(typeof healthJson.data.capabilities.monitoringConfigured).toBe("boolean");

    // Cross-origin mutating requests are blocked fail-closed with 403
    const csrfAttempt = await request.post("/api/catalog/views", {
      headers: {
        Origin: "https://attacker.example",
        "Sec-Fetch-Site": "cross-site",
      },
      data: { productId: "dd-fix-001" },
    });
    expect(csrfAttempt.status()).toBe(403);
  });

  test("Journey A: Homepage -> Category -> Product -> Partner Purchase CTA & Disclosure", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await page.getByRole("button", { name: /^Clothing$/i }).click();
    await page
      .getByRole("link", { name: /^Shirts$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/men\/clothing\/shirts/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Shirts/i }),
    ).toBeVisible();

    await page
      .getByRole("link", {
        name: "Brushed Cotton Oxford Button-Down Shirt",
        exact: true,
      })
      .locator("visible=true")
      .first()
      .click();
    await expect(page).toHaveURL(/\/product\/brushed-oxford-button-down-sky-blue/);
    await waitForStreamingSettled(page);
    const main = page.locator("#main-content");
    await expect(
      main.getByText(/Affiliate & External Purchase Disclosure/i),
    ).toBeVisible();
    await expect(
      main.getByRole("heading", { level: 2, name: /Available Marketplace Offers/i }),
    ).toBeVisible();

    const partnerCta = page
      .getByRole("link", { name: /Buy on Flipkart|Buy on Partner Store/i })
      .first();
    await expect(partnerCta).toBeVisible();
    await expect(partnerCta).toHaveAttribute("rel", /sponsored|nofollow/);
  });

  test("Journey B: Homepage -> Search -> Filter -> Product Comparison", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const searchInput = page
      .getByRole("searchbox", { name: /Search products, brands, or categories/i })
      .first();
    await searchInput.fill("Oxford");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=Oxford/);

    await page.getByRole("combobox", { name: /Sort products/i }).click();
    await page.getByRole("option", { name: /Price: Low to High/i }).click();
    await expect(page).toHaveURL(/sort=price_asc/);

    const compareLink = page.getByRole("link", { name: /Compare/i }).first();
    await expect(compareLink).toBeVisible();
    await compareLink.click();
    await expect(page).toHaveURL(/\/compare/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Compare Deals/i }),
    ).toBeVisible();
  });

  test("Journey C, D & E Boundaries: Register -> OTP validation -> Save Deal -> Account & Admin Fail-Closed Gates", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Journey C: Register validation, OTP verification view, Save Deal, protected Account redirect
    await page.goto("/register");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Create your Dapper Drop account/i,
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Send 6-Digit OTP/i }).click();
    await expect(
      page.getByRole("alert").getByText(/Invalid email address|valid/i),
    ).toBeVisible();

    await page.goto("/deals");
    await page
      .getByRole("button", { name: /Save Deal/i })
      .first()
      .click();
    await page.goto("/saved");
    await expect(page.getByText(/You have 1 saved fixture drop/i)).toBeVisible();

    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount/);

    // Journey D & E boundaries: Admin CMS product publishing & marketplace sync reject unauthenticated access
    await page.goto("/admin/products/new");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fproducts%2Fnew/);
    await page.goto("/admin/integrations");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fintegrations/);

    const adminPostRes = await request.post("/api/admin/products", {
      data: { title: "Unauthorized Test Item" },
    });
    expect([401, 403]).toContain(adminPostRes.status());

    const syncPostRes = await request.post("/api/admin/integrations", {
      data: { action: "RUN_MOCK_SYNC" },
    });
    expect([401, 403]).toContain(syncPostRes.status());
  });

  test("audits semantic landmarks, heading hierarchy, labels, image alts, and keyboard focus across key routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const routesToAudit = [
      "/",
      "/men/clothing",
      "/product/brushed-oxford-button-down-sky-blue",
      "/search?q=shirt",
      "/compare",
      "/login",
      "/cookies",
    ];

    for (const vp of [
      { width: 1280, height: 800 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of routesToAudit) {
        await page.goto(route);
        await waitForStreamingSettled(page);
        await expect(page.locator("main h1")).toBeVisible();

        const audit = await page.evaluate(() => {
          const header = document.querySelector("header");
          const nav = document.querySelector("nav");
          const main = document.querySelector("main#main-content");
          const footer = document.querySelector("footer");
          const hiddenStreamDivs = document.querySelectorAll(
            'div[hidden][id^="S:"]',
          ).length;
          const h1Count = document.querySelectorAll("h1").length;

          const headings = Array.from(
            document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
          ).map((el) => Number(el.tagName.slice(1)));

          let skippedHeading = false;
          for (let i = 1; i < headings.length; i += 1) {
            const prev = headings[i - 1] ?? 1;
            const curr = headings[i] ?? 1;
            if (curr > prev + 1) {
              skippedHeading = true;
              break;
            }
          }

          const imgsMissingAlt = Array.from(document.querySelectorAll("img")).filter(
            (img) => !img.hasAttribute("alt"),
          ).length;

          const overflowPx = document.documentElement.scrollWidth - window.innerWidth;

          return {
            hasLandmarks: Boolean(header && nav && main && footer),
            hiddenStreamDivs,
            h1Count,
            skippedHeading,
            imgsMissingAlt,
            overflowPx,
          };
        });

        expect(
          audit.hasLandmarks,
          `Missing landmarks on ${route} (${vp.width}px)`,
        ).toBe(true);
        expect(
          audit.hiddenStreamDivs,
          `Unsettled streaming SSR buffers on ${route} (${vp.width}px)`,
        ).toBe(0);
        expect(audit.h1Count, `Expected 1 <h1> on ${route}`).toBe(1);
        expect(audit.skippedHeading, `Skipped heading hierarchy on ${route}`).toBe(
          false,
        );
        expect(audit.imgsMissingAlt, `Image missing alt attribute on ${route}`).toBe(0);
        expect(
          audit.overflowPx,
          `Horizontal overflow on ${route} (${vp.width}px)`,
        ).toBeLessThanOrEqual(0);
      }
    }

    // Verify skip link works with Tab and Escape dismisses product gallery dialog
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/product/brushed-oxford-button-down-sky-blue");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: /Skip to main content/i });
    await expect(skipLink).toBeFocused();

    await page
      .getByRole("button", {
        name: /Inspect enlarged gallery for Brushed Cotton Oxford Button-Down Shirt/i,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
