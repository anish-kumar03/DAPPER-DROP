import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchPageSkeleton } from "@/components/common/skeletons";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { CatalogBrowseView } from "@/features/catalog/components/catalog-browse-view";
import { BUDGET_COLLECTIONS } from "@/features/catalog/data/fixtures";
import { findSubcategoryMeta } from "@/services/discovery.service";
import type { StorefrontDepartment } from "@/types/domain";

interface SubcategoryBrowsePageProps {
  department: StorefrontDepartment;
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function SubcategoryBrowseContent({
  department,
  params,
  searchParams,
}: SubcategoryBrowsePageProps) {
  const { category: categorySlug } = await params;
  const matched = findSubcategoryMeta(department, categorySlug);
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === department);

  if (!matched || !group) {
    notFound();
  }

  const { subcategory } = matched;

  return (
    <div className="space-y-2">
      <CatalogBrowseView
        title={subcategory.name}
        description={subcategory.description}
        basePath={`/men/${department}/${categorySlug}`}
        department={department}
        forcedCategory={categorySlug}
        searchParams={searchParams}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Men", href: "/men" },
          { label: group.name, href: group.href },
          { label: subcategory.name },
        ]}
      />

      <section
        aria-label={`Related ${group.name} categories and budget collections`}
        className="dd-container space-y-6 pb-10"
      >
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold text-foreground">
            Explore More in {group.name}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {group.subcategories.map((sub) => (
              <Link
                key={sub.slug}
                href={`/men/${department}/${sub.slug}`}
                aria-current={sub.slug === categorySlug ? "page" : undefined}
                className={
                  sub.slug === categorySlug
                    ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                {sub.name}
              </Link>
            ))}
          </div>

          <div className="mt-5 border-t border-border/70 pt-4">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Related Price Collections &amp; Guides
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {BUDGET_COLLECTIONS.map((bucket) => (
                <Link
                  key={bucket.id}
                  href={bucket.href}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-[#8FC9F4] hover:bg-[#EAF5FF]"
                >
                  {bucket.title}
                </Link>
              ))}
              <Link
                href="/guides"
                className="rounded-lg border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40] hover:bg-[#8FC9F4]/40"
              >
                Read Buying Guides
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function SubcategoryBrowsePage(props: SubcategoryBrowsePageProps) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <SearchPageSkeleton />
        </div>
      }
    >
      <SubcategoryBrowseContent {...props} />
    </Suspense>
  );
}
