import type { Page } from "@playwright/test";

/**
 * Waits until React/Next.js finishes swapping all hidden streaming SSR Suspense
 * buffer nodes (`<div hidden id="S:...">`) into the live document tree so DOM
 * and accessibility assertions inspect the settled final markup.
 */
export async function waitForStreamingSettled(
  page: Page,
  timeout = 15_000,
): Promise<void> {
  await page.waitForFunction(
    () => document.querySelectorAll('div[hidden][id^="S:"]').length === 0,
    undefined,
    { timeout },
  );
}
