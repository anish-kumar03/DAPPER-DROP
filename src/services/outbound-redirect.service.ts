import "server-only";

import { createHash } from "node:crypto";
import { getPublicEnv } from "@/config/env.public";
import { getServerEnv } from "@/config/env.server";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { uuidSchema } from "@/lib/validation/database.schema";
import { offerRepository } from "@/repositories";
import { logger } from "@/services/logger.service";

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

export async function resolveAndTrackOutboundOffer(params: {
  offerId: string;
  userId?: string | null;
  referrer?: string | null;
  clientKey?: string | null;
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

  await offerRepository.recordOutboundClick(adminClient, {
    userId: params.userId ?? null,
    productId: product.id,
    offerId: offer.id,
    marketplaceId: marketplace.id,
    sessionHash: buildAnonymousSessionHash(params.clientKey),
    referrerPath: sanitizeReferrerPath(params.referrer),
  });

  return {
    status: "REDIRECT",
    destinationUrl: offer.affiliate_url,
    offerId: offer.id,
    productId: product.id,
    marketplaceName: marketplace.name,
    productTitle: product.title,
  };
}
