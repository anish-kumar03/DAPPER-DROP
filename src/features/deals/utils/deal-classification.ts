import type { DealLifecycleStatus } from "@/features/deals/utils/deal-lifecycle";
import type { StockStatus } from "@/types/domain";

export type EditorialDealLabelCode = "BEST_DEAL" | "EDITORS_PICK" | "LIMITED_OFFER";

export type DealClassificationLabel =
  | "Best Deal"
  | "Trending"
  | "Budget Pick"
  | "New Arrival"
  | "Editor's Pick"
  | "Price Drop"
  | "Limited Offer";

export interface DealClassificationInput {
  readonly isFixture?: boolean;
  readonly dealStatus?: DealLifecycleStatus | null;
  readonly isVerifiedFresh?: boolean;
  readonly stockStatus: StockStatus;
  readonly salePriceMinor: number;
  readonly discountPercent: number;
  readonly featuredStatus?: "NONE" | "FEATURED" | "TRENDING" | "HERO";
  readonly editorialLabels?: readonly string[];
  readonly trendingScore?: number;
  readonly hasRecentPriceDrop?: boolean;
  readonly publishedAt?: string | null;
  readonly offerExpiry?: string | null;
  readonly evaluatedAtMs?: number;
}

const BUDGET_PICK_CEILING_MINOR = 199_900;
const NEW_ARRIVAL_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const LIMITED_OFFER_HORIZON_MS = 72 * 60 * 60 * 1000;

/**
 * Assigns customer-facing classification badges strictly from verified real data
 * or explicit admin editorial choices. Never emits unverified promotional labels.
 */
export function classifyDealLabels(
  input: DealClassificationInput,
  nowMs?: number,
): DealClassificationLabel[] {
  if (input.isFixture) {
    return [];
  }

  const effectiveNowMs = nowMs ?? input.evaluatedAtMs;
  const labels: DealClassificationLabel[] = [];
  const editorial = new Set(input.editorialLabels ?? []);
  const verifiedActive =
    (input.isVerifiedFresh ?? true) && (input.dealStatus ?? "ACTIVE") === "ACTIVE";

  if (editorial.has("EDITORS_PICK")) {
    labels.push("Editor's Pick");
  }

  if (
    editorial.has("BEST_DEAL") ||
    (verifiedActive && input.stockStatus === "in_stock" && input.discountPercent >= 35)
  ) {
    labels.push("Best Deal");
  }

  if ((input.trendingScore ?? 0) >= 3 || input.featuredStatus === "TRENDING") {
    labels.push("Trending");
  }

  if (verifiedActive && input.hasRecentPriceDrop) {
    labels.push("Price Drop");
  }

  if (
    verifiedActive &&
    input.salePriceMinor > 0 &&
    input.salePriceMinor <= BUDGET_PICK_CEILING_MINOR
  ) {
    labels.push("Budget Pick");
  }

  if (input.publishedAt && typeof effectiveNowMs === "number") {
    const publishedMs = Date.parse(input.publishedAt);
    if (
      Number.isFinite(publishedMs) &&
      effectiveNowMs >= publishedMs &&
      effectiveNowMs - publishedMs <= NEW_ARRIVAL_WINDOW_MS
    ) {
      labels.push("New Arrival");
    }
  }

  let hasNearExpiry = false;
  if (verifiedActive && input.offerExpiry && typeof effectiveNowMs === "number") {
    const expiryMs = Date.parse(input.offerExpiry);
    if (
      Number.isFinite(expiryMs) &&
      expiryMs > effectiveNowMs &&
      expiryMs - effectiveNowMs <= LIMITED_OFFER_HORIZON_MS
    ) {
      hasNearExpiry = true;
    }
  }
  if (editorial.has("LIMITED_OFFER") || hasNearExpiry) {
    labels.push("Limited Offer");
  }

  return labels;
}
