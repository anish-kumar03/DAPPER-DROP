import { cn } from "cn";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
import type { CurrencyCode } from "@/types/domain";
import { formatDiscountLabel, formatMinorUnits } from "@/utils/format";

interface PriceDisplayProps {
  originalPriceMinor: number;
  salePriceMinor: number;
  currency?: CurrencyCode;
  size?: "sm" | "md" | "lg";
  isFixture?: boolean;
  className?: string;
}

export function PriceDisplay({
  originalPriceMinor,
  salePriceMinor,
  currency = "INR",
  size = "md",
  isFixture = true,
  className,
}: PriceDisplayProps) {
  const { discountPercent, savingsMinor } = calculateDealMetrics(
    originalPriceMinor,
    salePriceMinor,
  );

  const saleSize =
    size === "lg" ? "text-2xl sm:text-3xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className={cn("dd-text-price text-foreground", saleSize)}>
          {formatMinorUnits(salePriceMinor, currency)}
        </span>
        {originalPriceMinor > salePriceMinor ? (
          <span className="dd-text-price text-xs font-normal text-muted-foreground line-through">
            {formatMinorUnits(originalPriceMinor, currency)}
          </span>
        ) : null}
        {discountPercent > 0 ? (
          <span className="rounded-md bg-[#FDEEEE] px-1.5 py-0.5 text-[11px] font-bold text-[#B92D2D]">
            {formatDiscountLabel(discountPercent)}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {savingsMinor > 0 ? (
          <span className="font-medium text-[#16865B]">
            Save {formatMinorUnits(savingsMinor, currency)}
          </span>
        ) : null}
        {isFixture ? <span>• Sample fixture price</span> : null}
      </div>
    </div>
  );
}
