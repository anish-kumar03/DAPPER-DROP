import { expect, test } from "@playwright/test";

test.describe("Phase 04 Passwordless Auth & Protected Route Verification", () => {
  test("redirects unauthenticated visitors away from private account and admin routes", async ({
    page,
  }) => {
    for (const privatePath of [
      "/account",
      "/account/saved",
      "/account/recent",
      "/account/activity",
      "/account/notifications",
      "/account/preferences",
      "/account/security",
      "/account/privacy",
      "/admin",
    ]) {
      await page.goto(privatePath);
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(
        page.getByRole("heading", { level: 1, name: /Sign in to Dapper Drop/i }),
      ).toBeVisible();
    }
  });

  test("toggles between Email OTP and Indian +91 Mobile OTP tabs with accessible validation", async ({
    page,
  }) => {
    await page.goto("/register");

    const emailTab = page.getByRole("tab", { name: /Email OTP/i });
    const mobileTab = page.getByRole("tab", { name: /Mobile \(\+91\)/i });

    await expect(emailTab).toHaveAttribute("aria-selected", "true");
    await expect(mobileTab).toHaveAttribute("aria-selected", "false");

    // Keyboard Right Arrow switches cleanly to Mobile (+91) tab
    await emailTab.focus();
    await emailTab.press("ArrowRight");
    await expect(mobileTab).toHaveAttribute("aria-selected", "true");

    await page.getByLabel(/Full name/i).fill("Aarav Sharma");
    await page.getByLabel(/Indian mobile number \(\+91\)/i).fill("12345");
    await page.getByRole("button", { name: /Send 6-Digit OTP/i }).click();

    await expect(
      page.getByRole("alert").getByText(/valid 10-digit Indian mobile number/i),
    ).toBeVisible();
  });

  test("renders /verify-otp with accessible feedback for expired or missing tokens", async ({
    page,
  }) => {
    await page.goto("/verify-otp?error=otp_invalid_or_expired");
    await expect(
      page.getByRole("alert").getByText(/verification link has expired/i),
    ).toBeVisible();
    await expect(page.getByLabel(/6-digit verification code/i)).toBeVisible();
  });
});
