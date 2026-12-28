import { expect, test } from "@playwright/test";
import { waitForStreamingSettled } from "./helpers/streaming";

test.describe("Phase 08 Deal Automation, Lifecycle & Notification Opt-Out", () => {
  test("fails closed on unauthenticated cron endpoints and admin automation UI/API", async ({
    page,
    request,
  }) => {
    for (const cronPath of [
      "/api/cron/sync",
      "/api/cron/lifecycle",
      "/api/cron/notifications",
    ]) {
      const res = await request.post(cronPath, {
        data: {},
      });
      expect(res.status()).toBe(401);
    }

    const adminApiRes = await request.get("/api/admin/automation");
    expect([401, 403]).toContain(adminApiRes.status());

    await page.goto("/admin/automation");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fautomation/);
  });

  test("renders honest price history window disclaimers and handles unsubscribe tokens gracefully", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Price History ledger shows explicit disclosure avoiding unverified all-time lows
    await page.goto("/history");
    await expect(
      page.getByRole("heading", { level: 1, name: /Price History/i }),
    ).toBeVisible();
    await expect(page.getByText(/never fabricates missing points/i)).toBeVisible();

    // Product detail price history panel shows coverage summary & conservative disclaimer
    await page.goto("/product/brushed-oxford-button-down-sky-blue");
    await waitForStreamingSettled(page);
    const main = page.locator("#main-content");
    await expect(
      main.getByRole("heading", { level: 2, name: /Recorded Price History/i }),
    ).toBeVisible();
    await expect(
      main.getByText(/observations recorded|price observations recorded/i),
    ).toBeVisible();

    // Public unsubscribe landing page rejects missing/invalid token safely without leaking stack traces
    await page.goto("/notifications/unsubscribe?token=invalid-token-value");
    await expect(
      page.getByRole("heading", { level: 1, name: /Unable to Process Unsubscribe/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Manage All Alert Settings/i }),
    ).toBeVisible();
  });
});
