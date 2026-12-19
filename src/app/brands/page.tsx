import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { EmptyState } from "@/components/common/empty-state";
import { ProductGridSkeleton } from "@/components/common/skeletons";
import { JsonLd } from "@/components/seo/json-ld";
import { BrandCard } from "@/features/catalog/components/brand-card";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/seo/structured-data";
import { getBrandsCatalogData } from "@/services/discovery.service";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Brands Directory",
  description:
    "Explore verified menswear, footwear, accessories, and grooming brands tracked by Dapper Drop.",
  canonicalPath: "/brands",
});

async function BrandsDirectoryContent() {
  const { dataMode, brands } = await getBrandsCatalogData();
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Brands" }];

  return (
    <div className="dd-container space-y-6 py-8">
      <JsonLd
        data={[
          buildBreadcrumbListJsonLd(breadcrumbs, "/brands"),
          buildCollectionPageJsonLd({
            name: "Featured Brands Directory",
            description:
              "Explore verified menswear, footwear, accessory, and grooming brands on Dapper Drop.",
            path: "/brands",
          }),
        ]}
      />
      <Breadcrumb items={breadcrumbs} />

      <header className="space-y-3 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <span className="inline-flex rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold text-[#172B40] uppercase">
          {dataMode === "database"
            ? "Active Brand Directory"
            : "Development UI Fixture Directory"}
        </span>
        <h1 className="dd-text-page-heading text-foreground">Featured Brands</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Discover menswear, footwear, accessory, and skincare labels indexed by Dapper
          Drop. Select any brand to inspect matching active drops.
        </p>
        <div className="pt-1">
          <Link
            href="/guides"
            className="text-xs font-semibold text-[#172B40] underline underline-offset-4 hover:text-[#2C6B9E]"
          >
            Compare fit and craftsmanship in our Editorial Guides
          </Link>
        </div>
      </header>

      {brands.length === 0 ? (
        <EmptyState
          title="No active brands published yet"
          description="Brands added and activated in the Admin CMS will populate here automatically."
          actionLabel="Browse Deals"
          actionHref="/deals"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => (
            <BrandCard key={brand.id} brand={brand} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BrandsPage() {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <ProductGridSkeleton count={6} />
        </div>
      }
    >
      <BrandsDirectoryContent />
    </Suspense>
  );
}
