import { z } from "zod";
import type { AcquisitionChannel } from "@/lib/analytics/attribution";

export const GA4_EVENT_NAMES = [
  "page_view",
  "view_item_list",
  "select_item",
  "view_item",
  "search",
  "add_to_wishlist",
  "remove_from_wishlist",
  "sign_up",
  "login",
  "comparison_created",
  "outbound_affiliate_click",
  "notification_opt_in",
] as const;

export type Ga4EventName = (typeof GA4_EVENT_NAMES)[number];

const analyticsItemSchema = z.object({
  item_id: z.string().trim().min(1).max(160),
  item_name: z.string().trim().min(1).max(240),
  item_brand: z.string().trim().max(120).optional(),
  item_category: z.string().trim().max(120).optional(),
  item_variant: z.string().trim().max(120).optional(),
  item_list_id: z.string().trim().max(120).optional(),
  item_list_name: z.string().trim().max(160).optional(),
  price: z.number().nonnegative().optional(),
  discount: z.number().nonnegative().optional(),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
  index: z.number().int().nonnegative().optional(),
  quantity: z.number().int().positive().default(1),
});

export type AnalyticsProductItem = z.infer<typeof analyticsItemSchema>;

const acquisitionChannelUnion = z.enum([
  "organic_search",
  "paid_search",
  "social_media",
  "direct",
  "referral",
]);

export const ga4EventPayloadSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("page_view"),
    params: z.object({
      page_path: z.string().trim().min(1).max(240),
      page_location: z.string().trim().max(500).optional(),
      page_title: z.string().trim().max(240).optional(),
      acquisition_channel: acquisitionChannelUnion.optional(),
      utm_campaign: z.string().trim().max(120).optional(),
    }),
  }),
  z.object({
    name: z.literal("view_item_list"),
    params: z.object({
      item_list_id: z.string().trim().min(1).max(120),
      item_list_name: z.string().trim().min(1).max(160),
      items: z.array(analyticsItemSchema).max(24),
    }),
  }),
  z.object({
    name: z.literal("select_item"),
    params: z.object({
      item_list_id: z.string().trim().min(1).max(120),
      item_list_name: z.string().trim().min(1).max(160),
      items: z.array(analyticsItemSchema).min(1).max(1),
    }),
  }),
  z.object({
    name: z.literal("view_item"),
    params: z.object({
      currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
      value: z.number().nonnegative(),
      items: z.array(analyticsItemSchema).min(1).max(1),
    }),
  }),
  z.object({
    name: z.literal("search"),
    params: z.object({
      search_term: z.string().trim().min(1).max(160),
      result_count: z.number().int().nonnegative().optional(),
      department: z.string().trim().max(60).optional(),
    }),
  }),
  z.object({
    name: z.literal("add_to_wishlist"),
    params: z.object({
      currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
      value: z.number().nonnegative().optional(),
      items: z.array(analyticsItemSchema).min(1).max(1),
    }),
  }),
  z.object({
    name: z.literal("remove_from_wishlist"),
    params: z.object({
      currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
      value: z.number().nonnegative().optional(),
      items: z.array(analyticsItemSchema).min(1).max(1),
    }),
  }),
  z.object({
    name: z.literal("sign_up"),
    params: z.object({
      method: z.enum(["email_otp", "mobile_otp"]),
    }),
  }),
  z.object({
    name: z.literal("login"),
    params: z.object({
      method: z.enum(["email_otp", "mobile_otp"]),
    }),
  }),
  z.object({
    name: z.literal("comparison_created"),
    params: z.object({
      comparison_count: z.number().int().min(2).max(4),
      product_slugs: z.array(z.string().trim().min(1).max(160)).min(2).max(4),
      departments: z.array(z.string().trim().min(1).max(60)).max(4),
    }),
  }),
  z.object({
    name: z.literal("outbound_affiliate_click"),
    params: z.object({
      offer_id: z.string().trim().min(1).max(160),
      product_id: z.string().trim().min(1).max(160),
      product_name: z.string().trim().min(1).max(240),
      marketplace: z.string().trim().min(1).max(120),
      category: z.string().trim().max(120).optional(),
      source_page: z.string().trim().max(240).optional(),
      campaign: z.string().trim().max(120).optional(),
      acquisition_channel: acquisitionChannelUnion.optional(),
      currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
      value: z.number().nonnegative().optional(),
    }),
  }),
  z.object({
    name: z.literal("notification_opt_in"),
    params: z.object({
      channels: z.array(z.enum(["email", "sms", "push", "digest"])).min(1),
      min_discount_percent: z.number().int().min(1).max(95).optional(),
    }),
  }),
]);

export type TypedGa4Event = z.infer<typeof ga4EventPayloadSchema>;

const FORBIDDEN_PII_KEY_PATTERN =
  /email|phone|mobile|password|otp|secret|token|ip_address|client_ip|full_name|address|street/i;

function sanitizeRecord(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeRecord(item));
  }
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined || FORBIDDEN_PII_KEY_PATTERN.test(key)) {
        continue;
      }
      clean[key] = sanitizeRecord(entry);
    }
    return clean;
  }
  return value;
}

/**
 * Strips any forbidden PII fields and validates event structure before dispatch.
 */
export function buildValidatedAnalyticsEvent(
  event: TypedGa4Event,
): { name: Ga4EventName; params: Record<string, unknown> } | null {
  const sanitized = sanitizeRecord(event);
  const parsed = ga4EventPayloadSchema.safeParse(sanitized);
  if (!parsed.success) {
    return null;
  }

  return {
    name: parsed.data.name,
    params: parsed.data.params as Record<string, unknown>,
  };
}

export function buildEventDedupeKey(event: TypedGa4Event): string {
  switch (event.name) {
    case "page_view":
      return `page_view:${event.params.page_path}`;
    case "view_item_list":
      return `view_item_list:${event.params.item_list_id}:${event.params.items.length}`;
    case "select_item":
      return `select_item:${event.params.item_list_id}:${event.params.items[0]?.item_id ?? ""}`;
    case "view_item":
      return `view_item:${event.params.items[0]?.item_id ?? ""}`;
    case "search":
      return `search:${event.params.search_term.toLowerCase()}`;
    case "add_to_wishlist":
      return `add_to_wishlist:${event.params.items[0]?.item_id ?? ""}`;
    case "remove_from_wishlist":
      return `remove_from_wishlist:${event.params.items[0]?.item_id ?? ""}`;
    case "sign_up":
      return `sign_up:${event.params.method}`;
    case "login":
      return `login:${event.params.method}`;
    case "comparison_created":
      return `comparison_created:${[...event.params.product_slugs].sort().join(",")}`;
    case "outbound_affiliate_click":
      return `outbound:${event.params.offer_id}:${event.params.source_page ?? ""}`;
    case "notification_opt_in":
      return `notification_opt_in:${[...event.params.channels].sort().join(",")}:${event.params.min_discount_percent ?? ""}`;
  }
}

export function minorUnitsToDecimalPrice(
  minorUnits: number | null | undefined,
): number {
  if (
    typeof minorUnits !== "number" ||
    !Number.isFinite(minorUnits) ||
    minorUnits <= 0
  ) {
    return 0;
  }
  return Number((minorUnits / 100).toFixed(2));
}

export function channelOrDirect(
  channel: AcquisitionChannel | null | undefined,
): AcquisitionChannel {
  return channel ?? "direct";
}

export const DEFAULT_DEDUPE_WINDOW_MS = 2500;
const MAX_STORED_DEDUPE_KEYS = 250;

export class AnalyticsEventDeduplicator {
  private readonly timestamps = new Map<string, number>();

  public shouldEmit(
    key: string,
    nowMs: number = Date.now(),
    windowMs: number = DEFAULT_DEDUPE_WINDOW_MS,
  ): boolean {
    const previous = this.timestamps.get(key);
    if (previous !== undefined && nowMs - previous < windowMs) {
      return false;
    }

    if (this.timestamps.size >= MAX_STORED_DEDUPE_KEYS) {
      const oldestKey = this.timestamps.keys().next().value;
      if (oldestKey !== undefined) {
        this.timestamps.delete(oldestKey);
      }
    }

    this.timestamps.set(key, nowMs);
    return true;
  }

  public reset(): void {
    this.timestamps.clear();
  }
}

export interface CatalogItemSummaryInput {
  readonly id: string;
  readonly title: string;
  readonly brand?: string | null;
  readonly categoryName?: string | null;
  readonly salePriceMinor?: number | null;
  readonly originalPriceMinor?: number | null;
  readonly currency?: "INR" | "USD" | "EUR" | "GBP";
}

export function toAnalyticsProductItem(
  product: CatalogItemSummaryInput,
  index?: number,
  listId?: string,
  listName?: string,
): AnalyticsProductItem {
  const price = minorUnitsToDecimalPrice(product.salePriceMinor);
  const orig = minorUnitsToDecimalPrice(product.originalPriceMinor);
  const discount = orig > price ? Number((orig - price).toFixed(2)) : undefined;

  return {
    item_id: product.id,
    item_name: product.title,
    item_brand: product.brand ?? undefined,
    item_category: product.categoryName ?? undefined,
    item_list_id: listId,
    item_list_name: listName,
    price,
    discount,
    currency: product.currency ?? "INR",
    index,
    quantity: 1,
  };
}
