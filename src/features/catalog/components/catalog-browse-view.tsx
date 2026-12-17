import Link from "next/link";
import { Info } from "lucide-react";
import { Breadcrumb, type BreadcrumbItem } from "@/components/common/breadcrumb";
import { Pagination } from "@/components/common/pagination";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { siteConfig } from "@/config/site";
import {
  DesktopFilterSidebar,
  MobileFilterTrigger,
} from "@/features/catalog/components/filter-sidebar";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { SortDropdown } from "@/features/catalog/components/sort-dropdown";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import {
  filterAndSortProducts,
  paginateItems,
  parseCatalogQueryParams,
} from "@/features/catalog/utils/catalog-query";
import type { StorefrontDepartment } from "@/types/domain";
import { cn } from "cn";

interface CatalogBrowseViewProps {
  title: string;
  description: string;
  basePath: string;
  breadcrumbs: readonly BreadcrumbItem[];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  department?: StorefrontDepartment;
}

export async function CatalogBrowseView({
  title,
  description,
  basePath,
  breadcrumbs,
  searchParams,
  department,
}: CatalogBrowseViewProps) {
  const rawParams = await searchParams;
  const parsed = parseCatalogQueryParams(rawParams, department);

  const categoryGroup = department
    ? STOREFRONT_CATEGORIES.find((group) => group.slug === department)
    : undefined;

  const filtered = filterAndSortProducts(DEMO_FIXTURE_PRODUCTS, {
    q: parsed.q,
    department: parsed.department,
    category: parsed.category,
    brand: parsed.brand,
    maxPriceInr: parsed.maxPrice,
    minDiscountPercent: parsed.minDiscount,
    inStockOnly: parsed.inStockOnly,
    sort: parsed.sort,
  });

  const paginated = paginateItems(filtered, parsed.page, 8);

  const queryForPagination: Record<string, string | undefined> = {
    q: parsed.q,
    category: parsed.category,
    brand: parsed.brand,
    maxPrice: parsed.maxPrice ? String(parsed.maxPrice) : undefined,
    minDiscount: parsed.minDiscount ? String(parsed.minDiscount) : undefined,
    inStockOnly: parsed.inStockOnly ? "true" : undefined,
    sort: parsed.sort !== "featured" ? parsed.sort : undefined,
  };

  return (
    <div className="dd-container space-y-6 py-6 sm:py-8">
      <Breadcrumb items={breadcrumbs} />

      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
              Dev Fixture Catalog
            </span>
            {parsed.q ? (
              <span className="text-xs font-medium text-muted-foreground">
                Query: &ldquo;{parsed.q}&rdquo;
              </span>
            ) : null}
          </div>
          <h1 className="dd-text-page-heading text-foreground">{title}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MobileFilterTrigger
            subcategories={categoryGroup?.subcategories}
            activeDepartment={parsed.department}
            activeCategory={parsed.category}
            activeBrand={parsed.brand}
            activeMaxPrice={parsed.maxPrice}
            activeMinDiscount={parsed.minDiscount}
            inStockOnly={parsed.inStockOnly}
          />
          <SortDropdown value={parsed.sort} />
        </div>
      </div>

      {categoryGroup ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={categoryGroup.href}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              !parsed.category
                ? "border-[#66B3ED] bg-[#8FC9F4] text-[#172B40]"
                : "border-border bg-white text-foreground hover:bg-[#EAF5FF]",
            )}
          >
            All {categoryGroup.name}
          </Link>
          {categoryGroup.subcategories.map((sub) => {
            const active = parsed.category === sub.slug;
            return (
              <Link
                key={sub.slug}
                href={sub.href}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[#66B3ED] bg-[#8FC9F4] font-semibold text-[#172B40]"
                    : "border-border bg-white text-foreground hover:bg-[#EAF5FF]",
                )}
              >
                {sub.name}
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-white px-4 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-[#2C6B9E]" aria-hidden="true" />
        <p>
          Showing <strong>{paginated.totalItems}</strong> sample fixture item
          {paginated.totalItems === 1 ? "" : "s"}. {siteConfig.fixtureBannerNotice}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <DesktopFilterSidebar
          subcategories={categoryGroup?.subcategories}
          activeDepartment={parsed.department}
          activeCategory={parsed.category}
          activeBrand={parsed.brand}
          activeMaxPrice={parsed.maxPrice}
          activeMinDiscount={parsed.minDiscount}
          inStockOnly={parsed.inStockOnly}
        />

        <div className="space-y-6">
          <ProductGrid
            products={paginated.items}
            columns={3}
            emptyActionHref={basePath}
            emptyActionLabel="Clear active filters"
          />
          <Pagination
            currentPage={paginated.currentPage}
            totalPages={paginated.totalPages}
            basePath={basePath}
            queryParams={queryForPagination}
          />
        </div>
      </div>
    </div>
  );
}
