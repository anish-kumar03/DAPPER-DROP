import { describe, expect, it, vi } from "vitest";
import {
  buildAttributedDestinationUrl,
  buildTrackedOutboundHref,
  classifyAcquisitionChannel,
  extractAttributionFromSearchParams,
} from "@/lib/analytics/attribution";
import {
  DEFAULT_CONSENT_PREFERENCES,
  buildGtagConsentState,
  parseConsentPreferences,
  serializeConsentPreferences,
} from "@/lib/analytics/consent";
import {
  AnalyticsEventDeduplicator,
  GA4_EVENT_NAMES,
  buildValidatedAnalyticsEvent,
  type TypedGa4Event,
} from "@/lib/analytics/events";
import { trackAnalyticsEvent } from "@/lib/analytics/tracker";
import {
  formatSponsoredMetadata,
  isAdAllowedOnPathname,
  shouldRenderAdSlot,
} from "@/lib/monetization/adsense-policy";

describe("Phase 10 Analytics Events, Consent, Attribution & Monetization Guards", () => {
  it("validates all 12 GA4 events and strips accidental PII fields", () => {
    expect(GA4_EVENT_NAMES).toHaveLength(12);

    const sampleEvents: TypedGa4Event[] = [
      {
        name: "page_view",
        params: {
          page_path: "/men/clothing/shirts",
          acquisition_channel: "organic_search",
        },
      },
      {
        name: "view_item_list",
        params: {
          item_list_id: "cat-shirts",
          item_list_name: "Men's Shirts",
          items: [
            {
              item_id: "prod-1",
              item_name: "Oxford Shirt",
              price: 1299,
              currency: "INR",
              quantity: 1,
            },
          ],
        },
      },
      {
        name: "select_item",
        params: {
          item_list_id: "cat-shirts",
          item_list_name: "Men's Shirts",
          items: [
            {
              item_id: "prod-1",
              item_name: "Oxford Shirt",
              price: 1299,
              currency: "INR",
              quantity: 1,
            },
          ],
        },
      },
      {
        name: "view_item",
        params: {
          currency: "INR",
          value: 1299,
          items: [
            {
              item_id: "prod-1",
              item_name: "Oxford Shirt",
              price: 1299,
              currency: "INR",
              quantity: 1,
            },
          ],
        },
      },
      { name: "search", params: { search_term: "oxford shirt", result_count: 8 } },
      {
        name: "add_to_wishlist",
        params: {
          currency: "INR",
          value: 1299,
          items: [
            {
              item_id: "prod-1",
              item_name: "Oxford Shirt",
              currency: "INR",
              quantity: 1,
            },
          ],
        },
      },
      {
        name: "remove_from_wishlist",
        params: {
          currency: "INR",
          value: 1299,
          items: [
            {
              item_id: "prod-1",
              item_name: "Oxford Shirt",
              currency: "INR",
              quantity: 1,
            },
          ],
        },
      },
      { name: "sign_up", params: { method: "email_otp" } },
      { name: "login", params: { method: "mobile_otp" } },
      {
        name: "comparison_created",
        params: {
          comparison_count: 2,
          product_slugs: ["shirt-a", "shirt-b"],
          departments: ["clothing"],
        },
      },
      {
        name: "outbound_affiliate_click",
        params: {
          offer_id: "offer-1",
          product_id: "prod-1",
          product_name: "Oxford Shirt",
          marketplace: "Flipkart",
          category: "Shirts",
          source_page: "/product/shirt-a",
          campaign: "winter-shirts",
          acquisition_channel: "paid_search",
          currency: "INR",
          value: 1299,
        },
      },
      {
        name: "notification_opt_in",
        params: { channels: ["email", "push"], min_discount_percent: 30 },
      },
    ];

    for (const ev of sampleEvents) {
      const validated = buildValidatedAnalyticsEvent(ev);
      expect(validated?.name).toBe(ev.name);
    }

    // Accidental PII must be stripped silently before emit
    const dirty = {
      name: "login",
      params: {
        method: "email_otp",
        email: "shopper@example.com",
        phone: "+919876543210",
      },
    } as unknown as TypedGa4Event;

    const cleaned = buildValidatedAnalyticsEvent(dirty);
    expect(cleaned).not.toBeNull();
    expect(cleaned?.params).not.toHaveProperty("email");
    expect(cleaned?.params).not.toHaveProperty("phone");
  });

  it("enforces analytics consent, deduplication windows, and fails safely if gtag throws", () => {
    const emitMock = vi.fn();
    const deduper = new AnalyticsEventDeduplicator();

    // Denied consent -> 0 emissions
    const denied = trackAnalyticsEvent(
      { name: "search", params: { search_term: "linen shirt" } },
      {
        deduplicatorOverride: deduper,
        nowMs: 1000,
        transportOverride: {
          isConfigured: () => true,
          getConsent: () => DEFAULT_CONSENT_PREFERENCES,
          emitGtagEvent: emitMock,
        },
      },
    );
    expect(denied).toBe(false);
    expect(emitMock).not.toHaveBeenCalled();

    const grantedConsent = {
      ...DEFAULT_CONSENT_PREFERENCES,
      analytics: true,
      decided: true,
    };

    // First emit succeeds; duplicate within cooldown is suppressed; after window emits again
    const first = trackAnalyticsEvent(
      { name: "search", params: { search_term: "linen shirt" } },
      {
        deduplicatorOverride: deduper,
        nowMs: 2000,
        transportOverride: {
          isConfigured: () => true,
          getConsent: () => grantedConsent,
          emitGtagEvent: emitMock,
        },
      },
    );
    const dup = trackAnalyticsEvent(
      { name: "search", params: { search_term: "Linen Shirt" } },
      {
        deduplicatorOverride: deduper,
        nowMs: 3000,
        transportOverride: {
          isConfigured: () => true,
          getConsent: () => grantedConsent,
          emitGtagEvent: emitMock,
        },
      },
    );
    const afterCooldown = trackAnalyticsEvent(
      { name: "search", params: { search_term: "linen shirt" } },
      {
        deduplicatorOverride: deduper,
        nowMs: 6000,
        transportOverride: {
          isConfigured: () => true,
          getConsent: () => grantedConsent,
          emitGtagEvent: emitMock,
        },
      },
    );

    expect(first).toBe(true);
    expect(dup).toBe(false);
    expect(afterCooldown).toBe(true);
    expect(emitMock).toHaveBeenCalledTimes(2);

    // Resilience when transport throws
    const safeFail = trackAnalyticsEvent(
      { name: "login", params: { method: "email_otp" } },
      {
        deduplicatorOverride: deduper,
        nowMs: 10_000,
        transportOverride: {
          isConfigured: () => true,
          getConsent: () => grantedConsent,
          emitGtagEvent: () => {
            throw new Error("gtag blocked by extension");
          },
        },
      },
    );
    expect(safeFail).toBe(false);
  });

  it("parses consent cookies cleanly and maps Google Consent Mode v2 flags", () => {
    const raw = serializeConsentPreferences({
      version: 1,
      essential: true,
      analytics: true,
      advertising: false,
      decided: true,
      updatedAt: "2026-12-18T12:00:00.000Z",
    });
    const parsed = parseConsentPreferences(raw);
    expect(parsed.analytics).toBe(true);
    expect(parsed.advertising).toBe(false);
    expect(buildGtagConsentState(parsed)).toEqual({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      functionality_storage: "granted",
      security_storage: "granted",
    });

    // Malformed consent strings fail closed cleanly
    expect(parseConsentPreferences("{not-json")).toEqual(DEFAULT_CONSENT_PREFERENCES);
  });

  it("classifies acquisition channels cleanly and preserves affiliate URL params without duplication", () => {
    expect(
      classifyAcquisitionChannel({
        gclidPresent: true,
        siteHostname: "dapperdrop.online",
      }),
    ).toBe("paid_search");
    expect(
      classifyAcquisitionChannel({ fbclidPresent: true, utmSource: "instagram" }),
    ).toBe("social_media");
    expect(
      classifyAcquisitionChannel({
        referrerUrl: "https://www.google.co.in/search?q=oxford+shirts",
        siteHostname: "dapperdrop.online",
      }),
    ).toBe("organic_search");
    expect(
      classifyAcquisitionChannel({
        referrerUrl: "https://fashionblog.example.com/roundup",
        siteHostname: "dapperdrop.online",
      }),
    ).toBe("referral");
    expect(classifyAcquisitionChannel({ siteHostname: "dapperdrop.online" })).toBe(
      "direct",
    );

    const snapshot = extractAttributionFromSearchParams({
      searchParams: new URLSearchParams(
        "utm_source=google&utm_medium=cpc&utm_campaign=winter_shirts&gclid=abc123",
      ),
      landingPath: "/deals/under-999",
    });
    const trackedGoHref = buildTrackedOutboundHref({
      baseGoHref: "/go/50000000-0000-4000-8000-000000000001",
      sourcePage: "/deals/under-999",
      attribution: snapshot,
    });
    expect(trackedGoHref).toContain("src=%2Fdeals%2Funder-999");
    expect(trackedGoHref).toContain("ch=paid_search");
    expect(trackedGoHref).toContain("utm_campaign=winter_shirts");

    // Preserves single affid and populates safe Flipkart affExtParam1 without losing existing params
    const attributed = buildAttributedDestinationUrl({
      destinationUrl:
        "https://www.flipkart.com/shirt/p/itm1?affid=dapper123&affid=dapper123&otracker=search",
      marketplaceCode: "flipkart",
      attributionId: snapshot.attributionId,
    });
    const parsedUrl = new URL(attributed);
    expect(parsedUrl.searchParams.getAll("affid")).toEqual(["dapper123"]);
    expect(parsedUrl.searchParams.get("otracker")).toBe("search");
    expect(parsedUrl.searchParams.get("affExtParam1")).toBe(snapshot.attributionId);
  });

  it("blocks AdSense slots on restricted surfaces, modals, unapproved configs, or denied consent and labels sponsored placements", () => {
    expect(isAdAllowedOnPathname("/", "HOME_INLINE")).toBe(true);
    expect(isAdAllowedOnPathname("/men/clothing/shirts", "CATEGORY_INLINE")).toBe(true);
    expect(isAdAllowedOnPathname("/guides/oxford-guide", "EDITORIAL_INLINE")).toBe(
      true,
    );

    expect(isAdAllowedOnPathname("/login", "HOME_INLINE")).toBe(false);
    expect(isAdAllowedOnPathname("/register", "CATEGORY_INLINE")).toBe(false);
    expect(isAdAllowedOnPathname("/admin/analytics", "HOME_INLINE")).toBe(false);
    expect(isAdAllowedOnPathname("/account/privacy", "EDITORIAL_INLINE")).toBe(false);
    expect(isAdAllowedOnPathname("/search", "CATEGORY_INLINE")).toBe(false);

    expect(
      shouldRenderAdSlot({
        settingsEnabled: true,
        slotEnabled: true,
        publisherId: "ca-pub-1234567890123456",
        adsenseSlotId: "1234567890",
        advertisingConsentGranted: false,
        pathname: "/",
        surface: "HOME_INLINE",
      }),
    ).toBe(false);

    expect(
      shouldRenderAdSlot({
        settingsEnabled: true,
        slotEnabled: true,
        publisherId: "ca-pub-1234567890123456",
        adsenseSlotId: "1234567890",
        advertisingConsentGranted: true,
        insideModal: true,
        pathname: "/",
        surface: "HOME_INLINE",
      }),
    ).toBe(false);

    expect(
      shouldRenderAdSlot({
        settingsEnabled: true,
        slotEnabled: true,
        publisherId: "ca-pub-1234567890123456",
        adsenseSlotId: "1234567890",
        advertisingConsentGranted: true,
        pathname: "/guides/oxford-vs-poplin",
        surface: "EDITORIAL_INLINE",
      }),
    ).toBe(true);

    expect(formatSponsoredMetadata({ isSponsored: false })).toBeNull();
    const sponsored = formatSponsoredMetadata({
      isSponsored: true,
      sponsorName: "Northloom Atelier",
      sponsorshipDisclosure: "Partner capsule feature.",
    });
    expect(sponsored?.label).toBe("Sponsored • Northloom Atelier");
    expect(sponsored?.disclosureText).toBe("Partner capsule feature.");
  });
});
