// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { classifyDealLabels } from "@/features/deals/utils/deal-classification";
import {
  DEFAULT_STALE_AFTER_HOURS,
  evaluateDealPriceTransition,
  resolveEffectiveOfferLifecycle,
} from "@/features/deals/utils/deal-lifecycle";
import {
  MIN_COVERAGE_DAYS_FOR_WINDOW_LOW,
  MIN_OBSERVATIONS_FOR_WINDOW_LOW,
  summarizePriceHistory,
} from "@/features/deals/utils/price-history-analysis";
import { extractCronIdempotencyKey, verifyCronAuthorization } from "@/lib/auth/cron";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { recordStockObservationSchema } from "@/lib/validation/database.schema";
import { resolveNextStockTransition } from "@/services/offer-pricing.service";
import { renderDealNotificationTemplate } from "@/services/notification-templates";
import { calculateExponentialBackoffMs, withRetry } from "@/services/retry.service";
import {
  createUnsubscribeToken,
  verifyUnsubscribeToken,
} from "@/services/unsubscribe-token.service";
import { ConfigurationError, UnauthorizedError, ValidationError } from "@/utils/errors";

const mockAutomationRepo = vi.hoisted(() => ({
  listSavedProductRecipientsDb: vi.fn(),
  listNewDealOptInRecipientsDb: vi.fn(),
  enqueueNotificationDb: vi.fn(),
  listActivePushSubscriptionsForUserDb: vi.fn(),
  listPendingEmailNotificationsDb: vi.fn(),
  updateNotificationDeliveryStatusDb: vi.fn(),
}));

vi.mock("@/repositories", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/repositories")>();
  return {
    ...actual,
    automationRepository: {
      ...actual.automationRepository,
      ...mockAutomationRepo,
    },
  };
});

import {
  dispatchQueuedEmailNotifications,
  isHourWithinQuietHours,
  isRecipientOptedInForDealNotification,
  queueVerifiedDealNotifications,
} from "@/services/notification-dispatch.service";

const MOCK_CLIENT = {} as AppSupabaseClient;
const ORIGINAL_ENV = { ...process.env };

describe("Phase 08 Deal Lifecycle, Price/Stock Semantics, Classification & Reliability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SITE_URL = "https://dapperdrop.online";
    process.env.AUTH_CHALLENGE_SECRET =
      "test-secret-for-unsubscribe-hmac-signing-32chars";
    process.env.CRON_SECRET = "test-cron-secret-value-at-least-32-characters";
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("Offer freshness & lifecycle evaluation", () => {
    const fixedNow = Date.parse("2026-12-18T12:00:00.000Z");

    it("keeps verified fresh ACTIVE offer in_stock", () => {
      const result = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "ACTIVE",
          isActive: true,
          stockStatus: "in_stock",
          lastCheckedAt: "2026-12-18T10:00:00.000Z",
          verifiedUntil: "2026-12-19T10:00:00.000Z",
          staleAfterHours: DEFAULT_STALE_AFTER_HOURS,
        },
        fixedNow,
      );

      expect(result.effectiveLifecycle).toBe("ACTIVE");
      expect(result.isVerifiedFresh).toBe(true);
      expect(result.isStale).toBe(false);
      expect(result.effectiveStockStatus).toBe("in_stock");
    });

    it("downgrades stale offers past verifiedUntil or staleAfterHours to NEEDS_VERIFICATION and UNKNOWN stock", () => {
      const pastVerifiedUntil = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "ACTIVE",
          isActive: true,
          stockStatus: "in_stock",
          lastCheckedAt: "2026-12-18T10:00:00.000Z",
          verifiedUntil: "2026-12-18T11:30:00.000Z",
        },
        fixedNow,
      );
      expect(pastVerifiedUntil.effectiveLifecycle).toBe("NEEDS_VERIFICATION");
      expect(pastVerifiedUntil.isVerifiedFresh).toBe(false);
      expect(pastVerifiedUntil.isStale).toBe(true);
      expect(pastVerifiedUntil.effectiveStockStatus).toBe("unknown");

      const pastWindow = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "ACTIVE",
          isActive: true,
          stockStatus: "in_stock",
          lastCheckedAt: "2026-12-17T06:00:00.000Z",
          staleAfterHours: 24,
        },
        fixedNow,
      );
      expect(pastWindow.effectiveLifecycle).toBe("NEEDS_VERIFICATION");
      expect(pastWindow.isStale).toBe(true);
      expect(pastWindow.effectiveStockStatus).toBe("unknown");
    });

    it("transitions expired and paused offers honestly without showing IN_STOCK", () => {
      const expired = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "ACTIVE",
          isActive: true,
          stockStatus: "in_stock",
          offerExpiry: "2026-12-18T11:00:00.000Z",
        },
        fixedNow,
      );
      expect(expired.effectiveLifecycle).toBe("EXPIRED");
      expect(expired.isVerifiedFresh).toBe(false);
      expect(expired.effectiveStockStatus).toBe("unknown");

      const paused = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "PAUSED",
          isActive: true,
          stockStatus: "in_stock",
        },
        fixedNow,
      );
      expect(paused.effectiveLifecycle).toBe("PAUSED");
      expect(paused.effectiveStockStatus).toBe("unknown");

      const unavailable = resolveEffectiveOfferLifecycle(
        {
          dealStatus: "UNAVAILABLE",
          isActive: true,
          stockStatus: "out_of_stock",
        },
        fixedNow,
      );
      expect(unavailable.effectiveLifecycle).toBe("UNAVAILABLE");
      expect(unavailable.effectiveStockStatus).toBe("out_of_stock");
    });
  });

  describe("Price transitions & stock failure safety", () => {
    it("detects initial, price drop, price increase, MRP change, and suppresses unchanged duplicates", () => {
      expect(
        evaluateDealPriceTransition({
          previousSellingDecimal: null,
          previousMrpDecimal: null,
          nextSellingDecimal: 1499,
          nextMrpDecimal: 2999,
        }),
      ).toMatchObject({
        shouldRecordHistory: true,
        changeType: "INITIAL",
        dealEventType: null,
      });

      expect(
        evaluateDealPriceTransition({
          previousSellingDecimal: 1999,
          previousMrpDecimal: 2999,
          nextSellingDecimal: 1499,
          nextMrpDecimal: 2999,
        }),
      ).toMatchObject({
        shouldRecordHistory: true,
        changeType: "PRICE_DROP",
        dealEventType: "PRICE_DROP",
      });

      expect(
        evaluateDealPriceTransition({
          previousSellingDecimal: 1499,
          previousMrpDecimal: 2999,
          nextSellingDecimal: 1799,
          nextMrpDecimal: 2999,
        }),
      ).toMatchObject({
        shouldRecordHistory: true,
        changeType: "PRICE_INCREASE",
        dealEventType: "PRICE_INCREASE",
      });

      expect(
        evaluateDealPriceTransition({
          previousSellingDecimal: 1499,
          previousMrpDecimal: 2499,
          nextSellingDecimal: 1499,
          nextMrpDecimal: 2999,
        }),
      ).toMatchObject({
        shouldRecordHistory: true,
        changeType: "MRP_CHANGE",
        dealEventType: null,
      });

      // Exact re-sync must NOT write duplicate price_history row
      expect(
        evaluateDealPriceTransition({
          previousSellingDecimal: 1499,
          previousMrpDecimal: 2999,
          nextSellingDecimal: 1499.0,
          nextMrpDecimal: 2999.0,
        }),
      ).toMatchObject({
        shouldRecordHistory: false,
        changeType: "NO_CHANGE",
      });
    });

    it("never marks failed API checks as OUT_OF_STOCK and detects back-in-stock recovery", () => {
      const failedCheck = resolveNextStockTransition({
        previousStatus: "IN_STOCK",
        apiCheckSucceeded: false,
        reportedStatus: "OUT_OF_STOCK",
      });
      expect(failedCheck.newStatus).toBe("UNKNOWN");
      expect(failedCheck.apiCheckSucceeded).toBe(false);

      const schemaRejection = recordStockObservationSchema.safeParse({
        offerId: "50000000-0000-4000-8000-000000000001",
        productId: "40000000-0000-4000-8000-000000000001",
        marketplaceId: "30000000-0000-4000-8000-000000000001",
        previousStatus: "IN_STOCK",
        newStatus: "OUT_OF_STOCK",
        sourceReference: "sync:test",
        apiCheckSucceeded: false,
      });
      expect(schemaRejection.success).toBe(false);

      const backInStock = resolveNextStockTransition({
        previousStatus: "OUT_OF_STOCK",
        apiCheckSucceeded: true,
        reportedStatus: "IN_STOCK",
      });
      expect(backInStock.newStatus).toBe("IN_STOCK");
      expect(
        backInStock.previousStatus === "OUT_OF_STOCK" &&
          backInStock.newStatus === "IN_STOCK",
      ).toBe(true);
    });
  });

  describe("Deal classification & Price History window analysis", () => {
    it("applies verified classification badges conservatively and omits fixture/stale promotions", () => {
      expect(
        classifyDealLabels({
          isFixture: true,
          stockStatus: "in_stock",
          salePriceMinor: 129_900,
          discountPercent: 50,
          editorialLabels: ["BEST_DEAL"],
        }),
      ).toEqual([]);

      // Stale offer must not keep Price Drop, Best Deal, or Budget Pick labels
      expect(
        classifyDealLabels({
          isFixture: false,
          dealStatus: "NEEDS_VERIFICATION",
          isVerifiedFresh: false,
          stockStatus: "unknown",
          salePriceMinor: 129_900,
          discountPercent: 50,
          hasRecentPriceDrop: true,
          editorialLabels: [],
        }),
      ).toEqual([]);

      const nowMs = Date.parse("2026-12-18T12:00:00.000Z");
      const labels = classifyDealLabels(
        {
          isFixture: false,
          dealStatus: "ACTIVE",
          isVerifiedFresh: true,
          stockStatus: "in_stock",
          salePriceMinor: 149_900,
          discountPercent: 42,
          featuredStatus: "TRENDING",
          editorialLabels: ["EDITORS_PICK"],
          hasRecentPriceDrop: true,
          publishedAt: "2026-12-15T10:00:00.000Z",
          offerExpiry: "2026-12-19T10:00:00.000Z",
        },
        nowMs,
      );
      expect(labels).toEqual([
        "Editor's Pick",
        "Best Deal",
        "Trending",
        "Price Drop",
        "Budget Pick",
        "New Arrival",
        "Limited Offer",
      ]);
    });

    it("refuses unsubstantiated window-low claims when tracking span is short", () => {
      const shortSpan = summarizePriceHistory(
        [
          {
            previousPriceMinor: 249_900,
            newPriceMinor: 199_900,
            observedAt: "2026-12-17T08:00:00.000Z",
          },
          {
            previousPriceMinor: 199_900,
            newPriceMinor: 169_900,
            observedAt: "2026-12-18T08:00:00.000Z",
          },
        ],
        169_900,
        "INR",
      );
      expect(shortSpan.hasSufficientHistoryForWindowLow).toBe(false);
      expect(shortSpan.isLowestInTrackedWindow).toBe(false);
      expect(shortSpan.windowLowDisclaimer).toContain("Insufficient tracking span");

      const points = Array.from(
        { length: MIN_OBSERVATIONS_FOR_WINDOW_LOW },
        (_, i) => ({
          previousPriceMinor: 249_900,
          newPriceMinor: i === MIN_OBSERVATIONS_FOR_WINDOW_LOW - 1 ? 129_900 : 189_900,
          observedAt: new Date(
            Date.parse("2026-11-25T00:00:00.000Z") + i * 5 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        }),
      );
      const deepSpan = summarizePriceHistory(points, 129_900, "INR");
      expect(deepSpan.coverageDays).toBeGreaterThanOrEqual(
        MIN_COVERAGE_DAYS_FOR_WINDOW_LOW,
      );
      expect(deepSpan.hasSufficientHistoryForWindowLow).toBe(true);
      expect(deepSpan.isLowestInTrackedWindow).toBe(true);
      expect(deepSpan.windowLowDisclaimer).toContain("Matches lowest price");
    });
  });

  describe("Retry policy & Cron auth", () => {
    it("retries transient failures with exponential backoff and enforces timeout bounds", async () => {
      const delays: number[] = [];
      let callCount = 0;
      const result = await withRetry(
        async () => {
          callCount++;
          if (callCount < 3) {
            throw new Error("Transient 503");
          }
          return "recovered";
        },
        {
          maxAttempts: 4,
          baseDelayMs: 50,
          maxDelayMs: 400,
          jitterRatio: 0,
          sleepImpl: async (ms) => {
            delays.push(ms);
          },
        },
      );
      expect(result).toEqual({ value: "recovered", attempts: 3 });
      expect(delays).toEqual([50, 100]);

      expect(
        calculateExponentialBackoffMs({
          attempt: 3,
          baseDelayMs: 100,
          maxDelayMs: 500,
          jitterRatio: 0,
        }),
      ).toBe(400);

      await expect(
        withRetry(
          async () =>
            new Promise((resolve) => {
              setTimeout(() => resolve("too-late"), 200);
            }),
          {
            maxAttempts: 1,
            timeoutMs: 50,
          },
        ),
      ).rejects.toThrow("Operation timed out");
    });

    it("fails closed on missing/invalid/unconfigured CRON_SECRET headers", () => {
      expect(() =>
        verifyCronAuthorization(
          new Request("http://localhost:3000/api/cron/sync", { method: "POST" }),
        ),
      ).toThrow(UnauthorizedError);

      expect(() =>
        verifyCronAuthorization(
          new Request("http://localhost:3000/api/cron/sync", {
            method: "POST",
            headers: { authorization: "Bearer wrong-token" },
          }),
        ),
      ).toThrow(UnauthorizedError);

      expect(() =>
        verifyCronAuthorization(
          new Request("http://localhost:3000/api/cron/sync", {
            method: "POST",
            headers: {
              authorization: `Bearer ${process.env.CRON_SECRET}`,
            },
          }),
        ),
      ).not.toThrow();

      process.env.CRON_SECRET = "too-short";
      expect(() =>
        verifyCronAuthorization(
          new Request("http://localhost:3000/api/cron/sync", {
            method: "POST",
            headers: { authorization: "Bearer too-short" },
          }),
        ),
      ).toThrow(ConfigurationError);

      expect(
        extractCronIdempotencyKey(
          new Request("http://localhost:3000/api/cron/sync", {
            headers: { "x-idempotency-key": "daily-run-01" },
          }),
        ),
      ).toBe("daily-run-01");
    });
  });

  describe("Notification templates, opt-out gating, HMAC unsubscribe & dispatch", () => {
    it("round-trips HMAC unsubscribe tokens and rejects tampering", () => {
      const userId = "90000000-0000-4000-8000-000000000099";
      const token = createUnsubscribeToken({
        userId,
        notificationType: "PRICE_DROP_ALERT",
      });
      expect(verifyUnsubscribeToken(token)).toEqual({
        userId,
        type: "PRICE_DROP_ALERT",
      });

      const [payloadPart, sigPart] = token.split(".");
      const tampered = `${payloadPart}x.${sigPart}`;
      expect(() => verifyUnsubscribeToken(tampered)).toThrow(ValidationError);
    });

    it("renders all 5 deal notification types with outbound /go links and unsubscribe controls", () => {
      const types = [
        "PRICE_DROP_ALERT",
        "BACK_IN_STOCK",
        "NEW_DEAL_ALERT",
        "SAVED_PRODUCT_UPDATE",
        "DEAL_EXPIRY_REMINDER",
      ] as const;

      for (const type of types) {
        const rendered = renderDealNotificationTemplate({
          type,
          productTitle: "Linen Camp Collar Shirt",
          productSlug: "linen-camp-shirt",
          brandName: "Northloom",
          marketplaceName: "Flipkart",
          offerId: "50000000-0000-4000-8000-000000000001",
          previousPriceMinor: 249_900,
          currentPriceMinor: 149_900,
          mrpMinor: 299_900,
          discountPercent: 50,
          currency: "INR",
          verifiedAtIso: "2026-12-18T10:00:00.000Z",
          offerExpiryIso: "2026-12-19T18:00:00.000Z",
          siteUrl: "https://dapperdrop.online",
          unsubscribeUrl:
            "https://dapperdrop.online/notifications/unsubscribe?token=abc",
        });

        expect(rendered.subject.length).toBeGreaterThan(8);
        expect(rendered.htmlBody).toContain(
          "https://dapperdrop.online/go/50000000-0000-4000-8000-000000000001",
        );
        expect(rendered.htmlBody).toContain("notifications/unsubscribe");
      }
    });

    it("enforces opt-in flags, unsubscribedAll, discount floors, and wrap-around quiet hours", () => {
      const baseCandidate = {
        userId: "90000000-0000-4000-8000-000000000011",
        fullName: "Verified Shopper",
        email: "shopper@dapperdrop.test",
        emailAlertsEnabled: true,
        smsAlertsEnabled: false,
        priceDropAlerts: true,
        backInStockAlerts: true,
        newDealAlerts: true,
        savedProductUpdates: true,
        dealExpiryReminders: true,
        pushAlertsEnabled: false,
        unsubscribedAll: false,
        minDiscountPercent: 20,
        quietHoursStart: 22,
        quietHoursEnd: 7,
      };

      expect(isHourWithinQuietHours(23, 22, 7)).toBe(true);
      expect(isHourWithinQuietHours(4, 22, 7)).toBe(true);
      expect(isHourWithinQuietHours(14, 22, 7)).toBe(false);

      expect(
        isRecipientOptedInForDealNotification({
          recipient: baseCandidate,
          type: "PRICE_DROP_ALERT",
          discountPercent: 35,
          nowUtcHour: 14,
        }),
      ).toBe(true);

      expect(
        isRecipientOptedInForDealNotification({
          recipient: { ...baseCandidate, unsubscribedAll: true },
          type: "PRICE_DROP_ALERT",
          discountPercent: 35,
          nowUtcHour: 14,
        }),
      ).toBe(false);

      expect(
        isRecipientOptedInForDealNotification({
          recipient: { ...baseCandidate, backInStockAlerts: false },
          type: "BACK_IN_STOCK",
          discountPercent: 10,
          nowUtcHour: 14,
        }),
      ).toBe(false);

      expect(
        isRecipientOptedInForDealNotification({
          recipient: baseCandidate,
          type: "PRICE_DROP_ALERT",
          discountPercent: 10,
          nowUtcHour: 14,
        }),
      ).toBe(false);
    });

    it("refuses to queue deal notifications for unverified/stale, draft, or demo offers", async () => {
      const staleRes = await queueVerifiedDealNotifications(MOCK_CLIENT, {
        type: "PRICE_DROP_ALERT",
        productId: "40000000-0000-4000-8000-000000000001",
        productSlug: "stale-shirt",
        productTitle: "Stale Shirt",
        brandName: "Northloom",
        publishingStatus: "PUBLISHED",
        isDemo: false,
        offerId: "50000000-0000-4000-8000-000000000001",
        marketplaceName: "Flipkart",
        dealStatus: "NEEDS_VERIFICATION",
        isActiveOffer: true,
        stockStatus: "unknown",
        lastCheckedAt: "2026-12-10T00:00:00.000Z",
        currentPriceMinor: 149_900,
        discountPercent: 40,
        currency: "INR",
      });
      expect(staleRes.skippedReason).toBe("UNVERIFIED_OR_STALE_DEAL");
      expect(mockAutomationRepo.listSavedProductRecipientsDb).not.toHaveBeenCalled();

      const demoRes = await queueVerifiedDealNotifications(MOCK_CLIENT, {
        type: "NEW_DEAL_ALERT",
        productId: "40000000-0000-4000-8000-000000000001",
        productSlug: "demo-shirt",
        productTitle: "Demo Shirt",
        brandName: "Northloom",
        publishingStatus: "PUBLISHED",
        isDemo: true,
        offerId: "50000000-0000-4000-8000-000000000001",
        marketplaceName: "Flipkart",
        dealStatus: "ACTIVE",
        isActiveOffer: true,
        stockStatus: "in_stock",
        lastCheckedAt: new Date().toISOString(),
        currentPriceMinor: 149_900,
        discountPercent: 40,
        currency: "INR",
      });
      expect(demoRes.skippedReason).toBe("UNPUBLISHED_OR_DEMO_PRODUCT");
    });

    it("tracks SMTP send success & retry failure metadata during email dispatch", async () => {
      mockAutomationRepo.listPendingEmailNotificationsDb.mockResolvedValue([
        {
          id: "80000000-0000-4000-8000-000000000001",
          recipient_address: "ok@dapperdrop.test",
          title: "Price Drop: Linen Shirt",
          body: "Verified cut to ₹1,499",
          metadata: {
            htmlBody: "<p>Price Drop</p>",
            unsubscribeUrl:
              "https://dapperdrop.online/notifications/unsubscribe?token=ok",
          },
          attempt_count: 0,
          max_attempts: 3,
        },
        {
          id: "80000000-0000-4000-8000-000000000002",
          recipient_address: "fail@dapperdrop.test",
          title: "Back in Stock",
          body: "Available now",
          metadata: {},
          attempt_count: 1,
          max_attempts: 3,
        },
      ]);
      mockAutomationRepo.updateNotificationDeliveryStatusDb.mockResolvedValue({});

      const summary = await dispatchQueuedEmailNotifications(MOCK_CLIENT, {
        emailProviderOverride: {
          transportId: "test-smtp",
          isConfigured: () => true,
          sendMail: async (msg) => {
            if (msg.to.startsWith("fail")) {
              throw new Error("SMTP 451 temporary error");
            }
            return { messageId: `msg-${msg.to}` };
          },
        },
      });

      expect(summary).toEqual({
        attempted: 2,
        sent: 1,
        failed: 1,
        deferredUnconfigured: 0,
      });
      expect(
        mockAutomationRepo.updateNotificationDeliveryStatusDb,
      ).toHaveBeenCalledWith(
        MOCK_CLIENT,
        expect.objectContaining({
          notificationId: "80000000-0000-4000-8000-000000000001",
          status: "SENT",
          attemptCount: 1,
        }),
      );
      expect(
        mockAutomationRepo.updateNotificationDeliveryStatusDb,
      ).toHaveBeenCalledWith(
        MOCK_CLIENT,
        expect.objectContaining({
          notificationId: "80000000-0000-4000-8000-000000000002",
          status: "FAILED",
          attemptCount: 2,
          failureReason: "SMTP 451 temporary error",
        }),
      );
    });
  });
});
