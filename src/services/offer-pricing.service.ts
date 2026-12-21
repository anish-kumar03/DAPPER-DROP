import type { Enums } from "@/lib/db/types";
import { ValidationError } from "@/utils/errors";

export type StockStatusEnum = Enums<"stock_status">;

/**
 * Converts a finite decimal price (up to 2 decimal places) to exact integer
 * minor units (paise / cents) to avoid floating-point drift in comparisons.
 */
export function toIntegerMinorUnits(amountDecimal: number): number {
  if (!Number.isFinite(amountDecimal) || amountDecimal <= 0) {
    throw new ValidationError("Price must be a finite positive number.", [
      { field: "price", message: "Must be > 0" },
    ]);
  }

  return Math.round(amountDecimal * 100);
}

/**
 * Computes integer discount percentage using integer minor-unit arithmetic.
 */
export function computeOfferDiscountPercent(
  mrpDecimal: number | null,
  sellingPriceDecimal: number,
): number {
  const sellingMinor = toIntegerMinorUnits(sellingPriceDecimal);
  if (mrpDecimal === null) {
    return 0;
  }

  const mrpMinor = toIntegerMinorUnits(mrpDecimal);
  if (mrpMinor < sellingMinor) {
    throw new ValidationError("MRP cannot be lower than selling price.", [
      { field: "mrp", message: "Must be >= sellingPrice" },
    ]);
  }

  return Math.round(((mrpMinor - sellingMinor) / mrpMinor) * 100);
}

/**
 * Determines the safe next stock status from an external marketplace check.
 *
 * Per architecture rules, an API or network failure MUST NEVER be interpreted as
 * OUT_OF_STOCK; failed checks record UNKNOWN with `apiCheckSucceeded: false`.
 */
export function resolveNextStockTransition(input: {
  previousStatus: StockStatusEnum | null;
  apiCheckSucceeded: boolean;
  reportedStatus: StockStatusEnum;
}): {
  previousStatus: StockStatusEnum | null;
  newStatus: StockStatusEnum;
  apiCheckSucceeded: boolean;
} {
  if (!input.apiCheckSucceeded) {
    return {
      previousStatus: input.previousStatus,
      newStatus: "UNKNOWN",
      apiCheckSucceeded: false,
    };
  }

  return {
    previousStatus: input.previousStatus,
    newStatus: input.reportedStatus,
    apiCheckSucceeded: true,
  };
}
