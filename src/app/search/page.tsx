import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { NOINDEX_FOLLOW_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Search Catalog",
  description:
    "Server-side full-text search across menswear, footwear, accessories, and grooming deals.",
  robots: NOINDEX_FOLLOW_ROBOTS,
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
        title="Search Dapper Drop Catalog"
        description="Search by garment type, brand, material specifications, category, price bracket, discount, size, colour, or marketplace."
        basePath="/search"
        searchParams={searchParams}
        showPopularSearches
        recordSearchHistory
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      />
    </Suspense>
  );
}
