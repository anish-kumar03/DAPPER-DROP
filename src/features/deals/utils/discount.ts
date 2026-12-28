import { ValidationError } from "@/utils/errors";

export interface DealPriceMetrics {
  readonly originalPriceMinor: number;
  readonly salePriceMinor: number;
  readonly savingsMinor: number;
  readonly discountPercent: number;
  readonly isMeaningfulMarkdown: boolean;
}

/**
 * Pure domain calculation for deal savings and discount percentage.
 * Kept isolated from UI components per AGENTS.md.
 */
export function calculateDealMetrics(
  originalPriceMinor: number,
  salePriceMinor: number,
  minimumMarkdownPercent = 10,
): DealPriceMetrics {
  if (!Number.isInteger(originalPriceMinor) || originalPriceMinor <= 0) {
    throw new ValidationError(
      "Original price must be a positive integer in minor units.",
      [{ field: "originalPriceMinor", message: "Must be > 0" }],
    );
  }

  if (!Number.isInteger(salePriceMinor) || salePriceMinor <= 0) {
    throw new ValidationError("Sale price must be a positive integer in minor units.", [
      { field: "salePriceMinor", message: "Must be > 0" },
    ]);
  }

  if (salePriceMinor > originalPriceMinor) {
    throw new ValidationError("Sale price cannot exceed original price.", [
      { field: "salePriceMinor", message: "Must be <= originalPriceMinor" },
    ]);
  }

  const savingsMinor = originalPriceMinor - salePriceMinor;
  const discountPercent = Math.round((savingsMinor / originalPriceMinor) * 100);

  return {
    originalPriceMinor,
    salePriceMinor,
    savingsMinor,
    discountPercent,
    isMeaningfulMarkdown: discountPercent >= minimumMarkdownPercent,
  };
}
