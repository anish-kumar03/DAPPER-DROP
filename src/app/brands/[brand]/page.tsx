import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { DEMO_FIXTURE_BRANDS } from "@/features/catalog/data/fixtures";
import { NOINDEX_NOFOLLOW_ROBOTS, buildPublicPageMetadata } from "@/lib/seo/metadata";
import { getBrandBySlugDiscovery } from "@/services/discovery.service";

export function generateStaticParams() {
  return DEMO_FIXTURE_BRANDS.map((brand) => ({ brand: brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string }>;
}): Promise<Metadata> {
  const { brand: slug } = await params;
  const { brand } = await getBrandBySlugDiscovery(slug);
  if (!brand) {
    return {
      title: "Brand Unavailable",
      robots: NOINDEX_NOFOLLOW_ROBOTS,
    };
  }

  const description =
    brand.seoDescription ??
    brand.description ??
    `Explore verified ${brand.name} clothing, footwear, accessories, and grooming offers tracked by Dapper Drop.`;

  return buildPublicPageMetadata({
    title: `${brand.name} — Men's Deals & Catalog`,
    description,
    canonicalPath: `/brands/${brand.slug}`,
    ogImageUrl: brand.logoUrl,
    ogImageAlt: `${brand.name} brand showcase`,
  });
}

async function BrandProfileContent({
  params,
  searchParams,
}: {
  params: Promise<{ brand: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { brand: slug } = await params;
  const { brand } = await getBrandBySlugDiscovery(slug);
  if (!brand) {
    notFound();
  }

  const description =
    brand.seoDescription ??
    brand.description ??
    `Verified offers, specs, and catalog listings for ${brand.name}.`;

  return (
    <div className="space-y-4">
      <div className="dd-container pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white px-5 py-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-foreground">
              {brand.name} • {brand.publishedProductCount}{" "}
              {brand.publishedProductCount === 1 ? "active entry" : "active entries"}
            </p>
            <p className="text-muted-foreground">{description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {brand.websiteUrl ? (
              <a
                href={brand.websiteUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-[#F7FAFD] px-3 py-1.5 font-semibold text-[#172B40] hover:border-[#8FC9F4]"
              >
                Official Brand Site
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ) : null}
            <Link
              href="/brands"
              className="rounded-lg border border-border bg-white px-3 py-1.5 font-semibold text-foreground hover:bg-secondary"
            >
              All Brands
            </Link>
            <Link
              href="/guides"
              className="rounded-lg border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1.5 font-semibold text-[#172B40]"
            >
              Buying Guides
            </Link>
          </div>
        </div>
      </div>

      <CatalogBrowseView
        title={brand.name}
        description={description}
        basePath={`/brands/${brand.slug}`}
        forcedBrand={brand.slug}
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Brands", href: "/brands" },
          { label: brand.name },
        ]}
      />
    </div>
  );
}

export default function BrandProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ brand: string }>;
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
      <BrandProfileContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
