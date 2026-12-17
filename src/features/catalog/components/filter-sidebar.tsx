"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { DEMO_FIXTURE_BRANDS } from "@/features/catalog/data/fixtures";
import type { CategorySubcategory, StorefrontDepartment } from "@/types/domain";

interface FilterSidebarProps {
  subcategories?: readonly CategorySubcategory[];
  activeDepartment?: StorefrontDepartment;
  activeCategory?: string;
  activeBrand?: string;
  activeMaxPrice?: number;
  activeMinDiscount?: number;
  inStockOnly?: boolean;
}

const BUDGET_PRESETS = [
  { label: "Any Budget", value: undefined },
  { label: "Under ₹999", value: 999 },
  { label: "Under ₹1,999", value: 1999 },
  { label: "Under ₹3,999", value: 3999 },
] as const;

const DISCOUNT_PRESETS = [
  { label: "All Markdowns", value: undefined },
  { label: "20% or more", value: 20 },
  { label: "40% or more", value: 40 },
] as const;

function FilterContent({
  subcategories,
  activeDepartment,
  activeCategory,
  activeBrand,
  activeMaxPrice,
  activeMinDiscount,
  inStockOnly,
  onAfterApply,
}: FilterSidebarProps & { onAfterApply?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
    onAfterApply?.();
  }

  function resetAll() {
    router.push(pathname);
    onAfterApply?.();
  }

  const departmentBrands = activeDepartment
    ? DEMO_FIXTURE_BRANDS.filter((b) => b.department === activeDepartment)
    : DEMO_FIXTURE_BRANDS;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-sm font-bold text-foreground">Filters</h2>
        <button
          type="button"
          onClick={resetAll}
          className="text-xs font-semibold text-[#2C6B9E] hover:underline"
        >
          Reset all
        </button>
      </div>

      {subcategories && subcategories.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            Category
          </h3>
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                onClick={() => updateParam("category", undefined)}
                className={cn(
                  "w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  !activeCategory
                    ? "bg-[#EAF5FF] font-semibold text-[#172B40]"
                    : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground",
                )}
              >
                All Categories
              </button>
            </li>
            {subcategories.map((sub) => {
              const selected = activeCategory === sub.slug;
              return (
                <li key={sub.slug}>
                  <button
                    type="button"
                    onClick={() =>
                      updateParam("category", selected ? undefined : sub.slug)
                    }
                    className={cn(
                      "w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                      selected
                        ? "bg-[#EAF5FF] font-semibold text-[#172B40]"
                        : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground",
                    )}
                  >
                    {sub.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Price Ceiling
        </h3>
        <div className="grid grid-cols-1 gap-1">
          {BUDGET_PRESETS.map((preset) => {
            const selected = activeMaxPrice === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  updateParam(
                    "maxPrice",
                    preset.value ? String(preset.value) : undefined,
                  )
                }
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  selected
                    ? "bg-[#EAF5FF] font-semibold text-[#172B40]"
                    : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Discount
        </h3>
        <div className="grid grid-cols-1 gap-1">
          {DISCOUNT_PRESETS.map((preset) => {
            const selected = activeMinDiscount === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  updateParam(
                    "minDiscount",
                    preset.value ? String(preset.value) : undefined,
                  )
                }
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  selected
                    ? "bg-[#EAF5FF] font-semibold text-[#172B40]"
                    : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Brand
        </h3>
        <div className="grid grid-cols-1 gap-1">
          {departmentBrands.map((brand) => {
            const selected = activeBrand === brand.slug;
            return (
              <button
                key={brand.slug}
                type="button"
                onClick={() => updateParam("brand", selected ? undefined : brand.slug)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  selected
                    ? "bg-[#EAF5FF] font-semibold text-[#172B40]"
                    : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground",
                )}
              >
                {brand.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-foreground">
          <span>In-stock fixtures only</span>
          <input
            type="checkbox"
            checked={Boolean(inStockOnly)}
            onChange={(event) =>
              updateParam("inStockOnly", event.target.checked ? "true" : undefined)
            }
            className="size-4 rounded border-border accent-[#172B40]"
          />
        </label>
      </div>
    </div>
  );
}

export function MobileFilterTrigger(props: FilterSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setMobileOpen(true)}
        className="gap-1.5"
      >
        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
        <span>Filters</span>
      </Button>

      <Drawer
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        side="left"
        title="Filter Drops"
        description="Narrow development fixtures by category, budget, and brand."
      >
        <FilterContent {...props} onAfterApply={() => setMobileOpen(false)} />
      </Drawer>
    </div>
  );
}

export function DesktopFilterSidebar(props: FilterSidebarProps) {
  return (
    <aside
      aria-label="Product filters"
      className="sticky top-28 hidden h-fit rounded-2xl border border-border bg-card p-5 lg:block"
    >
      <FilterContent {...props} />
    </aside>
  );
}

export function FilterSidebar(props: FilterSidebarProps) {
  return (
    <>
      <MobileFilterTrigger {...props} />
      <DesktopFilterSidebar {...props} />
    </>
  );
}
