import "server-only";

import { createHash } from "node:crypto";
import { getPublicEnv } from "@/config/env.public";
import { getServerEnv } from "@/config/env.server";
import {
  ACQUISITION_CHANNELS,
  buildAttributedDestinationUrl,
  type AcquisitionChannel,
} from "@/lib/analytics/attribution";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { uuidSchema } from "@/lib/validation/database.schema";
import { offerRepository } from "@/repositories";
import { logger } from "@/services/logger.service";

const RECENT_REDIRECT_CACHE = new Map<string, number>();
const DUPLICATE_CLICK_COOLDOWN_MS = 5000;
const MAX_REDIRECT_CACHE = 400;

export type OutboundResolutionResult =
  | {
      status: "REDIRECT";
      destinationUrl: string;
      offerId: string;
      productId: string;
      marketplaceName: string;
      productTitle: string;
    }
  | { status: "NOT_FOUND"; reason: string }
  | { status: "UNAVAILABLE"; reason: string; productSlug?: string | null }
  | { status: "EXPIRED"; reason: string; productSlug?: string | null }
  | { status: "INVALID_DESTINATION"; reason: string }
  | { status: "SERVICE_UNCONFIGURED"; reason: string };

/**
 * Enforces an exact hostname allowlist against marketplace-approved domains
 * to eliminate arbitrary open-redirect abuse on `/go/[offerId]`.
 */
export function isApprovedRedirectDestination(
  rawUrl: string,
  allowedHosts: readonly string[],
  fallbackBaseUrl?: string,
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  const normalizedHost = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!normalizedHost) {
    return false;
  }

  const hostPool = [...allowedHosts];
  if (hostPool.length === 0 && fallbackBaseUrl) {
    try {
      hostPool.push(new URL(fallbackBaseUrl).hostname);
    } catch {
      return false;
    }
  }

  return hostPool.some((entry) => {
    const allowed = entry.trim().toLowerCase().replace(/\.+$/, "");
    if (!allowed) {
      return false;
    }
    return normalizedHost === allowed || normalizedHost.endsWith(`.${allowed}`);
  });
}

function buildAnonymousSessionHash(rawKey: string | null | undefined): string | null {
  if (!rawKey) {
    return null;
  }
  return createHash("sha256").update(rawKey).digest("hex").slice(0, 32);
}

function sanitizeReferrerPath(rawReferer: string | null | undefined): string | null {
  if (!rawReferer) {
    return null;
  }
  try {
    const parsed = new URL(rawReferer);
    return parsed.pathname.slice(0, 200);
  } catch {
    return rawReferer.startsWith("/") ? rawReferer.slice(0, 200) : null;
  }
}

function parseRedirectAttributionQuery(requestUrl: string | null | undefined): {
  sourcePage: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  acquisitionChannel: AcquisitionChannel;
  attributionId: string | null;
} {
  const defaults = {
    sourcePage: null,
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    utmContent: null,
    acquisitionChannel: "direct" as AcquisitionChannel,
    attributionId: null,
  };
  if (!requestUrl) {
    return defaults;
  }

  try {
    const parsed = new URL(requestUrl);
    const sp = parsed.searchParams;
    const rawSrc = sp.get("src")?.trim() ?? "";
    const sourcePage = rawSrc.startsWith("/") ? rawSrc.slice(0, 240) : null;
    const chRaw = sp.get("ch")?.trim() ?? "";
    const acquisitionChannel = (ACQUISITION_CHANNELS as readonly string[]).includes(
      chRaw,
    )
      ? (chRaw as AcquisitionChannel)
      : "direct";

    return {
      sourcePage,
      utmSource: sp.get("utm_source")?.trim().slice(0, 100) || null,
      utmMedium: sp.get("utm_medium")?.trim().slice(0, 100) || null,
      utmCampaign: sp.get("utm_campaign")?.trim().slice(0, 120) || null,
      utmContent: sp.get("utm_content")?.trim().slice(0, 120) || null,
      acquisitionChannel,
      attributionId: sp.get("aid")?.trim().slice(0, 64) || null,
    };
  } catch {
    return defaults;
  }
}

function shouldRecordOutboundClickOnce(
  dedupeKey: string | null,
  nowMs: number,
): boolean {
  if (!dedupeKey) {
    return true;
  }
  const previous = RECENT_REDIRECT_CACHE.get(dedupeKey);
  if (previous !== undefined && nowMs - previous < DUPLICATE_CLICK_COOLDOWN_MS) {
    return false;
  }
  if (RECENT_REDIRECT_CACHE.size >= MAX_REDIRECT_CACHE) {
    const oldest = RECENT_REDIRECT_CACHE.keys().next().value;
    if (oldest !== undefined) {
      RECENT_REDIRECT_CACHE.delete(oldest);
    }
  }
  RECENT_REDIRECT_CACHE.set(dedupeKey, nowMs);
  return true;
}

export async function resolveAndTrackOutboundOffer(params: {
  offerId: string;
  userId?: string | null;
  referrer?: string | null;
  requestUrl?: string | null;
  clientKey?: string | null;
  consentGranted?: boolean;
  nowMs?: number;
}): Promise<OutboundResolutionResult> {
  const validOfferId = uuidSchema.safeParse(params.offerId);
  if (!validOfferId.success) {
    return { status: "NOT_FOUND", reason: "Offer identifier is invalid." };
  }

  const pubEnv = getPublicEnv();
  const srvEnv = getServerEnv();
  if (!pubEnv.NEXT_PUBLIC_SUPABASE_URL || !srvEnv.SUPABASE_SERVICE_ROLE_KEY) {
    logger.warn("Outbound redirect deferred because Supabase credentials are absent", {
      offerId: validOfferId.data,
    });
    return {
      status: "SERVICE_UNCONFIGURED",
      reason:
        "Live affiliate offer verification is currently unavailable because marketplace database credentials are not configured.",
    };
  }

  const adminClient = createSupabaseAdminClient();
  const offer = await offerRepository.getOfferForOutboundRedirect(
    adminClient,
    validOfferId.data,
  );

  if (!offer) {
    return { status: "NOT_FOUND", reason: "Requested offer does not exist." };
  }

  const product = offer.product;
  const marketplace = offer.marketplace;

  if (
    !product ||
    !marketplace ||
    !marketplace.is_active ||
    !offer.is_active ||
    offer.is_demo ||
    product.is_demo ||
    product.publishing_status !== "PUBLISHED" ||
    offer.sync_status === "PAUSED" ||
    offer.deal_status === "PAUSED" ||
    offer.deal_status === "UNAVAILABLE"
  ) {
    return {
      status: "UNAVAILABLE",
      reason: "This partner offer is currently inactive or unavailable.",
      productSlug: product?.slug ?? null,
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const expiryMs = offer.offer_expiry ? new Date(offer.offer_expiry).getTime() : null;
  if (
    offer.deal_status === "EXPIRED" ||
    (expiryMs !== null && Number.isFinite(expiryMs) && expiryMs <= nowMs)
  ) {
    return {
      status: "EXPIRED",
      reason: "This deal offer has expired on Dapper Drop.",
      productSlug: product.slug,
    };
  }

  if (
    !isApprovedRedirectDestination(
      offer.affiliate_url,
      marketplace.allowed_redirect_hosts,
      marketplace.base_url,
    )
  ) {
    logger.warn("Blocked unapproved outbound affiliate redirect host", {
      offerId: offer.id,
      marketplaceCode: marketplace.code,
    });
    return {
      status: "INVALID_DESTINATION",
      reason: "Destination URL does not match an approved marketplace domain.",
    };
  }

  const sanitizedReferrer = sanitizeReferrerPath(params.referrer);
  const queryAttr = parseRedirectAttributionQuery(params.requestUrl);
  const consentGranted = Boolean(params.consentGranted);
  const sessionHash = consentGranted
    ? buildAnonymousSessionHash(params.clientKey)
    : null;
  const dedupeKey = sessionHash
    ? `${sessionHash}:${offer.id}`
    : params.userId
      ? `${params.userId}:${offer.id}`
      : null;

  if (shouldRecordOutboundClickOnce(dedupeKey, nowMs)) {
    await offerRepository.recordOutboundClick(adminClient, {
      userId: params.userId ?? null,
      productId: product.id,
      offerId: offer.id,
      marketplaceId: marketplace.id,
      categoryId: product.category_id,
      sessionHash,
      referrerPath: sanitizedReferrer,
      sourcePage: queryAttr.sourcePage ?? sanitizedReferrer,
      utmSource: queryAttr.utmSource,
      utmMedium: queryAttr.utmMedium,
      utmCampaign: queryAttr.utmCampaign,
      utmContent: queryAttr.utmContent,
      acquisitionChannel: queryAttr.acquisitionChannel,
      attributionId: queryAttr.attributionId,
      consentGranted,
    });
  }

  const destinationUrl = buildAttributedDestinationUrl({
    destinationUrl: offer.affiliate_url,
    marketplaceCode: marketplace.code,
    attributionId: queryAttr.attributionId,
  });

  return {
    status: "REDIRECT",
    destinationUrl,
    offerId: offer.id,
    productId: product.id,
    marketplaceName: marketplace.name,
    productTitle: product.title,
  };
}
