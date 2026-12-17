import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { CompareProductsClient } from "@/features/catalog/components/compare-products-client";

export const metadata: Metadata = {
  title: "Compare Drops",
  description:
    "Compare prices, savings, availability, and fixture attributes side by side.",
};

export default function ComparePage() {
  return (
    <div className="dd-container space-y-6 py-6 sm:py-10">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Compare" }]} />

      <div className="space-y-2 rounded-2xl border border-border bg-white p-6">
        <span className="inline-flex rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
          Side-by-Side Comparison
        </span>
        <h1 className="dd-text-page-heading text-foreground">Compare Deals</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Evaluate pricing, stock state, and retailer handoffs across sample fixtures
          side by side.
        </p>
      </div>

      <CompareProductsClient />
    </div>
  );
}
