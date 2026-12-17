"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Scale } from "lucide-react";
import { DealBadge } from "@/components/common/deal-badge";
import { PriceDisplay } from "@/components/common/price-display";
import { RatingDisplay } from "@/components/common/rating-display";
import { StockBadge } from "@/components/common/stock-badge";
import { Button } from "@/components/ui/button";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";

export function CompareProductsClient() {
  const defaultIds = DEMO_FIXTURE_PRODUCTS.slice(0, 3).map((p) => p.id);
  const [selectedIds, setSelectedIds] = useState<string[]>(defaultIds);

  const selectedProducts = DEMO_FIXTURE_PRODUCTS.filter((p) =>
    selectedIds.includes(p.id),
  );

  function toggleSelection(productId: string) {
    setSelectedIds((prev) => {
      if (prev.includes(productId)) {
        return prev.length > 1 ? prev.filter((id) => id !== productId) : prev;
      }
      return [...prev.slice(-2), productId];
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <Scale className="size-4 text-[#2C6B9E]" aria-hidden="true" />
            Select up to 3 sample fixtures to compare
          </p>
          <span className="text-xs text-muted-foreground">
            {selectedProducts.length} / 3 active
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_FIXTURE_PRODUCTS.slice(0, 8).map((product) => {
            const active = selectedIds.includes(product.id);
            return (
              <button
                key={product.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSelection(product.id)}
                className={
                  active
                    ? "rounded-full border border-[#66B3ED] bg-[#8FC9F4] px-3 py-1 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-[#F7FAFD] px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-[#EAF5FF] hover:text-foreground"
                }
              >
                {product.title}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-white">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-[#F7FAFD]">
              <th className="w-44 p-4 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                Attribute
              </th>
              {selectedProducts.map((product) => (
                <th key={product.id} className="p-4 align-top">
                  <div className="space-y-3">
                    <div className="h-28">
                      <FixtureProductArtwork
                        department={product.department}
                        subcategoryLabel={product.subcategoryLabel}
                        viewLabel="FIXTURE"
                      />
                    </div>
                    <Link
                      href={`/product/${product.slug}`}
                      className="block font-bold text-foreground hover:text-[#2C6B9E]"
                    >
                      {product.title}
                    </Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">Brand</th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4 font-medium text-foreground">
                  {product.brand}
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">
                Pricing (Fixture)
              </th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4">
                  <PriceDisplay
                    originalPriceMinor={product.originalPriceMinor}
                    salePriceMinor={product.salePriceMinor}
                    size="sm"
                    isFixture
                  />
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">
                Availability
              </th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4">
                  <StockBadge status={product.stockStatus} />
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">
                Rating Status
              </th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4">
                  <RatingDisplay
                    rating={product.fixtureRating}
                    reviewCount={product.fixtureRatingCount}
                    isFixture
                  />
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">
                Deal Label
              </th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4">
                  <DealBadge label={product.dealLabel} variant="sale" />
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-4 text-xs font-semibold text-muted-foreground">
                Retailer Link
              </th>
              {selectedProducts.map((product) => (
                <td key={product.id} className="p-4">
                  <Button
                    asChild
                    size="sm"
                    className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
                  >
                    <a
                      href={product.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                    >
                      <span>Visit Retailer</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
