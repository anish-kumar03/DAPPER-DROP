import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";

export const metadata: Metadata = {
  title: "Men's Grooming",
  description:
    "Explore skincare, face wash, moisturizers, sunscreen, haircare, perfumes, trimmers, and grooming kits.",
};

export default function GroomingPage({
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
        title="Men's Grooming"
        description="Browse daily cleansers, invisible matte SPF, moisturizers, haircare, Eau de Parfums, and precision trimmers."
        basePath="/men/grooming"
        department="grooming"
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          { label: "Grooming" },
        ]}
      />
    </Suspense>
  );
}
