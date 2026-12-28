import type { CurrencyCode } from "@/types/domain";

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  INR: "en-IN",
  USD: "en-US",
};

/**
 * Formats integer minor units (paise/cents) into a localized currency string.
 */
export function formatMinorUnits(
  amountMinor: number,
  currency: CurrencyCode = "INR",
): string {
  if (!Number.isFinite(amountMinor) || amountMinor < 0) {
    throw new RangeError("Currency amount must be a non-negative finite number.");
  }

  const locale = CURRENCY_LOCALES[currency];
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
  }).format(amountMinor / 100);
}

/**
 * Formats an integer discount percentage between 0 and 100.
 */
export function formatDiscountLabel(discountPercent: number): string {
  if (
    !Number.isFinite(discountPercent) ||
    discountPercent < 0 ||
    discountPercent > 100
  ) {
    throw new RangeError("Discount percentage must be between 0 and 100.");
  }

  return `${Math.round(discountPercent)}% OFF`;
}
