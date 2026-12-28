import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Men's Clothing",
  description:
    "Browse shirts, T-shirts, polos, jeans, trousers, cargos, joggers, shorts, jackets, hoodies, innerwear, and ethnic wear.",
  canonicalPath: "/men/clothing",
});

export default function ClothingPage({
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
        title="Men's Clothing"
        description="Explore 12 clothing categories across shirts, everyday basics, denim, trousers, jackets, and seasonal layers."
        basePath="/men/clothing"
        department="clothing"
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          { label: "Clothing" },
        ]}
      />
    </Suspense>
  );
}
