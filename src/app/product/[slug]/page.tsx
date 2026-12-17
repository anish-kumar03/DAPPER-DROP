import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ExternalLink, Info, LineChart, Scale } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { DealBadge } from "@/components/common/deal-badge";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { ProductDetailSkeleton } from "@/components/common/skeletons";
import { StockBadge } from "@/components/common/stock-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { SaveDealButton } from "@/features/catalog/components/save-deal-button";
import {
  DEMO_FIXTURE_PRODUCTS,
  getFixtureProductBySlug,
  getRelatedFixtureProducts,
} from "@/features/catalog/data/fixtures";

export function generateStaticParams() {
  return DEMO_FIXTURE_PRODUCTS.map((product) => ({
    slug: product.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getFixtureProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Not Found",
    };
  }
  return {
    title: `${product.title} — ${product.brand}`,
    description: `${product.title} (${product.subcategoryLabel}) UI preview fixture on Dapper Drop.`,
  };
}

async function ProductDetailContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getFixtureProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const related = getRelatedFixtureProducts(product, 4);

  return (
    <div className="dd-container space-y-12 py-6 sm:py-10">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          {
            label: product.department,
            href: `/men/${product.department}`,
          },
          { label: product.title },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ProductGallery
            title={product.title}
            department={product.department}
            subcategoryLabel={product.subcategoryLabel}
          />
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3 rounded-2xl border border-border bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="uppercase">
                  {product.brand}
                </Badge>
                <DealBadge label={product.dealLabel} variant="sale" />
              </div>
              <StockBadge status={product.stockStatus} />
            </div>

            <h1 className="dd-text-page-heading text-foreground">{product.title}</h1>

            <RatingDisplay
              rating={product.fixtureRating}
              reviewCount={product.fixtureRatingCount}
              isFixture={product.isFixture}
            />

            <div className="border-y border-border py-4">
              <PriceDisplay
                originalPriceMinor={product.originalPriceMinor}
                salePriceMinor={product.salePriceMinor}
                currency={product.currency}
                size="lg"
                isFixture={product.isFixture}
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                Available Sizes (Sample Fixture)
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <span
                    key={size}
                    className="rounded-lg border border-border bg-[#F7FAFD] px-3 py-1.5 text-xs font-semibold text-foreground"
                  >
                    {size}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <SaveDealButton
                productId={product.id}
                productTitle={product.title}
                size="lg"
                className="flex-1"
              />
              <Button
                asChild
                size="lg"
                className="flex-1 bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
              >
                <a
                  href={product.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                >
                  <span>Visit Partner Retailer</span>
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              </Button>
            </div>

            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              <Link
                href="/compare"
                className="inline-flex items-center gap-1.5 font-semibold text-[#2C6B9E] hover:underline"
              >
                <Scale className="size-3.5" aria-hidden="true" />
                Compare products
              </Link>
              <Link
                href="/history"
                className="inline-flex items-center gap-1.5 font-semibold text-[#2C6B9E] hover:underline"
              >
                <LineChart className="size-3.5" aria-hidden="true" />
                View price history shell
              </Link>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-white p-6">
            <h2 className="text-sm font-bold text-foreground">
              Product Specifications (Fixture)
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {product.highlights.map((highlight) => (
                <li key={highlight} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-[#16865B]"
                    aria-hidden="true"
                  />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-[#EAF5FF]/60 p-4 text-xs text-[#172B40]">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>Phase 02 Fixture Disclosure:</strong> Dapper Drop does not operate
              an internal shopping checkout cart. When live marketplace feeds connect,
              verified retailer pricing, stock, and affiliate links route directly to
              the partner merchant.
            </p>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="space-y-5">
          <h2 className="dd-text-section-heading text-foreground">
            Related Sample Fixtures
          </h2>
          <ProductGrid products={related} />
        </section>
      ) : null}
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <ProductDetailSkeleton />
        </div>
      }
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
