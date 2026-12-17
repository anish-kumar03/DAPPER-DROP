import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";

export const metadata: Metadata = {
  title: "Men's Shoes",
  description:
    "Discover sneakers, casual shoes, formal shoes, sports runners, loafers, sandals, slides, and clogs.",
};

export default function ShoesPage({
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
        title="Men's Shoes"
        description="Browse sneakers, runners, formal Oxfords, loafers, sandals, slides, and contoured clogs."
        basePath="/men/shoes"
        department="shoes"
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          { label: "Shoes" },
        ]}
      />
    </Suspense>
  );
}
