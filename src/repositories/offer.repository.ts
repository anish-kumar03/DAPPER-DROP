import "server-only";

import type { Tables } from "@/lib/db/types";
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
    .order("selling_price", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listActiveOffersForProduct");
  }
  return data ?? [];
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
        is_active: input.isActive,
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
