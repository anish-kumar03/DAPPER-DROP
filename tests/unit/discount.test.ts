import { describe, expect, it } from "vitest";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
import { ValidationError } from "@/utils/errors";
import { formatDiscountLabel, formatMinorUnits } from "@/utils/format";

describe("Deal metrics & formatting utilities", () => {
  it("computes savings, discount percentage, and meaningful markdown flag", () => {
    const metrics = calculateDealMetrics(499900, 299900, 15);
    expect(metrics).toEqual({
      originalPriceMinor: 499900,
      salePriceMinor: 299900,
      savingsMinor: 200000,
      discountPercent: 40,
      isMeaningfulMarkdown: true,
    });
  });

  it("flags small markdowns below threshold as non-meaningful", () => {
    const metrics = calculateDealMetrics(100000, 95000, 15);
    expect(metrics.discountPercent).toBe(5);
    expect(metrics.isMeaningfulMarkdown).toBe(false);
  });

  it("rejects sale prices exceeding original price", () => {
    expect(() => calculateDealMetrics(100000, 120000)).toThrow(ValidationError);
  });

  it("rejects non-positive prices", () => {
    expect(() => calculateDealMetrics(0, 1000)).toThrow(ValidationError);
    expect(() => calculateDealMetrics(1000, -100)).toThrow(ValidationError);
  });

  it("formats INR minor units and discount badges consistently", () => {
    expect(formatMinorUnits(249900, "INR")).toContain("2,499");
    expect(formatDiscountLabel(35.4)).toBe("35% OFF");
  });
});
