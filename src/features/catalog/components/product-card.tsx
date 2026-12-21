import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Scale } from "lucide-react";
import { DealBadge } from "@/components/common/deal-badge";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { StockBadge } from "@/components/common/stock-badge";
import { Button } from "@/components/ui/button";
import { TrackedOutboundLink } from "@/features/analytics/components/tracked-outbound-link";
import { TrackedProductLink } from "@/features/analytics/components/tracked-product-link";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import { SaveDealButton } from "@/features/catalog/components/save-deal-button";
import { fixtureToDiscoveryItem } from "@/features/catalog/utils/catalog-query";
import { classifyDealLabels } from "@/features/deals/utils/deal-classification";
import {
  minorUnitsToDecimalPrice,
  toAnalyticsProductItem,
} from "@/lib/analytics/events";
import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";
import type { CatalogProductFixture } from "@/types/domain";

export type StorefrontProductCardModel = DiscoveryCatalogItem | CatalogProductFixture;

function normalizeCardItem(product: StorefrontProductCardModel): DiscoveryCatalogItem {
  if ("categorySlug" in product) {
    return product;
  }
  return fixtureToDiscoveryItem(product);
}

interface ProductCardProps {
  product: StorefrontProductCardModel;
  listId?: string;
  listName?: string;
}

export function ProductCard({
  product,
  listId = "storefront-catalog",
  listName = "Storefront Catalog",
}: ProductCardProps) {
  const item = normalizeCardItem(product);
  const analyticsItem = toAnalyticsProductItem(item, undefined, listId, listName);
  const priceDecimal = minorUnitsToDecimalPrice(item.salePriceMinor);
  const externalHref =
    !item.isFixture && item.primaryOfferId
      ? `/go/${encodeURIComponent(item.primaryOfferId)}`
      : !item.isFixture
        ? `/product/${encodeURIComponent(item.slug)}`
        : item.externalFallbackUrl;

  const isInternalFallback = !item.isFixture && !item.primaryOfferId;
  const classificationLabels = classifyDealLabels(item, item.evaluatedAtMs);
  const primaryClassification = classificationLabels[0] ?? null;

  const dealTag = item.isStale
    ? "Verification pending"
    : primaryClassification
      ? primaryClassification
      : item.discountPercent >= 40
        ? `${item.discountPercent}% Off Drop`
        : item.discountPercent > 0
          ? "Verified Price Cut"
          : item.productType === "OWNED"
            ? "First-Party Drop"
            : "Catalog Listing";

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-3.5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#8FC9F4] hover:shadow-md">
      <div className="space-y-3">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border/80 bg-[#F7FAFD]">
          <TrackedProductLink
            href={`/product/${encodeURIComponent(item.slug)}`}
            item={analyticsItem}
            listId={listId}
            listName={listName}
            className="block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.imageAlt}
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <FixtureProductArtwork
                department={item.department}
                subcategoryLabel={item.categoryName}
                viewLabel={item.isFixture ? "DEV FIXTURE" : "NO PHOTO YET"}
                className="transition-transform duration-300 group-hover:scale-[1.02]"
              />
            )}
          </TrackedProductLink>

          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-wrap gap-1.5">
            <DealBadge
              label={item.isFixture ? (item.marketplaceName ?? "Fixture") : dealTag}
              variant={
                item.isStale ? "drop" : item.discountPercent >= 35 ? "sale" : "drop"
              }
            />
            {!item.isFixture && classificationLabels.length > 1 ? (
              <DealBadge label={classificationLabels[1]!} variant="subtle" />
            ) : null}
          </div>

          <div className="absolute top-2.5 right-2.5 z-20">
            <SaveDealButton
              productId={item.id}
              productTitle={item.title}
              analyticsItem={analyticsItem}
              valueDecimal={priceDecimal}
              size="sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="dd-text-caption font-semibold tracking-wide text-[#4E6075] uppercase">
              {item.brand}
            </span>
            <StockBadge status={item.stockStatus} />
          </div>

          <h3 className="dd-text-product-title line-clamp-2 min-h-[2.6rem] text-foreground">
            <TrackedProductLink
              href={`/product/${encodeURIComponent(item.slug)}`}
              item={analyticsItem}
              listId={listId}
              listName={listName}
              className="transition-colors hover:text-[#172B40] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {item.title}
            </TrackedProductLink>
          </h3>

          <RatingDisplay
            rating={item.productRating}
            reviewCount={item.productRatingCount}
            isFixture={item.isFixture}
          />

          <div className="pt-1">
            <PriceDisplay
              originalPriceMinor={item.originalPriceMinor}
              salePriceMinor={item.salePriceMinor}
              currency={item.currency}
              size="sm"
              isFixture={item.isFixture}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate font-medium">
            {item.marketplaceName ?? "Partner Retailer"}
          </span>
          <Link
            href={`/compare?ids=${encodeURIComponent(item.slug)}`}
            aria-label={`Compare ${item.title}`}
            className="inline-flex shrink-0 items-center gap-1 font-medium text-[#172B40] transition-colors hover:text-[#66B3ED] focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Scale className="size-3" aria-hidden="true" />
            Compare
          </Link>
        </div>

        {isInternalFallback ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full justify-between"
          >
            <Link href={externalHref}>
              <span>Inspect product</span>
            </Link>
          </Button>
        ) : (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full justify-between"
          >
            <TrackedOutboundLink
              baseHref={externalHref}
              offerId={item.primaryOfferId ?? item.id}
              productId={item.id}
              productName={item.title}
              marketplace={item.marketplaceName ?? "Retailer"}
              category={item.categoryName}
              currency={item.currency}
              valueDecimal={priceDecimal}
              isFixture={item.isFixture}
              ariaLabel={`Visit partner retailer for ${item.title}`}
            >
              <span>
                {item.isFixture
                  ? "Visit partner retailer"
                  : `Buy on ${item.marketplaceName ?? "Retailer"}`}
              </span>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </TrackedOutboundLink>
          </Button>
        )}
      </div>
    </article>
  );
}
