import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { SEO_DEAL_BUCKETS } from "@/features/deals/utils/deal-buckets";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Featured Deals & Verified Markdowns",
  description:
    "Browse verified deals across men's clothing, sneakers, accessories, and daily grooming on Dapper Drop.",
  canonicalPath: "/deals",
});

export default function DealsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="space-y-4">
      <div className="dd-container pt-6">
        <nav
          aria-label="Budget deal brackets"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-white px-4 py-3 text-xs"
        >
          <span className="font-semibold text-muted-foreground">Browse by budget:</span>
          {SEO_DEAL_BUCKETS.map((bucket) => (
            <Link
              key={bucket.slug}
              href={bucket.href}
              className="rounded-full border border-border bg-[#F7FAFD] px-3 py-1 font-semibold text-[#172B40] transition-colors hover:border-[#8FC9F4] hover:bg-[#EAF5FF]"
            >
              {bucket.title}
            </Link>
          ))}
        </nav>
      </div>

      <Suspense
        fallback={
          <div className="dd-container py-8">
            <SearchPageSkeleton />
          </div>
        }
      >
        <CatalogBrowseView
          title="Deals & Price Drops"
          description="Filter active offers and price reductions across clothing, footwear, accessories, and grooming."
          basePath="/deals"
          searchParams={searchParams}
          breadcrumbs={[{ label: "Home", href: "/" }, { label: "Deals" }]}
        />
      </Suspense>
    </div>
  );
}
