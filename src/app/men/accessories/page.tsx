import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Men's Accessories",
  description:
    "Explore belts, wallets, watches, ties, bags, and polarized sunglasses curated for daily carry.",
  canonicalPath: "/men/accessories",
});

export default function AccessoriesPage({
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
        title="Men's Accessories"
        description="Shop full-grain belts, slim RFID wallets, minimalist watches, ties, bags, and UV400 sunglasses."
        basePath="/men/accessories"
        department="accessories"
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          { label: "Accessories" },
        ]}
      />
    </Suspense>
  );
}
