import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";

export const metadata: Metadata = {
  title: "Featured Deals",
  description:
    "Browse sample markdown deals across men's clothing, footwear, accessories, and grooming.",
};

export default function DealsPage({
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
      <CatalogBrowseView
        title="Deals & Price Drops"
        description="Filter Phase 02 development fixtures by price ceiling, discount percentage, brand, or availability."
        basePath="/deals"
        searchParams={searchParams}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Deals" }]}
      />
    </Suspense>
  );
}
