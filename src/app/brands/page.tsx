import type { Metadata } from "next";
import { Info } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { BrandCard } from "@/features/catalog/components/brand-card";
import { DEMO_FIXTURE_BRANDS } from "@/features/catalog/data/fixtures";

export const metadata: Metadata = {
  title: "Brands Directory",
  description:
    "Browse Dapper Drop sample brand fixtures across Clothing, Shoes, Accessories, and Grooming.",
};

export default function BrandsPage() {
  return (
    <div className="dd-container space-y-8 py-6 sm:py-10">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Brands" }]} />

      <div className="space-y-3 rounded-2xl border border-border bg-white p-6 sm:p-8">
        <span className="inline-flex rounded-full border border-border bg-[#EAF5FF] px-3 py-0.5 text-xs font-semibold text-[#172B40]">
          Brand Directory • Sample Fixtures
        </span>
        <h1 className="dd-text-page-heading text-foreground">Featured Brands</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Sample brand profiles demonstrating Dapper Drop&apos;s brand-level deal
          filtering and catalog attribution layout prior to live partner ingestion.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-[#2C6B9E]" aria-hidden="true" />
        <p>
          These brand entries are clearly labelled Phase 02 UI development fixtures and
          do not imply official brand endorsements or active storefront partnerships.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DEMO_FIXTURE_BRANDS.map((brand) => (
          <BrandCard key={brand.slug} brand={brand} />
        ))}
      </div>
    </div>
  );
}
