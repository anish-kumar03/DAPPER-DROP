import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import {
  SEO_DEAL_BUCKETS,
  findDealBucketBySlug,
} from "@/features/deals/utils/deal-buckets";
import { NOINDEX_NOFOLLOW_ROBOTS, buildPublicPageMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return SEO_DEAL_BUCKETS.map((bucket) => ({ bucket: bucket.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ bucket: string }>;
}): Promise<Metadata> {
  const { bucket } = await params;
  const matched = findDealBucketBySlug(bucket);
  if (!matched) {
    return {
      title: "Deal Collection Unavailable",
      robots: NOINDEX_NOFOLLOW_ROBOTS,
    };
  }
  return buildPublicPageMetadata({
    title: matched.seoTitle,
    description: matched.seoDescription,
    canonicalPath: matched.href,
  });
}

async function DealBucketContent({
  params,
  searchParams,
}: {
  params: Promise<{ bucket: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { bucket } = await params;
  const matched = findDealBucketBySlug(bucket);
  if (!matched) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <CatalogBrowseView
        title={matched.title}
        description={matched.seoDescription}
        basePath={matched.href}
        forcedMaxPrice={matched.maxPriceInr}
        forcedMinDiscount={matched.minDiscountPercent}
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Deals", href: "/deals" },
          { label: matched.title },
        ]}
      />

      <section aria-label="Other budget deal brackets" className="dd-container pb-10">
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold text-foreground">
            Explore Other Deal Brackets &amp; Guides
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {SEO_DEAL_BUCKETS.map((other) => (
              <Link
                key={other.slug}
                href={other.href}
                aria-current={other.slug === matched.slug ? "page" : undefined}
                className={
                  other.slug === matched.slug
                    ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                {other.title}
              </Link>
            ))}
            <Link
              href="/guides"
              className="rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40] hover:bg-[#8FC9F4]/40"
            >
              Read Men&apos;s Buying Guides
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DealBucketPage({
  params,
  searchParams,
}: {
  params: Promise<{ bucket: string }>;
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
      <DealBucketContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
