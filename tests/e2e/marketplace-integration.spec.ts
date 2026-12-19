import { expect, test } from "@playwright/test";

test.describe("Phase 06 Marketplace Integration & Outbound Redirect /go/[offerId]", () => {
  test("redirects unauthenticated visitors away from /admin/integrations and blocks /api/admin/integrations", async ({
    page,
    request,
  }) => {
    await page.goto("/admin/integrations");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Sign in to Dapper Drop/i }),
    ).toBeVisible();

    const getRes = await request.get("/api/admin/integrations");
    expect(getRes.status()).toBe(401);

    const postRes = await request.post("/api/admin/integrations", {
      data: { mode: "DOTD_FEED" },
    });
    expect(postRes.status()).toBe(401);
  });

  test("handles malformed or missing /go/[offerId] redirects gracefully without open redirect or 500", async ({
    page,
    request,
  }) => {
    const invalidRes = await page.goto("/go/not-a-valid-uuid");
    expect(invalidRes?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: /Offer Not Found/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Browse Active Deals/i }),
    ).toBeVisible();

    const healthPayload = (await (await request.get("/api/health")).json()) as {
      data: { capabilities: { supabaseConfigured: boolean } };
    };
    const expectedStatus = healthPayload.data.capabilities.supabaseConfigured
      ? 404
      : 503;

    const missingRes = await page.goto("/go/00000000-0000-4000-8000-000000000999");
    expect(missingRes?.status()).toBe(expectedStatus);
    expect(missingRes?.headers()["location"]).toBeUndefined();
    await expect(
      page.getByRole("link", { name: /Browse Active Deals/i }),
    ).toBeVisible();
  });
});
