import { toIntegerMinorUnits } from "@/services/offer-pricing.service";
import type { StockStatus } from "@/types/domain";

export type DealLifecycleStatus =
  "ACTIVE" | "EXPIRED" | "PAUSED" | "UNAVAILABLE" | "NEEDS_VERIFICATION";

export const DEFAULT_STALE_AFTER_HOURS = 24;

export interface OfferLifecycleEvaluationInput {
  readonly dealStatus?: DealLifecycleStatus | null;
  readonly isActive: boolean;
  readonly stockStatus: StockStatus;
  readonly lastCheckedAt?: string | null;
  readonly verifiedUntil?: string | null;
  readonly offerExpiry?: string | null;
  readonly staleAfterHours?: number | null;
}

export interface OfferLifecycleEvaluationResult {
  readonly effectiveLifecycle: DealLifecycleStatus;
  readonly isVerifiedFresh: boolean;
  readonly isStale: boolean;
  readonly effectiveStockStatus: StockStatus;
  readonly notice: string | null;
}

/**
 * Evaluates an offer's live lifecycle status and freshness window.
 * If an offer has not been re-verified within its freshness window, its stock
 * accuracy degrades honestly to UNKNOWN (`NEEDS_VERIFICATION`).
 */
export function resolveEffectiveOfferLifecycle(
  input: OfferLifecycleEvaluationInput,
  nowMs: number = Date.now(),
): OfferLifecycleEvaluationResult {
  if (!input.isActive || input.dealStatus === "PAUSED") {
    return {
      effectiveLifecycle: "PAUSED",
      isVerifiedFresh: false,
      isStale: false,
      effectiveStockStatus: "unknown",
      notice: "Offer paused by curation team.",
    };
  }

  if (input.offerExpiry) {
    const expiryMs = Date.parse(input.offerExpiry);
    if (Number.isFinite(expiryMs) && expiryMs <= nowMs) {
      return {
        effectiveLifecycle: "EXPIRED",
        isVerifiedFresh: false,
        isStale: false,
        effectiveStockStatus: "unknown",
        notice: "Offer validity window has expired.",
      };
    }
  }

  if (input.dealStatus === "EXPIRED") {
    return {
      effectiveLifecycle: "EXPIRED",
      isVerifiedFresh: false,
      isStale: false,
      effectiveStockStatus: "unknown",
      notice: "Offer marked expired.",
    };
  }

  if (input.dealStatus === "UNAVAILABLE") {
    return {
      effectiveLifecycle: "UNAVAILABLE",
      isVerifiedFresh: false,
      isStale: false,
      effectiveStockStatus: "out_of_stock",
      notice: "Offer unavailable on partner marketplace.",
    };
  }

  if (input.dealStatus === "NEEDS_VERIFICATION") {
    return {
      effectiveLifecycle: "NEEDS_VERIFICATION",
      isVerifiedFresh: false,
      isStale: true,
      effectiveStockStatus: "unknown",
      notice: "Verification pending — last partner check is stale.",
    };
  }

  if (input.verifiedUntil) {
    const verifiedUntilMs = Date.parse(input.verifiedUntil);
    if (Number.isFinite(verifiedUntilMs) && verifiedUntilMs <= nowMs) {
      return {
        effectiveLifecycle: "NEEDS_VERIFICATION",
        isVerifiedFresh: false,
        isStale: true,
        effectiveStockStatus: "unknown",
        notice: "Verification window elapsed; awaiting next partner check.",
      };
    }
  }

  const maxAgeHours =
    typeof input.staleAfterHours === "number" && input.staleAfterHours > 0
      ? input.staleAfterHours
      : DEFAULT_STALE_AFTER_HOURS;

  if (input.lastCheckedAt) {
    const checkedMs = Date.parse(input.lastCheckedAt);
    if (
      Number.isFinite(checkedMs) &&
      nowMs - checkedMs > maxAgeHours * 60 * 60 * 1000
    ) {
      return {
        effectiveLifecycle: "NEEDS_VERIFICATION",
        isVerifiedFresh: false,
        isStale: true,
        effectiveStockStatus: "unknown",
        notice: `Not verified within the past ${maxAgeHours} hours.`,
      };
    }
  }

  return {
    effectiveLifecycle: "ACTIVE",
    isVerifiedFresh: true,
    isStale: false,
    effectiveStockStatus: input.stockStatus,
    notice: null,
  };
}

export type PriceTransitionType =
  "INITIAL" | "PRICE_DROP" | "PRICE_INCREASE" | "MRP_CHANGE" | "NO_CHANGE";

export interface PriceTransitionResult {
  readonly shouldRecordHistory: boolean;
  readonly changeType: PriceTransitionType;
  readonly dealEventType: "PRICE_DROP" | "PRICE_INCREASE" | null;
  readonly previousSellingMinor: number | null;
  readonly newSellingMinor: number;
  readonly previousMrpMinor: number | null;
  readonly newMrpMinor: number | null;
}

/**
 * Compares previous vs next offer prices using exact integer minor units so
 * identical re-syncs never create duplicate price_history rows.
 */
export function evaluateDealPriceTransition(params: {
  previousSellingDecimal: number | null;
  previousMrpDecimal: number | null;
  nextSellingDecimal: number;
  nextMrpDecimal: number | null;
}): PriceTransitionResult {
  const newSellingMinor = toIntegerMinorUnits(params.nextSellingDecimal);
  const newMrpMinor =
    params.nextMrpDecimal !== null ? toIntegerMinorUnits(params.nextMrpDecimal) : null;

  if (params.previousSellingDecimal === null) {
    return {
      shouldRecordHistory: true,
      changeType: "INITIAL",
      dealEventType: null,
      previousSellingMinor: null,
      newSellingMinor,
      previousMrpMinor: null,
      newMrpMinor,
    };
  }

  const previousSellingMinor = toIntegerMinorUnits(params.previousSellingDecimal);
  const previousMrpMinor =
    params.previousMrpDecimal !== null
      ? toIntegerMinorUnits(params.previousMrpDecimal)
      : null;

  if (newSellingMinor < previousSellingMinor) {
    return {
      shouldRecordHistory: true,
      changeType: "PRICE_DROP",
      dealEventType: "PRICE_DROP",
      previousSellingMinor,
      newSellingMinor,
      previousMrpMinor,
      newMrpMinor,
    };
  }

  if (newSellingMinor > previousSellingMinor) {
    return {
      shouldRecordHistory: true,
      changeType: "PRICE_INCREASE",
      dealEventType: "PRICE_INCREASE",
      previousSellingMinor,
      newSellingMinor,
      previousMrpMinor,
      newMrpMinor,
    };
  }

  if (previousMrpMinor !== newMrpMinor) {
    return {
      shouldRecordHistory: true,
      changeType: "MRP_CHANGE",
      dealEventType: null,
      previousSellingMinor,
      newSellingMinor,
      previousMrpMinor,
      newMrpMinor,
    };
  }

  return {
    shouldRecordHistory: false,
    changeType: "NO_CHANGE",
    dealEventType: null,
    previousSellingMinor,
    newSellingMinor,
    previousMrpMinor,
    newMrpMinor,
  };
}
