import "server-only";

import type { Enums, Tables } from "@/lib/db/types";
import {
  recordPriceObservationSchema,
  recordStockObservationSchema,
  upsertProductOfferSchema,
  uuidSchema,
  type RecordPriceObservationInput,
  type RecordStockObservationInput,
  type UpsertProductOfferInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type ProductOfferRow = Tables<"product_offers">;
export type PriceHistoryRow = Tables<"price_history">;
export type StockHistoryRow = Tables<"stock_history">;
export type DealEventRow = Tables<"deal_events">;
export type OutboundClickRow = Tables<"outbound_clicks">;

export interface OutboundOfferJoin extends ProductOfferRow {
  product: {
    id: string;
    slug: string;
    title: string;
    category_id: string | null;
    publishing_status: Enums<"publishing_status">;
    is_demo: boolean;
  } | null;
  marketplace: {
    id: string;
    code: string;
    name: string;
    base_url: string;
    is_active: boolean;
    allowed_redirect_hosts: string[];
  } | null;
}

export async function listActiveOffersForProduct(
  client: AppSupabaseClient,
  productId: string,
): Promise<ProductOfferRow[]> {
  const validProductId = parseWithSchema(uuidSchema, productId);
  const { data, error } = await client
    .from("product_offers")
    .select("*")
    .eq("product_id", validProductId)
    .eq("is_active", true)
    .eq("sync_status", "ACTIVE")
    .eq("is_demo", false)
    .order("selling_price", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listActiveOffersForProduct");
  }
  return data ?? [];
}

export async function getOfferByMarketplaceExternalId(
  client: AppSupabaseClient,
  marketplaceId: string,
  externalProductId: string,
): Promise<ProductOfferRow | null> {
  const validMarketplaceId = parseWithSchema(uuidSchema, marketplaceId);
  const { data, error } = await client
    .from("product_offers")
    .select("*")
    .eq("marketplace_id", validMarketplaceId)
    .eq("external_product_id", externalProductId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getOfferByMarketplaceExternalId");
  }
  return data;
}

export async function getOfferForOutboundRedirect(
  client: AppSupabaseClient,
  offerId: string,
): Promise<OutboundOfferJoin | null> {
  const validId = parseWithSchema(uuidSchema, offerId);
  const { data, error } = await client
    .from("product_offers")
    .select(
      `
      *,
      product:products(id, slug, title, category_id, publishing_status, is_demo),
      marketplace:marketplaces(id, code, name, base_url, is_active, allowed_redirect_hosts)
    `,
    )
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getOfferForOutboundRedirect");
  }
  return data;
}

export async function upsertOffer(
  client: AppSupabaseClient,
  rawInput: UpsertProductOfferInput,
): Promise<ProductOfferRow> {
  const input = parseWithSchema(
    upsertProductOfferSchema,
    rawInput,
    "Invalid product offer payload.",
  );

  const { data, error } = await client
    .from("product_offers")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
        product_id: input.productId,
        marketplace_id: input.marketplaceId,
        external_product_id: input.externalProductId,
        source_product_url: input.sourceProductUrl,
        affiliate_url: input.affiliateUrl,
        selling_price: input.sellingPrice,
        mrp: input.mrp ?? null,
        currency: input.currency,
        stock_status: input.stockStatus,
        source_last_updated_at: input.sourceLastUpdatedAt ?? null,
        last_checked_at: input.lastCheckedAt ?? null,
        offer_expiry: input.offerExpiry ?? null,
        data_source: input.dataSource,
        sync_status: input.syncStatus,
        deal_status: input.dealStatus,
        verified_until: input.verifiedUntil ?? null,
        stale_after_hours: input.staleAfterHours,
        failure_streak: input.failureStreak,
        is_active: input.isActive,
        seller_name: input.sellerName ?? null,
        seller_rating: input.sellerRating ?? null,
        seller_rating_count: input.sellerRatingCount ?? null,
        is_demo: input.isDemo,
      },
      { onConflict: "marketplace_id,external_product_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertOffer");
}

export async function recordPriceObservation(
  client: AppSupabaseClient,
  rawInput: RecordPriceObservationInput,
): Promise<PriceHistoryRow> {
  const input = parseWithSchema(
    recordPriceObservationSchema,
    rawInput,
    "Invalid price history observation payload.",
  );

  const { data, error } = await client
    .from("price_history")
    .insert({
      offer_id: input.offerId,
      product_id: input.productId,
      marketplace_id: input.marketplaceId,
      previous_price: input.previousPrice ?? null,
      new_price: input.newPrice,
      previous_mrp: input.previousMrp ?? null,
      new_mrp: input.newMrp ?? null,
      change_type: input.changeType,
      currency: input.currency,
      observed_at: input.observedAt ?? new Date().toISOString(),
      source_reference: input.sourceReference,
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordPriceObservation");
}

export async function recordStockObservation(
  client: AppSupabaseClient,
  rawInput: RecordStockObservationInput,
): Promise<StockHistoryRow> {
  const input = parseWithSchema(
    recordStockObservationSchema,
    rawInput,
    "Invalid stock history observation payload.",
  );

  const { data, error } = await client
    .from("stock_history")
    .insert({
      offer_id: input.offerId,
      product_id: input.productId,
      marketplace_id: input.marketplaceId,
      previous_status: input.previousStatus ?? null,
      new_status: input.newStatus,
      observed_at: input.observedAt ?? new Date().toISOString(),
      source_reference: input.sourceReference,
      api_check_succeeded: input.apiCheckSucceeded,
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordStockObservation");
}

export async function recordDealEvent(
  client: AppSupabaseClient,
  params: {
    offerId: string;
    productId: string;
    marketplaceId: string;
    eventType:
      | "PRICE_DROP"
      | "PRICE_INCREASE"
      | "HISTORICAL_LOW"
      | "BACK_IN_STOCK"
      | "OUT_OF_STOCK"
      | "DEAL_EXPIRING"
      | "DEAL_EXPIRED"
      | "NEEDS_VERIFICATION";
    previousPrice?: number | null;
    newPrice: number;
    discountPercent: number;
  },
): Promise<DealEventRow> {
  const { data, error } = await client
    .from("deal_events")
    .insert({
      offer_id: parseWithSchema(uuidSchema, params.offerId),
      product_id: parseWithSchema(uuidSchema, params.productId),
      marketplace_id: parseWithSchema(uuidSchema, params.marketplaceId),
      event_type: params.eventType,
      previous_price: params.previousPrice ?? null,
      new_price: params.newPrice,
      discount_percent: Math.min(Math.max(Math.round(params.discountPercent), 0), 100),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordDealEvent");
}

export async function recordOutboundClick(
  client: AppSupabaseClient,
  params: {
    userId?: string | null;
    productId: string;
    offerId: string;
    marketplaceId: string;
    categoryId?: string | null;
    sessionHash?: string | null;
    referrerPath?: string | null;
    sourcePage?: string | null;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    utmContent?: string | null;
    acquisitionChannel?:
      "organic_search" | "paid_search" | "social_media" | "direct" | "referral";
    attributionId?: string | null;
    consentGranted?: boolean;
  },
): Promise<OutboundClickRow> {
  const { data, error } = await client
    .from("outbound_clicks")
    .insert({
      user_id: params.userId ? parseWithSchema(uuidSchema, params.userId) : null,
      product_id: parseWithSchema(uuidSchema, params.productId),
      offer_id: parseWithSchema(uuidSchema, params.offerId),
      marketplace_id: parseWithSchema(uuidSchema, params.marketplaceId),
      category_id: params.categoryId
        ? parseWithSchema(uuidSchema, params.categoryId)
        : null,
      session_hash: params.sessionHash ?? null,
      referrer_path: params.referrerPath?.slice(0, 240) ?? null,
      source_page: params.sourcePage?.slice(0, 240) ?? null,
      utm_source: params.utmSource?.slice(0, 100) ?? null,
      utm_medium: params.utmMedium?.slice(0, 100) ?? null,
      utm_campaign: params.utmCampaign?.slice(0, 120) ?? null,
      utm_content: params.utmContent?.slice(0, 120) ?? null,
      acquisition_channel: params.acquisitionChannel ?? "direct",
      attribution_id: params.attributionId?.slice(0, 64) ?? null,
      consent_granted: Boolean(params.consentGranted),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordOutboundClick");
}
