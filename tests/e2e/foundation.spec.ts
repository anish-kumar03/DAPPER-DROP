import { expect, test } from "@playwright/test";

test.describe("Dapper Drop Foundation & Homepage", () => {
  test("renders branded homepage sections with tagline and editorial artwork", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Style Drops\. Smarter Finds\./i,
      }),
    ).toBeVisible();

    await expect(page.getByRole("heading", { name: "Shop by category" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Today's Best Deals" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Trending Shirts" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Budget collections" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Editorial style collections" }),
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
    const response = await page.goto("/this-route-does-not-exist-in-phase-02");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: /This page could not be found/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Return to Dapper Drop/i }),
    ).toHaveAttribute("href", "/");
  });
});
