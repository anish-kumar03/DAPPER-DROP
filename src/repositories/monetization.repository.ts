import "server-only";

import type { Tables } from "@/lib/db/types";
import {
  reconcileAffiliateConversionSchema,
  upsertAdSlotSchema,
  upsertMonetizationSettingsSchema,
  uuidSchema,
  type ReconcileAffiliateConversionInput,
  type UpsertAdSlotInput,
  type UpsertMonetizationSettingsInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type MonetizationSettingsRow = Tables<"monetization_settings">;
export type AdSlotRow = Tables<"ad_slots">;
export type AffiliateConversionRow = Tables<"affiliate_conversions">;

export async function getMonetizationSettingsDb(
  client: AppSupabaseClient,
): Promise<MonetizationSettingsRow | null> {
  const { data, error } = await client
    .from("monetization_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getMonetizationSettingsDb");
  }
  return data;
}

export async function listAdSlotsDb(client: AppSupabaseClient): Promise<AdSlotRow[]> {
  const { data, error } = await client
    .from("ad_slots")
    .select("*")
    .order("placement_surface", { ascending: true })
    .order("slot_key", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listAdSlotsDb");
  }
  return data ?? [];
}

export async function upsertMonetizationSettingsDb(
  client: AppSupabaseClient,
  actorUserId: string,
  rawInput: UpsertMonetizationSettingsInput,
): Promise<MonetizationSettingsRow> {
  const input = parseWithSchema(
    upsertMonetizationSettingsSchema,
    rawInput,
    "Invalid monetization settings payload.",
  );
  const validActorId = parseWithSchema(uuidSchema, actorUserId);

  const { data, error } = await client
    .from("monetization_settings")
    .upsert(
      {
        id: "default",
        adsense_enabled: input.adsenseEnabled,
        adsense_publisher_id: input.adsensePublisherId ?? null,
        ads_txt_publisher_line: input.adsTxtPublisherLine ?? null,
        sponsored_placements_enabled: input.sponsoredPlacementsEnabled,
        default_affiliate_disclosure: input.defaultAffiliateDisclosure,
        updated_by: validActorId,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertMonetizationSettingsDb");
}

export async function upsertAdSlotDb(
  client: AppSupabaseClient,
  actorUserId: string,
  rawInput: UpsertAdSlotInput,
): Promise<AdSlotRow> {
  const input = parseWithSchema(
    upsertAdSlotSchema,
    rawInput,
    "Invalid ad slot payload.",
  );
  const validActorId = parseWithSchema(uuidSchema, actorUserId);

  const payload = {
    slot_key: input.slotKey,
    name: input.name,
    placement_surface: input.placementSurface,
    adsense_slot_id: input.adsenseSlotId ?? null,
    ad_format: input.adFormat,
    is_enabled: input.isEnabled,
    min_height_px: input.minHeightPx,
    updated_by: validActorId,
  };

  if (input.id) {
    const { data, error } = await client
      .from("ad_slots")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertAdSlotDb:update");
  }

  const { data, error } = await client
    .from("ad_slots")
    .upsert(payload, { onConflict: "slot_key" })
    .select("*")
    .single();

  return unwrapData(data, error, "upsertAdSlotDb");
}

export async function listRecentAffiliateConversionsDb(
  client: AppSupabaseClient,
  limit = 40,
): Promise<AffiliateConversionRow[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const { data, error } = await client
    .from("affiliate_conversions")
    .select("*")
    .order("reported_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    throw mapDatabaseError(error, "listRecentAffiliateConversionsDb");
  }
  return data ?? [];
}

export async function upsertAffiliateConversionDb(
  client: AppSupabaseClient,
  actorUserId: string,
  rawInput: ReconcileAffiliateConversionInput,
): Promise<AffiliateConversionRow> {
  const input = parseWithSchema(
    reconcileAffiliateConversionSchema,
    rawInput,
    "Invalid affiliate conversion reconciliation payload.",
  );
  const validActorId = parseWithSchema(uuidSchema, actorUserId);

  let offerId = input.offerId ?? null;
  let productId = input.productId ?? null;

  if (!offerId && input.externalProductId) {
    const { data: matchedOffer } = await client
      .from("product_offers")
      .select("id, product_id")
      .eq("marketplace_id", input.marketplaceId)
      .eq("external_product_id", input.externalProductId)
      .maybeSingle();

    if (matchedOffer) {
      offerId = matchedOffer.id;
      productId = productId ?? matchedOffer.product_id;
    }
  }

  const { data, error } = await client
    .from("affiliate_conversions")
    .upsert(
      {
        marketplace_id: input.marketplaceId,
        offer_id: offerId,
        product_id: productId,
        outbound_click_id: input.outboundClickId ?? null,
        external_order_ref: input.externalOrderRef,
        external_product_id: input.externalProductId ?? null,
        utm_campaign: input.utmCampaign ?? null,
        conversion_status: input.conversionStatus,
        order_amount_minor: input.orderAmountMinor ?? null,
        commission_minor: input.commissionMinor ?? null,
        currency: input.currency,
        reported_at: input.reportedAt ?? new Date().toISOString(),
        reconciled_at: input.reconciledAt ?? new Date().toISOString(),
        reconciliation_notes: input.reconciliationNotes ?? null,
        created_by: validActorId,
      },
      { onConflict: "marketplace_id,external_order_ref" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertAffiliateConversionDb");
}
