"use client";

import { useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { DEMO_FIXTURE_BRANDS } from "@/features/catalog/data/fixtures";
import type { ParsedCatalogQuery } from "@/features/catalog/utils/catalog-query";
import type { DiscoverySearchFacets } from "@/providers/search/search-provider";
import type { StorefrontDepartment } from "@/types/domain";

interface FilterSidebarProps {
  department?: StorefrontDepartment;
  activeQuery: ParsedCatalogQuery;
  basePath: string;
  facets?: DiscoverySearchFacets;
  dataMode?: "database" | "fixture";
  hideCategoryList?: boolean;
  onNavigate?: () => void;
}

const PRICE_PRESETS: readonly {
  label: string;
  minPrice?: string;
  maxPrice?: string;
}[] = [
  { label: "All prices" },
  { label: "Under ₹999", maxPrice: "999" },
  { label: "Under ₹1,999", maxPrice: "1999" },
  { label: "Under ₹3,999", maxPrice: "3999" },
  { label: "₹2,000+", minPrice: "2000" },
];

const DISCOUNT_PRESETS: readonly {
  label: string;
  minDiscount?: string;
  maxDiscount?: string;
}[] = [
  { label: "Any discount" },
  { label: "10%+", minDiscount: "10" },
  { label: "20% – 40%", minDiscount: "20", maxDiscount: "40" },
  { label: "30%+", minDiscount: "30" },
  { label: "40%+", minDiscount: "40" },
  { label: "50%+", minDiscount: "50" },
];

const RATING_PRESETS: readonly { label: string; value?: string }[] = [
  { label: "All ratings" },
  { label: "4.0★ & above", value: "4" },
  { label: "4.5★ & above", value: "4.5" },
];

export function FilterSidebar({
  department,
  activeQuery,
  basePath,
  facets,
  dataMode = "fixture",
  hideCategoryList = false,
  onNavigate,
}: FilterSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [minPriceDraft, setMinPriceDraft] = useState(
    activeQuery.minPrice !== undefined ? String(activeQuery.minPrice) : "",
  );
  const [maxPriceDraft, setMaxPriceDraft] = useState(
    activeQuery.maxPrice !== undefined ? String(activeQuery.maxPrice) : "",
  );

  const fallbackCategories = department
    ? STOREFRONT_CATEGORIES.filter((item) => item.slug === department).flatMap(
        (group) => group.subcategories,
      )
    : STOREFRONT_CATEGORIES.flatMap((group) => group.subcategories);

  const categoryOptions =
    facets && facets.categories.length > 0
      ? facets.categories.map((c) => ({ slug: c.value, name: c.label }))
      : fallbackCategories;

  const brandOptions =
    facets && facets.brands.length > 0
      ? facets.brands.map((b) => ({ slug: b.value, name: b.label }))
      : dataMode === "database"
        ? []
        : department
          ? DEMO_FIXTURE_BRANDS.filter((b) => b.department === department)
          : DEMO_FIXTURE_BRANDS;

  function applyParamUpdates(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value && value.trim().length > 0) {
        next.set(key, value.trim());
      } else {
        next.delete(key);
      }
    }
    next.delete("inStockOnly");
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
    onNavigate?.();
  }

  function handleCustomPriceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minVal = minPriceDraft.trim();
    const maxVal = maxPriceDraft.trim();
    applyParamUpdates({
      minPrice: minVal.length > 0 ? minVal : undefined,
      maxPrice: maxVal.length > 0 ? maxVal : undefined,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-sm font-semibold text-foreground">Filters</h2>
        <button
          type="button"
          onClick={() => {
            setMinPriceDraft("");
            setMaxPriceDraft("");
            router.push(basePath);
            onNavigate?.();
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#172B40] underline underline-offset-4 hover:text-[#66B3ED]"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          Reset all
        </button>
      </div>

      {/* Availability */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Availability
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { value: "ALL", label: "All" },
              { value: "IN_STOCK", label: "In Stock" },
              { value: "OUT_OF_STOCK", label: "Out of Stock" },
            ] as const
          ).map((option) => {
            const active = activeQuery.availability === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  applyParamUpdates({
                    availability: option.value === "ALL" ? undefined : option.value,
                  })
                }
                aria-pressed={active}
                className={
                  active
                    ? "rounded-lg border border-[#8FC9F4] bg-[#EAF5FF] px-2 py-1.5 text-[11px] font-semibold text-[#172B40]"
                    : "rounded-lg border border-border bg-white px-2 py-1.5 text-[11px] font-medium text-foreground hover:bg-secondary"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Ceiling Presets + Custom Range */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Price Range (₹)
        </h3>
        <div className="grid gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active =
              String(activeQuery.minPrice ?? "") === (preset.minPrice ?? "") &&
              String(activeQuery.maxPrice ?? "") === (preset.maxPrice ?? "");
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setMinPriceDraft(preset.minPrice ?? "");
                  setMaxPriceDraft(preset.maxPrice ?? "");
                  applyParamUpdates({
                    minPrice: preset.minPrice,
                    maxPrice: preset.maxPrice,
                  });
                }}
                aria-pressed={active}
                className={
                  active
                    ? "flex items-center justify-between rounded-lg border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-left text-xs font-semibold text-[#172B40]"
                    : "flex items-center justify-between rounded-lg border border-border bg-white px-3 py-1.5 text-left text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleCustomPriceSubmit}
          className="mt-2 flex items-center gap-1.5"
        >
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="Min ₹"
            aria-label="Minimum price INR"
            value={minPriceDraft}
            onChange={(e) => setMinPriceDraft(e.target.value)}
            className="h-8 text-xs"
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            placeholder="Max ₹"
            aria-label="Maximum price INR"
            value={maxPriceDraft}
            onChange={(e) => setMaxPriceDraft(e.target.value)}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="h-8 px-2.5 text-xs"
          >
            Go
          </Button>
        </form>
      </div>

      {/* Discount Brackets */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Discount
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {DISCOUNT_PRESETS.map((preset) => {
            const active =
              String(activeQuery.minDiscount ?? "") === (preset.minDiscount ?? "") &&
              String(activeQuery.maxDiscount ?? "") === (preset.maxDiscount ?? "");
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  applyParamUpdates({
                    minDiscount: preset.minDiscount,
                    maxDiscount: preset.maxDiscount,
                  })
                }
                aria-pressed={active}
                className={
                  active
                    ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category */}
      {!hideCategoryList && categoryOptions.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Category
          </h3>
          <div className="flex max-h-52 flex-col gap-1 overflow-y-auto pr-1">
            {categoryOptions.map((item) => {
              const active = activeQuery.category === item.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() =>
                    applyParamUpdates({
                      category: active ? undefined : item.slug,
                    })
                  }
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-lg bg-[#EAF5FF] px-2.5 py-1.5 text-left text-xs font-semibold text-[#172B40]"
                      : "rounded-lg px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }
                >
                  {item.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Brand */}
      {brandOptions.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Brand
          </h3>
          <div className="flex max-h-48 flex-col gap-1 overflow-y-auto pr-1">
            {brandOptions.map((brand) => {
              const active = activeQuery.brand === brand.slug;
              return (
                <button
                  key={brand.slug}
                  type="button"
                  onClick={() =>
                    applyParamUpdates({ brand: active ? undefined : brand.slug })
                  }
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-lg bg-[#EAF5FF] px-2.5 py-1.5 text-left text-xs font-semibold text-[#172B40]"
                      : "rounded-lg px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }
                >
                  {brand.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Marketplace */}
      {facets && facets.marketplaces.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Marketplace
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.marketplaces.map((mkt) => {
              const active = activeQuery.marketplace === mkt.value;
              return (
                <button
                  key={mkt.value}
                  type="button"
                  onClick={() =>
                    applyParamUpdates({
                      marketplace: active ? undefined : mkt.value,
                    })
                  }
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {mkt.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Size */}
      {facets && facets.sizes.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Size
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((size) => {
              const active = activeQuery.size === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => applyParamUpdates({ size: active ? undefined : size })}
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-md border border-[#8FC9F4] bg-[#EAF5FF] px-2.5 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-md border border-border bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Colour */}
      {facets && facets.colors.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Colour
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.colors.map((color) => {
              const active = activeQuery.color === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() =>
                    applyParamUpdates({ color: active ? undefined : color })
                  }
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-2.5 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-full border border-border bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {color}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Verified Product Rating (shown ONLY when real rated items exist) */}
      {facets?.hasRatedProducts ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Product Rating
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {RATING_PRESETS.map((preset) => {
              const active =
                String(activeQuery.minRating ?? "") === (preset.value ?? "");
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyParamUpdates({ minRating: preset.value })}
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-2.5 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-full border border-border bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MobileFilterTrigger({
  department,
  activeQuery,
  basePath,
  facets,
  dataMode,
  hideCategoryList,
}: FilterSidebarProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5"
      >
        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
        Filters
      </Button>

      <Drawer
        open={open}
        onOpenChange={setOpen}
        side="left"
        title="Filter Catalog"
        description="Narrow down products by price, discount, availability, brand, size, and category."
      >
        <FilterSidebar
          department={department}
          activeQuery={activeQuery}
          basePath={basePath}
          facets={facets}
          dataMode={dataMode}
          hideCategoryList={hideCategoryList}
          onNavigate={() => setOpen(false)}
        />
      </Drawer>
    </div>
  );
}

export function DesktopFilterSidebar(props: FilterSidebarProps) {
  return (
    <aside
      aria-label="Catalog filters"
      className="hidden rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24 lg:block lg:self-start"
    >
      <FilterSidebar {...props} />
    </aside>
  );
}
