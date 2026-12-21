import type { CurrencyCode } from "@/types/domain";
import { formatMinorUnits } from "@/utils/format";

export const MIN_OBSERVATIONS_FOR_WINDOW_LOW = 5;
export const MIN_COVERAGE_DAYS_FOR_WINDOW_LOW = 14;

export interface PriceHistoryObservationInput {
  readonly previousPriceMinor: number | null;
  readonly newPriceMinor: number;
  readonly observedAt: string;
}

export interface PriceHistorySummary {
  readonly observationCount: number;
  readonly firstObservedAt: string | null;
  readonly lastObservedAt: string | null;
  readonly coverageDays: number;
  readonly lowestRecordedMinor: number | null;
  readonly highestRecordedMinor: number | null;
  readonly hasSufficientHistoryForWindowLow: boolean;
  readonly isLowestInTrackedWindow: boolean;
  readonly coverageSummary: string;
  readonly windowLowDisclaimer: string;
}

/**
 * Summarizes recorded price history conservatively so Dapper Drop never claims an
 * unverified "all-time lowest price" from sparse or short-window observations.
 */
export function summarizePriceHistory(
  points: readonly PriceHistoryObservationInput[],
  currentSellingMinor: number | null,
  currency: CurrencyCode = "INR",
): PriceHistorySummary {
  if (points.length === 0) {
    return {
      observationCount: 0,
      firstObservedAt: null,
      lastObservedAt: null,
      coverageDays: 0,
      lowestRecordedMinor: null,
      highestRecordedMinor: null,
      hasSufficientHistoryForWindowLow: false,
      isLowestInTrackedWindow: false,
      coverageSummary: "No verified price observations recorded yet.",
      windowLowDisclaimer:
        "Historical price comparisons require multiple timestamped observations over time.",
    };
  }

  const timestamps = points
    .map((p) => ({ raw: p.observedAt, ms: Date.parse(p.observedAt) }))
    .filter((t) => Number.isFinite(t.ms))
    .sort((a, b) => a.ms - b.ms);

  const firstObservedAt = timestamps[0]?.raw ?? null;
  const lastObservedAt = timestamps[timestamps.length - 1]?.raw ?? null;

  const spanMs =
    timestamps.length >= 2
      ? timestamps[timestamps.length - 1]!.ms - timestamps[0]!.ms
      : 0;
  const coverageDays = Math.max(1, Math.ceil(spanMs / (24 * 60 * 60 * 1000)));

  const recordedValues: number[] = [];
  for (const point of points) {
    if (point.newPriceMinor > 0) {
      recordedValues.push(point.newPriceMinor);
    }
    if (point.previousPriceMinor !== null && point.previousPriceMinor > 0) {
      recordedValues.push(point.previousPriceMinor);
    }
  }

  const lowestRecordedMinor =
    recordedValues.length > 0 ? Math.min(...recordedValues) : null;
  const highestRecordedMinor =
    recordedValues.length > 0 ? Math.max(...recordedValues) : null;

  const hasSufficientHistoryForWindowLow =
    points.length >= MIN_OBSERVATIONS_FOR_WINDOW_LOW &&
    coverageDays >= MIN_COVERAGE_DAYS_FOR_WINDOW_LOW;

  const isLowestInTrackedWindow =
    hasSufficientHistoryForWindowLow &&
    currentSellingMinor !== null &&
    currentSellingMinor > 0 &&
    lowestRecordedMinor !== null &&
    currentSellingMinor <= lowestRecordedMinor;

  const firstDateLabel = firstObservedAt
    ? new Date(firstObservedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
    : "Unknown";
  const lastDateLabel = lastObservedAt
    ? new Date(lastObservedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })
    : "Unknown";

  const coverageSummary = `${points.length} recorded ${
    points.length === 1 ? "observation" : "observations"
  } covering ${coverageDays} ${
    coverageDays === 1 ? "day" : "days"
  } (${firstDateLabel} – ${lastDateLabel}).`;

  const windowLowDisclaimer =
    isLowestInTrackedWindow && lowestRecordedMinor !== null
      ? `Matches lowest price (${formatMinorUnits(lowestRecordedMinor, currency)}) recorded across this ${coverageDays}-day verified tracking window.`
      : hasSufficientHistoryForWindowLow && lowestRecordedMinor !== null
        ? `Lowest price observed in the ${coverageDays}-day window: ${formatMinorUnits(lowestRecordedMinor, currency)}.`
        : `Insufficient tracking span (${coverageDays}d, ${points.length} observations) to assert a historical window low.`;

  return {
    observationCount: points.length,
    firstObservedAt,
    lastObservedAt,
    coverageDays,
    lowestRecordedMinor,
    highestRecordedMinor,
    hasSufficientHistoryForWindowLow,
    isLowestInTrackedWindow,
    coverageSummary,
    windowLowDisclaimer,
  };
}
