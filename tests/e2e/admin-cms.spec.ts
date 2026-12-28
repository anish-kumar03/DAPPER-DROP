import { expect, test } from "@playwright/test";

const ADMIN_ROUTES = [
  "/admin",
  "/admin/products",
  "/admin/products/new",
  "/admin/categories",
  "/admin/brands",
  "/admin/homepage",
  "/admin/analytics",
  "/admin/audit-logs",
  "/admin/users",
] as const;

const ADMIN_API_ROUTES = [
  "/api/admin/overview",
  "/api/admin/products",
  "/api/admin/categories",
  "/api/admin/brands",
  "/api/admin/homepage",
  "/api/admin/analytics",
  "/api/admin/audit-logs",
  "/api/admin/users",
] as const;

test.describe("Phase 05 Private Admin CMS Boundary & Security Contracts", () => {
  for (const adminPath of ADMIN_ROUTES) {
    test(`redirects unauthenticated browsers away from ${adminPath}`, async ({
      page,
    }) => {
      await page.goto(adminPath);
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(
        page.getByRole("heading", { level: 1, name: /Sign in to Dapper Drop/i }),
      ).toBeVisible();
    });
  }

  test("rejects unauthenticated requests fail-closed with 401 across all /api/admin/* endpoints", async ({
    request,
  }) => {
    for (const endpoint of ADMIN_API_ROUTES) {
      const response = await request.get(endpoint);
      expect(response.status()).toBe(401);
    }

    const postProductRes = await request.post("/api/admin/products", {
      data: { title: "Unauthorized Insert" },
    });
    expect(postProductRes.status()).toBe(401);

    const uploadRes = await request.post("/api/admin/media/upload", {
      data: {},
    });
    expect(uploadRes.status()).toBe(401);
  });

  test("preserves mobile responsive layout without horizontal overflow on auth redirect target", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/admin/products/new");
    await expect(page).toHaveURL(/\/login\?next=/);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});
