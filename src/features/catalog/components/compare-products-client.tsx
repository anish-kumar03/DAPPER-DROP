"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { StockBadge } from "@/components/common/stock-badge";
import { Button } from "@/components/ui/button";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import { validateComparisonCompatibility } from "@/features/catalog/utils/catalog-query";
import { trackComparisonCreated } from "@/lib/analytics/tracker";
import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";
import type { DiscoveryCompareItem } from "@/repositories/discovery.repository";
import { formatMinorUnits } from "@/utils/format";

interface CompareProductsClientProps {
  initialItems: readonly DiscoveryCompareItem[];
  availableOptions: readonly DiscoveryCatalogItem[];
  dataMode: "database" | "fixture";
}

export function CompareProductsClient({
  initialItems,
  availableOptions,
  dataMode,
}: CompareProductsClientProps) {
  const router = useRouter();
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    initialItems.map((item) => item.slug).slice(0, 4),
  );

  const selectedItems = useMemo(() => {
    const bySlug = new Map<string, DiscoveryCompareItem>();
    for (const item of initialItems) {
      bySlug.set(item.slug, item);
    }
    return selectedSlugs
      .map((slug) => bySlug.get(slug))
      .filter((entry): entry is DiscoveryCompareItem => entry !== undefined);
  }, [initialItems, selectedSlugs]);

  const compatibility = useMemo(
    () => validateComparisonCompatibility(selectedItems),
    [selectedItems],
  );

  useEffect(() => {
    if (selectedItems.length < 2) {
      return;
    }
    trackComparisonCreated({
      productSlugs: selectedItems.map((item) => item.slug),
      departments: Array.from(new Set(selectedItems.map((item) => item.department))),
    });
  }, [selectedItems]);

  const allSpecKeys = useMemo(() => {
    const keys: string[] = [];
    const seen = new Set<string>();
    for (const item of selectedItems) {
      for (const spec of item.specifications) {
        const displayKey = spec.label ?? spec.key;
        if (!seen.has(displayKey)) {
          seen.add(displayKey);
          keys.push(displayKey);
        }
      }
    }
    return keys;
  }, [selectedItems]);

  function toggleSlug(slug: string) {
    const exists = selectedSlugs.includes(slug);
    const nextSlugs = exists
      ? selectedSlugs.filter((item) => item !== slug)
      : [...selectedSlugs.slice(-3), slug];

    setSelectedSlugs(nextSlugs);

    const qs =
      nextSlugs.length > 0 ? `?ids=${encodeURIComponent(nextSlugs.join(","))}` : "";
    router.push(`/compare${qs}`);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Select up to 4 products to compare side-by-side (
            {dataMode === "database" ? "Live Catalog" : "Fixture Preview"})
          </p>
          <span className="text-xs text-muted-foreground">
            {selectedSlugs.length} / 4 selected
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableOptions.map((option) => {
            const active = selectedSlugs.includes(option.slug);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => toggleSlug(option.slug)}
                aria-pressed={active}
                className={
                  active
                    ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                {option.brand}: {option.title}
              </button>
            );
          })}
        </div>
      </div>

      {compatibility.warning ? (
        <div
          role="status"
          className={
            compatibility.compatible
              ? "flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-50 p-4 text-xs text-amber-950"
              : "flex items-start gap-2.5 rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] p-4 text-xs text-[#8C1F1F]"
          }
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {compatibility.compatible
                ? "Cross-Category Notice"
                : "Category Compatibility Warning"}
            </p>
            <p className="mt-0.5">{compatibility.warning}</p>
          </div>
        </div>
      ) : null}

      {selectedItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Select at least one product above or click &ldquo;Compare&rdquo; from any
          product page to populate this comparison workbench.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[#F7FAFD]">
                <th className="w-48 p-4 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Attribute
                </th>
                {selectedItems.map((product) => (
                  <th key={product.id} className="min-w-[210px] p-4 align-top">
                    <div className="space-y-3">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-white">
                        {product.imageUrl ? (
                          <Image
                            src={product.imageUrl}
                            alt={product.imageAlt}
                            fill
                            unoptimized
                            sizes="220px"
                            className="object-cover"
                          />
                        ) : (
                          <FixtureProductArtwork
                            department={product.department}
                            subcategoryLabel={product.categoryName}
                            viewLabel={product.isFixture ? "DEV FIXTURE" : "CATALOG"}
                          />
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold tracking-wide text-[#4E6075] uppercase">
                          {product.brand}
                        </p>
                        <Link
                          href={`/product/${encodeURIComponent(product.slug)}`}
                          className="line-clamp-2 text-sm font-semibold text-foreground hover:underline"
                        >
                          {product.title}
                        </Link>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80 text-xs">
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Price, MRP & Discount
                </td>
                {selectedItems.map((product) => (
                  <td key={product.id} className="p-4 align-top">
                    <PriceDisplay
                      originalPriceMinor={product.originalPriceMinor}
                      salePriceMinor={product.salePriceMinor}
                      currency={product.currency}
                      size="sm"
                      isFixture={product.isFixture}
                    />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Availability & Retailer
                </td>
                {selectedItems.map((product) => (
                  <td key={product.id} className="space-y-1.5 p-4 align-top">
                    <StockBadge status={product.stockStatus} />
                    <p className="font-medium text-foreground">
                      {product.marketplaceName ?? "Partner Retailer"}
                    </p>
                    {product.sellerName ? (
                      <p className="text-[11px] text-muted-foreground">
                        Seller: {product.sellerName}
                        {product.sellerRating !== null
                          ? ` (${product.sellerRating.toFixed(1)}★ seller)`
                          : ""}
                      </p>
                    ) : null}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Product Rating
                </td>
                {selectedItems.map((product) => (
                  <td key={product.id} className="p-4 align-top">
                    <RatingDisplay
                      rating={product.productRating}
                      reviewCount={product.productRatingCount}
                      isFixture={product.isFixture}
                    />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Price History Snapshot
                </td>
                {selectedItems.map((product) => (
                  <td key={product.id} className="p-4 align-top text-muted-foreground">
                    {product.latestPriceChange ? (
                      <div className="space-y-0.5">
                        <p className="font-semibold text-foreground">
                          Latest:{" "}
                          {formatMinorUnits(
                            product.latestPriceChange.newPriceMinor,
                            product.currency,
                          )}
                        </p>
                        {product.latestPriceChange.previousPriceMinor !== null ? (
                          <p>
                            Previous:{" "}
                            {formatMinorUnits(
                              product.latestPriceChange.previousPriceMinor,
                              product.currency,
                            )}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span>No recorded price transitions yet</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Sizes & Colours
                </td>
                {selectedItems.map((product) => (
                  <td
                    key={product.id}
                    className="space-y-1 p-4 align-top text-foreground"
                  >
                    <p>
                      <span className="font-medium">Sizes:</span>{" "}
                      {product.availableSizes.length > 0
                        ? product.availableSizes.join(", ")
                        : "Standard"}
                    </p>
                    {product.availableColors.length > 0 ? (
                      <p>
                        <span className="font-medium">Colours:</span>{" "}
                        {product.availableColors.join(", ")}
                      </p>
                    ) : null}
                  </td>
                ))}
              </tr>
              {allSpecKeys.map((specKey) => (
                <tr key={specKey}>
                  <td className="p-4 font-semibold text-muted-foreground">{specKey}</td>
                  {selectedItems.map((product) => {
                    const matchedSpec = product.specifications.find(
                      (s) => (s.label ?? s.key) === specKey,
                    );
                    return (
                      <td key={product.id} className="p-4 align-top text-foreground">
                        {matchedSpec ? matchedSpec.value : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="p-4 font-semibold text-muted-foreground">
                  Partner Action
                </td>
                {selectedItems.map((product) => {
                  const ctaHref =
                    !product.isFixture && product.primaryOfferId
                      ? `/go/${encodeURIComponent(product.primaryOfferId)}`
                      : !product.isFixture
                        ? `/product/${encodeURIComponent(product.slug)}`
                        : product.externalFallbackUrl;
                  const internalOnly = !product.isFixture && !product.primaryOfferId;

                  return (
                    <td key={product.id} className="p-4 align-top">
                      {internalOnly ? (
                        <Button asChild size="sm" variant="outline" className="w-full">
                          <Link href={ctaHref}>Inspect Product</Link>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="outline" className="w-full">
                          <a
                            href={ctaHref}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                          >
                            Buy on {product.marketplaceName ?? "Retailer"}
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                        </Button>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
