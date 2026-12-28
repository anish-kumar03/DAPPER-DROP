import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Scale,
  ShieldCheck,
  Store,
} from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { DealBadge } from "@/components/common/deal-badge";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { ProductDetailSkeleton } from "@/components/common/skeletons";
import { StockBadge } from "@/components/common/stock-badge";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { TrackedOutboundLink } from "@/features/analytics/components/tracked-outbound-link";
import { ProductFeedbackSection } from "@/features/catalog/components/product-feedback-section";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { ProductVariantsPanel } from "@/features/catalog/components/product-variants-panel";
import { RecentlyViewedStrip } from "@/features/catalog/components/recently-viewed-strip";
import { RecentlyViewedTracker } from "@/features/catalog/components/recently-viewed-tracker";
import { SaveDealButton } from "@/features/catalog/components/save-deal-button";
import { formatAdminTimestamp } from "@/features/admin/utils/formatters";
import { classifyDealLabels } from "@/features/deals/utils/deal-classification";
import { summarizePriceHistory } from "@/features/deals/utils/price-history-analysis";
import {
  minorUnitsToDecimalPrice,
  type AnalyticsProductItem,
} from "@/lib/analytics/events";
import { NOINDEX_NOFOLLOW_ROBOTS, buildPublicPageMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListJsonLd,
  buildProductStructuredData,
} from "@/lib/seo/structured-data";
import { getStorefrontProductDetail } from "@/services/discovery.service";
import { formatDiscountLabel, formatMinorUnits } from "@/utils/format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { detail } = await getStorefrontProductDetail(slug);
  if (!detail) {
    return {
      title: "Product Unavailable",
      robots: NOINDEX_NOFOLLOW_ROBOTS,
    };
  }
  const description =
    detail.item.description ??
    `${detail.item.brand} ${detail.item.categoryName} deal discovery and verified offer comparison on Dapper Drop.`;

  return buildPublicPageMetadata({
    title: `${detail.item.title} — ${detail.item.brand}`,
    description,
    canonicalPath: `/product/${detail.item.slug}`,
    ogImageUrl: detail.images[0]?.url ?? null,
    ogImageAlt: detail.images[0]?.altText ?? detail.item.title,
  });
}

async function ProductDetailContent({ slug }: { slug: string }) {
  const { dataMode, detail } = await getStorefrontProductDetail(slug);

  if (!detail) {
    notFound();
  }

  const { item, offers, variants, specifications, priceHistory, dealEvents } = detail;
  const primaryOffer = offers[0] ?? null;
  const classificationLabels = classifyDealLabels(item, item.evaluatedAtMs);
  const priceHistorySummary = summarizePriceHistory(
    priceHistory.map((point) => ({
      previousPriceMinor: point.previousPriceMinor,
      newPriceMinor: point.newPriceMinor,
      observedAt: point.observedAt,
    })),
    primaryOffer?.sellingPriceMinor ?? item.salePriceMinor,
    item.currency,
  );

  const primaryCtaHref =
    !item.isFixture && primaryOffer
      ? `/go/${encodeURIComponent(primaryOffer.offerId)}`
      : !item.isFixture
        ? null
        : item.externalFallbackUrl;

  const sourceAttributionLabel =
    item.productType === "AFFILIATE"
      ? `Affiliate Partner Feed (${item.marketplaceName ?? "Retailer"})`
      : item.productType === "OWNED"
        ? "Dapper Drop First-Party Catalog Entry"
        : "Manually Curated Deal Record";

  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Men", href: "/men" },
    {
      label: item.department.charAt(0).toUpperCase() + item.department.slice(1),
      href: `/men/${item.department}`,
    },
    {
      label: item.categoryName,
      href: `/men/${item.department}/${item.categorySlug}`,
    },
    { label: item.title },
  ];

  const primarySaleDecimal = minorUnitsToDecimalPrice(
    primaryOffer?.sellingPriceMinor ?? item.salePriceMinor,
  );
  const analyticsItem: AnalyticsProductItem = {
    item_id: item.id,
    item_name: item.title,
    item_brand: item.brand,
    item_category: item.categoryName,
    price: primarySaleDecimal,
    currency: item.currency,
    quantity: 1,
  };

  return (
    <div className="dd-container space-y-12 py-8">
      <JsonLd
        data={[
          buildBreadcrumbListJsonLd(breadcrumbs, `/product/${item.slug}`),
          buildProductStructuredData(detail),
        ]}
      />
      <RecentlyViewedTracker
        productId={item.id}
        slug={item.slug}
        analyticsItem={analyticsItem}
        valueDecimal={primarySaleDecimal}
        currency={item.currency}
      />

      <Breadcrumb items={breadcrumbs} />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ProductGallery
            title={item.title}
            department={item.department}
            subcategoryLabel={item.categoryName}
            isFixture={item.isFixture}
            images={detail.images}
            model3dUrl={detail.model3dUrl}
            model3dFormat={detail.model3dFormat}
          />
        </div>

        <div className="space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <DealBadge
                label={
                  dataMode === "database" ? sourceAttributionLabel : "Dev Fixture Drop"
                }
                variant={item.discountPercent >= 35 ? "sale" : "drop"}
              />
              {classificationLabels.map((label) => (
                <DealBadge key={label} label={label} variant="subtle" />
              ))}
              <StockBadge status={item.stockStatus} />
              <Link
                href={`/brands/${encodeURIComponent(item.brandSlug)}`}
                className="text-xs font-semibold tracking-wider text-[#4E6075] uppercase hover:text-[#172B40] hover:underline"
              >
                {item.brand}
              </Link>
            </div>

            <h1 className="dd-text-page-heading text-foreground">{item.title}</h1>

            <div className="space-y-1">
              <RatingDisplay
                rating={item.productRating}
                reviewCount={item.productRatingCount}
                isFixture={item.isFixture}
              />
              {item.ratingSource ? (
                <p className="text-[11px] text-muted-foreground">
                  Product rating attribution: {item.ratingSource}
                </p>
              ) : null}
              {item.sellerRating !== null ? (
                <p className="text-[11px] text-[#4E6075]">
                  Partner seller rating ({item.sellerName ?? item.marketplaceName}):{" "}
                  <span className="font-semibold text-foreground">
                    {item.sellerRating.toFixed(1)}★
                  </span>{" "}
                  (reported separately from customer product rating)
                </p>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <PriceDisplay
              originalPriceMinor={item.originalPriceMinor}
              salePriceMinor={item.salePriceMinor}
              currency={item.currency}
              size="lg"
              isFixture={item.isFixture}
            />
            {primaryOffer ? (
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                <p>
                  Lowest active listing via{" "}
                  <span className="font-semibold text-foreground">
                    {primaryOffer.marketplaceName}
                  </span>
                  {primaryOffer.sellerName
                    ? ` (Seller: ${primaryOffer.sellerName})`
                    : ""}
                  {primaryOffer.lastCheckedAt
                    ? primaryOffer.isStale
                      ? ` • Last checked ${formatAdminTimestamp(primaryOffer.lastCheckedAt)} (verification pending)`
                      : ` • Verified ${formatAdminTimestamp(primaryOffer.lastCheckedAt)}`
                    : ""}
                </p>
                {primaryOffer.isStale ? (
                  <p className="rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                    Freshness notice: Partner verification has elapsed beyond the
                    configured check window. Live stock and offer pricing are
                    temporarily marked unverified pending the next sync cycle.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          {item.description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          ) : null}

          <ProductVariantsPanel
            variants={variants}
            isOwnedProduct={item.productType === "OWNED"}
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {primaryCtaHref ? (
              <Button asChild className="flex-1 sm:min-w-[220px] sm:flex-none">
                <TrackedOutboundLink
                  baseHref={primaryCtaHref}
                  offerId={primaryOffer?.offerId ?? item.id}
                  productId={item.id}
                  productName={item.title}
                  marketplace={
                    primaryOffer?.marketplaceName ?? item.marketplaceName ?? "Retailer"
                  }
                  category={item.categoryName}
                  currency={item.currency}
                  valueDecimal={primarySaleDecimal}
                  isFixture={item.isFixture}
                >
                  <span>
                    {item.isFixture
                      ? "Buy on Partner Store"
                      : `Buy on ${primaryOffer?.marketplaceName ?? "Retailer"}`}
                  </span>
                  <ExternalLink className="size-4" aria-hidden="true" />
                </TrackedOutboundLink>
              </Button>
            ) : (
              <Button type="button" disabled variant="outline">
                No Active Offer Currently Available
              </Button>
            )}

            <SaveDealButton
              productId={item.id}
              productTitle={item.title}
              offerId={primaryOffer?.offerId ?? null}
              analyticsItem={analyticsItem}
              valueDecimal={primarySaleDecimal}
              size="md"
            />

            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/compare?ids=${encodeURIComponent(item.slug)}`}>
                <Scale className="size-3.5" aria-hidden="true" />
                Compare
              </Link>
            </Button>
          </div>

          <div className="rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 p-4 text-xs text-[#172B40]">
            <p className="font-semibold">
              Affiliate &amp; External Purchase Disclosure
            </p>
            <p className="mt-1 text-[#4E6075]">
              <span className="font-medium text-[#172B40]">
                External Purchase &amp; Redirect Disclosure:
              </span>{" "}
              Dapper Drop participates in approved retailer affiliate programs and may
              earn a qualifying commission when you buy via partner links at no added
              cost to you. Clicking &ldquo;Buy&rdquo; safely routes via{" "}
              <code className="rounded bg-white px-1 py-0.5 text-[11px]">
                /go/[offerId]
              </code>{" "}
              to the partner storefront.{" "}
              <Link
                href="/affiliate-disclosure"
                className="font-semibold text-[#172B40] underline"
              >
                Read Affiliate Disclosure
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Multi-Retailer Offers Comparison Table */}
      <section aria-labelledby="offers-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="offers-heading" className="dd-text-section-heading text-foreground">
              Available Marketplace Offers
            </h2>
            <p className="text-xs text-muted-foreground">
              Seller ratings are displayed per merchant and kept separate from overall
              product ratings.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
            <Store className="size-3.5 text-[#172B40]" aria-hidden="true" />
            {offers.length} {offers.length === 1 ? "offer" : "offers"}
          </span>
        </div>

        {offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No active partner offers are currently listed for this product.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#F7FAFD] text-[11px] font-semibold text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Retailer</th>
                  <th className="px-4 py-3">Seller & Seller Rating</th>
                  <th className="px-4 py-3">Stock Status</th>
                  <th className="px-4 py-3">Offer Price</th>
                  <th className="px-4 py-3">Source Attribution</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {offers.map((offer) => (
                  <tr key={offer.offerId}>
                    <td className="px-4 py-3.5 font-semibold text-foreground">
                      {offer.marketplaceName}
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground">
                      <p className="font-medium text-foreground">
                        {offer.sellerName ?? "Authorized Partner"}
                      </p>
                      {offer.sellerRating !== null ? (
                        <p className="text-[11px]">
                          Seller Score: {offer.sellerRating.toFixed(1)}★
                          {offer.sellerRatingCount !== null
                            ? ` (${offer.sellerRatingCount})`
                            : ""}
                        </p>
                      ) : (
                        <p className="text-[11px]">Seller score not supplied</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StockBadge status={offer.stockStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-sm font-bold text-foreground">
                        {formatMinorUnits(offer.sellingPriceMinor, offer.currency)}
                      </span>
                      {offer.mrpMinor && offer.mrpMinor > offer.sellingPriceMinor ? (
                        <span className="ml-2 text-muted-foreground line-through">
                          {formatMinorUnits(offer.mrpMinor, offer.currency)}
                        </span>
                      ) : null}
                      {offer.discountPercent > 0 ? (
                        <span className="ml-2 rounded bg-[#FDEEEE] px-1.5 py-0.5 text-[10px] font-bold text-[#B92D2D]">
                          {formatDiscountLabel(offer.discountPercent)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck
                          className="size-3.5 text-[#16865B]"
                          aria-hidden="true"
                        />
                        {offer.dataSource === "API_FEED"
                          ? "Official API Feed"
                          : offer.dataSource === "PARTNER_EXPORT"
                            ? "Partner Feed"
                            : "Manual Verified"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button asChild size="sm" variant="outline">
                        <TrackedOutboundLink
                          baseHref={
                            item.isFixture
                              ? item.externalFallbackUrl
                              : `/go/${encodeURIComponent(offer.offerId)}`
                          }
                          offerId={offer.offerId}
                          productId={item.id}
                          productName={item.title}
                          marketplace={offer.marketplaceName}
                          category={item.categoryName}
                          currency={offer.currency}
                          valueDecimal={minorUnitsToDecimalPrice(
                            offer.sellingPriceMinor,
                          )}
                          isFixture={item.isFixture}
                        >
                          Buy on {offer.marketplaceName}
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </TrackedOutboundLink>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Specifications & Price History Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="specifications-heading"
          className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-7"
        >
          <h2
            id="specifications-heading"
            className="text-base font-semibold text-foreground"
          >
            Product Specifications
          </h2>

          {specifications.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Detailed specifications have not been populated for this entry yet.
            </p>
          ) : (
            <dl className="divide-y divide-border/70">
              {specifications.map((spec, idx) => (
                <div
                  key={`${spec.key}-${idx}`}
                  className="grid gap-1 py-2.5 text-xs sm:grid-cols-3"
                >
                  <dt className="font-semibold text-muted-foreground">
                    {spec.label ?? spec.key}
                  </dt>
                  <dd className="flex items-start gap-1.5 text-foreground sm:col-span-2">
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-[#16865B]"
                      aria-hidden="true"
                    />
                    <span>{spec.value}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="price-history-heading"
          className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="price-history-heading"
              className="text-base font-semibold text-foreground"
            >
              Recorded Price History
            </h2>
            <Link
              href="/history"
              className="text-xs font-medium text-[#172B40] underline underline-offset-4"
            >
              Full Price Ledger
            </Link>
          </div>

          <div className="rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/50 px-3.5 py-2.5 text-[11px] text-[#172B40]">
            <p className="font-semibold">{priceHistorySummary.coverageSummary}</p>
            <p className="mt-0.5 text-[#4E6075]">
              {priceHistorySummary.windowLowDisclaimer}
            </p>
          </div>

          {priceHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
              No historical price transitions have been logged yet. New feed updates
              append timestamped observations here automatically.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {priceHistory.slice(0, 8).map((point) => (
                <li
                  key={point.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">
                      {point.marketplaceName}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" />
                      {formatAdminTimestamp(point.observedAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-foreground">
                      {formatMinorUnits(point.newPriceMinor, point.currency)}
                    </p>
                    {point.previousPriceMinor !== null ? (
                      <p className="text-[11px] text-muted-foreground">
                        from{" "}
                        {formatMinorUnits(point.previousPriceMinor, point.currency)}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {dealEvents.length > 0 ? (
            <div className="border-t border-border/70 pt-3">
              <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Verified Deal Events
              </p>
              <div className="flex flex-wrap gap-1.5">
                {dealEvents.slice(0, 5).map((event) => (
                  <span
                    key={event.id}
                    className="rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-medium text-[#172B40]"
                  >
                    {event.eventType.replaceAll("_", " ")} • {event.marketplaceName}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Rating & Review Integrity Section */}
      <ProductFeedbackSection
        productId={item.id}
        productSlug={item.slug}
        isFixture={item.isFixture}
        externalReviews={detail.externalReviews}
        initialFeedback={detail.userFeedback}
      />

      {/* Similar Products */}
      {detail.similarProducts.length > 0 ? (
        <section aria-labelledby="similar-products-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="similar-products-heading"
              className="dd-text-section-heading text-foreground"
            >
              Similar Deals & Alternatives
            </h2>
            <Link
              href={`/men/${item.department}/${item.categorySlug}`}
              className="text-xs font-semibold text-[#172B40] underline underline-offset-4"
            >
              Explore all {item.categoryName}
            </Link>
          </div>
          <ProductGrid products={detail.similarProducts} columns={4} />
        </section>
      ) : null}

      {/* Recently Viewed (Synchronized Anonymous & Signed-In) */}
      <RecentlyViewedStrip excludeSlug={item.slug} />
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
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}

async function ProductDetailLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProductDetailContent slug={slug} />;
}
