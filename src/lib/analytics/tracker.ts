"use client";

import {
  buildGtagConsentState,
  type ConsentPreferences,
} from "@/lib/analytics/consent";
import {
  AnalyticsEventDeduplicator,
  buildEventDedupeKey,
  buildValidatedAnalyticsEvent,
  type AnalyticsProductItem,
  type Ga4EventName,
  type TypedGa4Event,
} from "@/lib/analytics/events";
import { readClientConsentSnapshot } from "@/lib/analytics/client-store";

type GtagCommand = "js" | "config" | "event" | "consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (
      command: GtagCommand,
      targetOrName: string | Date,
      params?: Record<string, unknown>,
    ) => void;
  }
}

const globalDeduplicator = new AnalyticsEventDeduplicator();

export interface AnalyticsTransport {
  readonly isConfigured: () => boolean;
  readonly getConsent: () => ConsentPreferences;
  readonly emitGtagEvent: (name: Ga4EventName, params: Record<string, unknown>) => void;
}

function getBrowserGa4MeasurementId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID?.trim();
  return id && /^G-[A-Z0-9]{6,16}$/.test(id) ? id : undefined;
}

function createDefaultTransport(): AnalyticsTransport {
  return {
    isConfigured: () => Boolean(getBrowserGa4MeasurementId()),
    getConsent: () => readClientConsentSnapshot(),
    emitGtagEvent: (name, params) => {
      if (typeof window === "undefined" || typeof window.gtag !== "function") {
        return;
      }
      window.gtag("event", name, params);
    },
  };
}

export function syncGtagConsentMode(prefs: ConsentPreferences): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  window.gtag(
    "consent",
    "update",
    buildGtagConsentState(prefs) as unknown as Record<string, unknown>,
  );
}

/**
 * Centralized GA4 event dispatch pipeline:
 * 1. Validates & strips PII fields via `buildValidatedAnalyticsEvent`
 * 2. Enforces user consent (`consent.analytics === true`)
 * 3. Deduplicates rapid duplicate triggers via `AnalyticsEventDeduplicator`
 * 4. Emits cleanly via `window.gtag` when configured
 */
export function trackAnalyticsEvent(
  event: TypedGa4Event,
  options?: {
    dedupeWindowMs?: number;
    nowMs?: number;
    transportOverride?: AnalyticsTransport;
    deduplicatorOverride?: AnalyticsEventDeduplicator;
  },
): boolean {
  try {
    const validated = buildValidatedAnalyticsEvent(event);
    if (!validated) {
      return false;
    }

    const transport = options?.transportOverride ?? createDefaultTransport();
    const consent = transport.getConsent();
    if (!consent.analytics) {
      return false;
    }

    const deduper = options?.deduplicatorOverride ?? globalDeduplicator;
    const dedupeKey = buildEventDedupeKey(event);
    if (!deduper.shouldEmit(dedupeKey, options?.nowMs, options?.dedupeWindowMs)) {
      return false;
    }

    if (!transport.isConfigured()) {
      return false;
    }

    transport.emitGtagEvent(validated.name, validated.params);
    return true;
  } catch {
    return false;
  }
}

export function trackPageView(params: {
  pagePath: string;
  pageLocation?: string;
  pageTitle?: string;
  acquisitionChannel?: TypedGa4Event extends never
    ? never
    : "organic_search" | "paid_search" | "social_media" | "direct" | "referral";
  utmCampaign?: string;
}): boolean {
  return trackAnalyticsEvent(
    {
      name: "page_view",
      params: {
        page_path: params.pagePath,
        page_location: params.pageLocation,
        page_title: params.pageTitle,
        acquisition_channel: params.acquisitionChannel,
        utm_campaign: params.utmCampaign,
      },
    },
    { dedupeWindowMs: 1200 },
  );
}

export function trackViewItemList(params: {
  listId: string;
  listName: string;
  items: AnalyticsProductItem[];
}): boolean {
  return trackAnalyticsEvent(
    {
      name: "view_item_list",
      params: {
        item_list_id: params.listId,
        item_list_name: params.listName,
        items: params.items.slice(0, 24),
      },
    },
    { dedupeWindowMs: 3000 },
  );
}

export function trackSelectItem(params: {
  listId: string;
  listName: string;
  item: AnalyticsProductItem;
}): boolean {
  return trackAnalyticsEvent({
    name: "select_item",
    params: {
      item_list_id: params.listId,
      item_list_name: params.listName,
      items: [params.item],
    },
  });
}

export function trackViewItem(params: {
  currency?: "INR" | "USD" | "EUR" | "GBP";
  value: number;
  item: AnalyticsProductItem;
}): boolean {
  return trackAnalyticsEvent(
    {
      name: "view_item",
      params: {
        currency: params.currency ?? "INR",
        value: Math.max(0, params.value),
        items: [params.item],
      },
    },
    { dedupeWindowMs: 3000 },
  );
}

export function trackSearchQuery(params: {
  searchTerm: string;
  resultCount?: number;
  department?: string;
}): boolean {
  const clean = params.searchTerm.trim();
  if (!clean) {
    return false;
  }
  return trackAnalyticsEvent({
    name: "search",
    params: {
      search_term: clean,
      result_count: params.resultCount,
      department: params.department,
    },
  });
}

export function trackWishlistToggle(params: {
  action: "add" | "remove";
  item: AnalyticsProductItem;
  currency?: "INR" | "USD" | "EUR" | "GBP";
  value?: number;
}): boolean {
  return trackAnalyticsEvent({
    name: params.action === "add" ? "add_to_wishlist" : "remove_from_wishlist",
    params: {
      currency: params.currency ?? "INR",
      value: params.value,
      items: [params.item],
    },
  });
}

export function trackAuthConversion(params: {
  eventType: "sign_up" | "login";
  method: "email_otp" | "mobile_otp";
}): boolean {
  return trackAnalyticsEvent({
    name: params.eventType,
    params: {
      method: params.method,
    },
  });
}

export function trackComparisonCreated(params: {
  productSlugs: string[];
  departments: string[];
}): boolean {
  if (params.productSlugs.length < 2) {
    return false;
  }
  return trackAnalyticsEvent(
    {
      name: "comparison_created",
      params: {
        comparison_count: Math.min(4, params.productSlugs.length),
        product_slugs: params.productSlugs.slice(0, 4),
        departments: params.departments.slice(0, 4),
      },
    },
    { dedupeWindowMs: 4000 },
  );
}

export function trackOutboundAffiliateClick(params: {
  offerId: string;
  productId: string;
  productName: string;
  marketplace: string;
  category?: string;
  sourcePage?: string;
  campaign?: string;
  acquisitionChannel?:
    "organic_search" | "paid_search" | "social_media" | "direct" | "referral";
  currency?: "INR" | "USD" | "EUR" | "GBP";
  value?: number;
}): boolean {
  return trackAnalyticsEvent({
    name: "outbound_affiliate_click",
    params: {
      offer_id: params.offerId,
      product_id: params.productId,
      product_name: params.productName,
      marketplace: params.marketplace,
      category: params.category,
      source_page: params.sourcePage,
      campaign: params.campaign,
      acquisition_channel: params.acquisitionChannel,
      currency: params.currency ?? "INR",
      value: params.value,
    },
  });
}

export function trackNotificationOptIn(params: {
  channels: ("email" | "sms" | "push" | "digest")[];
  minDiscountPercent?: number;
}): boolean {
  if (params.channels.length === 0) {
    return false;
  }
  return trackAnalyticsEvent({
    name: "notification_opt_in",
    params: {
      channels: params.channels,
      min_discount_percent: params.minDiscountPercent,
    },
  });
}
