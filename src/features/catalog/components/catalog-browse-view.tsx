import Link from "next/link";
import { Breadcrumb, type BreadcrumbItem } from "@/components/common/breadcrumb";
import { Pagination } from "@/components/common/pagination";
import { AdSlot } from "@/components/monetization/ad-slot";
import { AffiliateDisclosureBanner } from "@/components/monetization/affiliate-disclosure-banner";
import { JsonLd } from "@/components/seo/json-ld";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import {
  DesktopFilterSidebar,
  MobileFilterTrigger,
} from "@/features/catalog/components/filter-sidebar";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { SortDropdown } from "@/features/catalog/components/sort-dropdown";
import {
  buildDiscoveryQueryString,
  parseCatalogQueryParams,
  toDiscoverySearchQuery,
} from "@/features/catalog/utils/catalog-query";
import { getOptionalAuthContext } from "@/lib/auth/session";
import {
  buildBreadcrumbListJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/seo/structured-data";
import {
  getPopularSearches,
  searchStorefrontCatalog,
} from "@/services/discovery.service";
import { getPublicMonetizationConfig } from "@/services/monetization.service";
import type { StorefrontDepartment } from "@/types/domain";

interface CatalogBrowseViewProps {
  title: string;
  description: string;
  basePath: string;
  department?: StorefrontDepartment;
  forcedCategory?: string;
  forcedBrand?: string;
  forcedMaxPrice?: number;
  forcedMinDiscount?: number;
  breadcrumbs: readonly BreadcrumbItem[];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  showPopularSearches?: boolean;
  recordSearchHistory?: boolean;
}

export async function CatalogBrowseView({
  title,
  description,
  basePath,
  department,
  forcedCategory,
  forcedBrand,
  forcedMaxPrice,
  forcedMinDiscount,
  breadcrumbs,
  searchParams,
  showPopularSearches = false,
  recordSearchHistory = false,
}: CatalogBrowseViewProps) {
  const resolvedParams = await searchParams;
  const rawParsed = parseCatalogQueryParams(resolvedParams, department, forcedCategory);
  const parsed = {
    ...rawParsed,
    ...(forcedBrand ? { brand: forcedBrand } : {}),
    ...(forcedMaxPrice !== undefined ? { maxPrice: forcedMaxPrice } : {}),
    ...(forcedMinDiscount !== undefined ? { minDiscount: forcedMinDiscount } : {}),
  };

  const session = recordSearchHistory ? await getOptionalAuthContext() : null;
  const [searchResponse, popularTerms, monetization] = await Promise.all([
    searchStorefrontCatalog(toDiscoverySearchQuery(parsed, 12), {
      recordHistoryUserId: session?.userId ?? null,
    }),
    showPopularSearches ? getPopularSearches(6) : Promise.resolve([]),
    getPublicMonetizationConfig(),
  ]);
  const categoryAdSlot =
    monetization.slots.find((s) => s.placementSurface === "CATEGORY_INLINE") ?? null;

  const activeCategoryGroup = department
    ? STOREFRONT_CATEGORIES.find((group) => group.slug === department)
    : undefined;

  const querySummary: Record<string, string | undefined> = {
    q: parsed.q,
    category: forcedCategory ? undefined : parsed.category,
    brand: forcedBrand ? undefined : parsed.brand,
    minPrice: parsed.minPrice !== undefined ? String(parsed.minPrice) : undefined,
    maxPrice:
      forcedMaxPrice !== undefined
        ? undefined
        : parsed.maxPrice !== undefined
          ? String(parsed.maxPrice)
          : undefined,
    minDiscount:
      forcedMinDiscount !== undefined
        ? undefined
        : parsed.minDiscount !== undefined
          ? String(parsed.minDiscount)
          : undefined,
    maxDiscount:
      parsed.maxDiscount !== undefined ? String(parsed.maxDiscount) : undefined,
    marketplace: parsed.marketplace,
    availability: parsed.availability !== "ALL" ? parsed.availability : undefined,
    size: parsed.size,
    color: parsed.color,
    minRating: parsed.minRating !== undefined ? String(parsed.minRating) : undefined,
    sort:
      parsed.sort !== "featured" && parsed.sort !== "recommended"
        ? parsed.sort
        : undefined,
  };

  const emitSeoSchemas = basePath !== "/search";

  return (
    <div className="dd-container space-y-6 py-8">
      {emitSeoSchemas ? (
        <JsonLd
          data={[
            buildBreadcrumbListJsonLd(breadcrumbs, basePath),
            buildCollectionPageJsonLd({
              name: title,
              description,
              path: basePath,
            }),
          ]}
        />
      ) : null}
      <Breadcrumb items={breadcrumbs} />

      <header className="space-y-3 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#172B40] uppercase">
            {searchResponse.dataMode === "database"
              ? "Live Verified Catalog"
              : "Development UI Fixture View"}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {searchResponse.totalItems}{" "}
            {searchResponse.totalItems === 1 ? "result" : "results"}
          </span>
        </div>

        <h1 className="dd-text-page-heading text-foreground">{title}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>

        {parsed.q ? (
          <p className="text-xs font-medium text-[#172B40]">
            Showing matches for{" "}
            <span className="font-bold">&ldquo;{parsed.q}&rdquo;</span>
          </p>
        ) : null}

        {showPopularSearches && popularTerms.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Popular:
            </span>
            {popularTerms.map((term) => (
              <Link
                key={term.queryText}
                href={`/search?q=${encodeURIComponent(term.queryText)}`}
                className="rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-[#8FC9F4] hover:bg-[#EAF5FF]"
              >
                {term.queryText}
              </Link>
            ))}
          </div>
        ) : null}

        {activeCategoryGroup && !forcedCategory ? (
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href={activeCategoryGroup.href}
              className={
                !parsed.category
                  ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                  : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
              }
            >
              All {activeCategoryGroup.name}
            </Link>
            {activeCategoryGroup.subcategories.map((sub) => {
              const active = parsed.category === sub.slug;
              const qs = buildDiscoveryQueryString(parsed, { category: sub.slug });
              return (
                <Link
                  key={sub.slug}
                  href={qs ? `${basePath}?${qs}` : sub.href}
                  className={
                    active
                      ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                  }
                >
                  {sub.name}
                </Link>
              );
            })}
          </div>
        ) : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-[272px_1fr]">
        <DesktopFilterSidebar
          department={department}
          activeQuery={parsed}
          basePath={basePath}
          facets={searchResponse.facets}
          dataMode={searchResponse.dataMode}
          hideCategoryList={Boolean(forcedCategory)}
        />

        <section aria-labelledby="catalog-results-heading" className="space-y-5">
          <h2 id="catalog-results-heading" className="sr-only">
            {title} catalog results
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <MobileFilterTrigger
              department={department}
              activeQuery={parsed}
              basePath={basePath}
              facets={searchResponse.facets}
              dataMode={searchResponse.dataMode}
              hideCategoryList={Boolean(forcedCategory)}
            />
            <p className="text-xs text-muted-foreground">
              Page {searchResponse.currentPage} of {searchResponse.totalPages} •{" "}
              {searchResponse.dataMode === "database"
                ? "PostgreSQL Full-Text Discovery"
                : "Development preview data"}
            </p>
            <SortDropdown value={parsed.sort} />
          </div>

          <ProductGrid
            products={searchResponse.items}
            columns={3}
            emptyActionHref={basePath}
            emptyTitle="No matching catalog items found"
            emptyDescription="Try removing one or more filters or broadening your search term."
          />

          <Pagination
            currentPage={searchResponse.currentPage}
            totalPages={searchResponse.totalPages}
            basePath={basePath}
            queryParams={querySummary}
          />

          <AffiliateDisclosureBanner compact />

          {emitSeoSchemas && categoryAdSlot ? (
            <AdSlot
              surface="CATEGORY_INLINE"
              settingsEnabled={monetization.adsenseEnabled}
              slotEnabled={categoryAdSlot.isEnabled}
              publisherId={monetization.adsensePublisherId}
              adsenseSlotId={categoryAdSlot.adsenseSlotId}
              adFormat={categoryAdSlot.adFormat}
              minHeightPx={categoryAdSlot.minHeightPx}
              slotLabel={categoryAdSlot.name}
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}
