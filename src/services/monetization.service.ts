import "server-only";

import { getPublicEnv } from "@/config/env.public";
import {
  createSupabasePublicReadClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import type { AdPlacementSurface } from "@/lib/monetization/adsense-policy";
import type {
  ReconcileAffiliateConversionInput,
  UpsertAdSlotInput,
  UpsertMonetizationSettingsInput,
} from "@/lib/validation/database.schema";
import {
  adminRepository,
  marketplaceRepository,
  monetizationRepository,
} from "@/repositories";
import type { AppSupabaseClient } from "@/repositories/repository-utils";

export interface PublicAdSlotView {
  readonly slotKey: string;
  readonly name: string;
  readonly placementSurface: AdPlacementSurface;
  readonly adsenseSlotId: string | null;
  readonly adFormat: "auto" | "rectangle" | "horizontal" | "fluid";
  readonly isEnabled: boolean;
  readonly minHeightPx: number;
}

export interface PublicMonetizationConfigView {
  readonly adsenseEnabled: boolean;
  readonly adsensePublisherId: string | null;
  readonly sponsoredPlacementsEnabled: boolean;
  readonly defaultAffiliateDisclosure: string;
  readonly slots: readonly PublicAdSlotView[];
}

const DEFAULT_DISCLOSURE =
  "Dapper Drop participates in approved retailer affiliate programs and may earn a qualifying commission when you complete a purchase via partner links, at zero extra cost to you.";

function resolvePublicAdsensePublisher(dbPublisher: string | null): string | null {
  if (dbPublisher && /^ca-pub-\d{10,20}$/.test(dbPublisher)) {
    return dbPublisher;
  }
  try {
    return getPublicEnv().NEXT_PUBLIC_ADSENSE_CLIENT_ID ?? null;
  } catch {
    return null;
  }
}

export async function getPublicMonetizationConfig(): Promise<PublicMonetizationConfigView> {
  if (!isSupabaseAuthConfigured()) {
    return {
      adsenseEnabled: false,
      adsensePublisherId: resolvePublicAdsensePublisher(null),
      sponsoredPlacementsEnabled: true,
      defaultAffiliateDisclosure: DEFAULT_DISCLOSURE,
      slots: [],
    };
  }

  try {
    const client = createSupabasePublicReadClient();
    const [settings, slots] = await Promise.all([
      monetizationRepository.getMonetizationSettingsDb(client),
      monetizationRepository.listAdSlotsDb(client),
    ]);

    return {
      adsenseEnabled: Boolean(settings?.adsense_enabled),
      adsensePublisherId: resolvePublicAdsensePublisher(
        settings?.adsense_publisher_id ?? null,
      ),
      sponsoredPlacementsEnabled: settings?.sponsored_placements_enabled ?? true,
      defaultAffiliateDisclosure:
        settings?.default_affiliate_disclosure ?? DEFAULT_DISCLOSURE,
      slots: slots.map((slot) => ({
        slotKey: slot.slot_key,
        name: slot.name,
        placementSurface: slot.placement_surface as AdPlacementSurface,
        adsenseSlotId: slot.adsense_slot_id,
        adFormat: slot.ad_format as "auto" | "rectangle" | "horizontal" | "fluid",
        isEnabled: slot.is_enabled,
        minHeightPx: slot.min_height_px,
      })),
    };
  } catch {
    return {
      adsenseEnabled: false,
      adsensePublisherId: resolvePublicAdsensePublisher(null),
      sponsoredPlacementsEnabled: true,
      defaultAffiliateDisclosure: DEFAULT_DISCLOSURE,
      slots: [],
    };
  }
}

export async function getAdminMonetizationWorkspace(client: AppSupabaseClient) {
  const [settings, slots, conversions, marketplaces] = await Promise.all([
    monetizationRepository.getMonetizationSettingsDb(client),
    monetizationRepository.listAdSlotsDb(client),
    monetizationRepository.listRecentAffiliateConversionsDb(client, 40),
    marketplaceRepository.listActiveMarketplaces(client),
  ]);

  return {
    settings,
    slots,
    conversions,
    marketplaces,
    envPublisherIdConfigured: Boolean(resolvePublicAdsensePublisher(null)),
  };
}

export async function saveMonetizationSettingsWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: UpsertMonetizationSettingsInput;
}) {
  const saved = await monetizationRepository.upsertMonetizationSettingsDb(
    params.client,
    params.actorUserId,
    params.rawInput,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "MONETIZATION_SETTINGS_UPDATED",
    entityType: "monetization_settings",
    entityId: "default",
    status: "SUCCEEDED",
    payload: {
      adsenseEnabled: saved.adsense_enabled,
      hasPublisherId: Boolean(saved.adsense_publisher_id),
      sponsoredPlacementsEnabled: saved.sponsored_placements_enabled,
    },
  });

  return saved;
}

export async function saveAdSlotWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: UpsertAdSlotInput;
}) {
  const saved = await monetizationRepository.upsertAdSlotDb(
    params.client,
    params.actorUserId,
    params.rawInput,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "AD_SLOT_SAVED",
    entityType: "ad_slots",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      slotKey: saved.slot_key,
      placementSurface: saved.placement_surface,
      isEnabled: saved.is_enabled,
    },
  });

  return saved;
}

export async function reconcileAffiliateConversionWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: ReconcileAffiliateConversionInput;
}) {
  const saved = await monetizationRepository.upsertAffiliateConversionDb(
    params.client,
    params.actorUserId,
    params.rawInput,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "AFFILIATE_CONVERSION_RECONCILED",
    entityType: "affiliate_conversions",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      marketplaceId: saved.marketplace_id,
      externalOrderRef: saved.external_order_ref,
      conversionStatus: saved.conversion_status,
    },
  });

  return saved;
}
