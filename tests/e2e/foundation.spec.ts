import { expect, test } from "@playwright/test";

test.describe("Dapper Drop Phase 01 Foundation", () => {
  test("renders home page with accessible landmarks and core verticals", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Curated men's fashion, wardrobe essentials, footwear/i,
      }),
    ).toBeVisible();

    const departments = page.locator("#departments");
    await expect(departments.getByText("Men's Fashion", { exact: true })).toBeVisible();
    await expect(
      departments.getByText("Everyday Essentials", { exact: true }),
    ).toBeVisible();
    await expect(departments.getByText("Footwear", { exact: true })).toBeVisible();
    await expect(
      departments.getByText("Deal Discovery", { exact: true }),
    ).toBeVisible();
  });

  test("returns healthy JSON payload from /api/health", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as {
      ok: boolean;
      data: { status: string; service: string };
    };
    expect(payload.ok).toBe(true);
    expect(payload.data.status).toBe("ok");
    expect(payload.data.service).toBe("dapper-drop");
  });

  test("renders custom 404 page for unmatched routes", async ({ page }) => {
    const response = await page.goto("/this-route-does-not-exist-in-phase-01");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: /This page could not be found/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Return to Dapper Drop/i }),
    ).toHaveAttribute("href", "/");
  });
});
