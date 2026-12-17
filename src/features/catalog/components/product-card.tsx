import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { DealBadge } from "@/components/common/deal-badge";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { StockBadge } from "@/components/common/stock-badge";
import { Button } from "@/components/ui/button";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import { SaveDealButton } from "@/features/catalog/components/save-deal-button";
import type { CatalogProductFixture } from "@/types/domain";

interface ProductCardProps {
  product: CatalogProductFixture;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-[#66B3ED] hover:shadow-md">
      <Link
        href={`/product/${product.slug}`}
        className="relative block aspect-[4/3] p-3 pb-0 focus-visible:outline-2 focus-visible:outline-ring"
        aria-label={`Inspect ${product.title}`}
      >
        <FixtureProductArtwork
          department={product.department}
          subcategoryLabel={product.subcategoryLabel}
          viewLabel="DEV FIXTURE • PREVIEW"
        />
        <div className="pointer-events-none absolute top-5 left-5 flex flex-wrap gap-1.5">
          <DealBadge label={product.dealLabel} variant="sale" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="dd-text-caption font-semibold tracking-wide text-[#4E6075] uppercase">
              {product.brand}
            </span>
            <StockBadge status={product.stockStatus} />
          </div>

          <h3 className="dd-text-product-title line-clamp-2 text-foreground">
            <Link
              href={`/product/${product.slug}`}
              className="transition-colors hover:text-[#2C6B9E] focus-visible:outline-2 focus-visible:outline-ring"
            >
              {product.title}
            </Link>
          </h3>

          <RatingDisplay
            rating={product.fixtureRating}
            reviewCount={product.fixtureRatingCount}
            isFixture={product.isFixture}
          />

          <PriceDisplay
            originalPriceMinor={product.originalPriceMinor}
            salePriceMinor={product.salePriceMinor}
            currency={product.currency}
            size="sm"
            isFixture={product.isFixture}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <SaveDealButton productId={product.id} productTitle={product.title} />
          <Button
            asChild
            size="sm"
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            <a
              href={product.externalUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              aria-label={`Visit partner retailer for ${product.title}`}
            >
              <span>Visit Retailer</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>
    </article>
  );
}
