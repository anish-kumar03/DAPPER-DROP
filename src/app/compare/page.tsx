import { Suspense } from "react";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CompareProductsClient } from "@/features/catalog/components/compare-products-client";
import { NOINDEX_FOLLOW_ROBOTS } from "@/lib/seo/metadata";
import { getComparisonCatalogData } from "@/services/discovery.service";

export const metadata: Metadata = {
  title: "Compare Deals",
  description:
    "Side-by-side price, discount, specification, rating, and retailer comparison.",
  robots: NOINDEX_FOLLOW_ROBOTS,
};

async function CompareContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawIds = params.ids;
  const joined = Array.isArray(rawIds) ? rawIds.join(",") : (rawIds ?? "");
  const requestedIds = joined
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 4);

  const data = await getComparisonCatalogData(requestedIds);

  return (
    <div className="dd-container space-y-6 py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Compare" }]} />

      <header className="space-y-2 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <span className="inline-flex rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold text-[#172B40] uppercase">
          Side-by-Side Comparison
        </span>
        <h1 className="dd-text-page-heading text-foreground">Compare Deals</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Evaluate brand pricing, MRP, discounts, specifications, variant sizes,
          retailers, and recorded price history side-by-side with automatic category
          compatibility checks.
        </p>
      </header>

      <CompareProductsClient
        initialItems={data.selectedItems}
        availableOptions={data.availableOptions}
        dataMode={data.dataMode}
      />
    </div>
  );
}

export default function ComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <SearchPageSkeleton />
        </div>
      }
    >
      <CompareContent searchParams={searchParams} />
    </Suspense>
  );
}
