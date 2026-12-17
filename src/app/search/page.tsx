import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";

export const metadata: Metadata = {
  title: "Search Drops",
  description:
    "Search across Dapper Drop clothing, shoes, accessories, and grooming fixtures.",
};

export default function SearchPage({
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
        title="Search Dapper Drop"
        description="Filter across all categories, brands, price ceilings, and discount thresholds."
        basePath="/search"
        searchParams={searchParams}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      />
    </Suspense>
  );
}
