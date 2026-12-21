import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { CampaignBanner } from "@/components/common/campaign-banner";
import { JsonLd } from "@/components/seo/json-ld";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { CategoryTile } from "@/features/catalog/components/category-tile";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/seo/structured-data";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Men's Departments",
  description:
    "Explore Clothing, Shoes, Accessories, and Grooming departments across 34 curated categories on Dapper Drop.",
  canonicalPath: "/men",
});

export default function MenHubPage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Men" }];
  return (
    <div className="dd-container space-y-10 py-6 sm:py-10">
      <JsonLd
        data={[
          buildBreadcrumbListJsonLd(breadcrumbs, "/men"),
          buildCollectionPageJsonLd({
            name: "Men's Departments Directory",
            description:
              "Browse all 34 curated categories across Clothing, Footwear, Accessories, and Grooming.",
            path: "/men",
          }),
        ]}
      />
      <Breadcrumb items={breadcrumbs} />

      <CampaignBanner
        eyebrow="Men's Directory • 34 Categories"
        title="Everything curated for the modern men's wardrobe."
        description="Navigate across Clothing, Footwear, Accessories, and Daily Grooming—engineered for crisp comparisons and verified deal discovery."
        imageSrc="/campaigns/menswear-campaign.jpg"
        imageAlt="Minimalist menswear linen, navy wool, and ice-blue poplin editorial fabrics"
        ctaLabel="Browse Today's Deals"
        ctaHref="/deals"
        secondaryCtaLabel="Explore Brands"
        secondaryCtaHref="/brands"
        priority
      />

      <section className="space-y-5">
        <h2 className="dd-text-section-heading text-foreground">
          Core Men&apos;s Departments
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STOREFRONT_CATEGORIES.map((group) => (
            <CategoryTile
              key={group.slug}
              title={group.name}
              subtitle={group.summary}
              href={group.href}
              department={group.slug}
              countLabel={`${group.subcategories.length} subcategories`}
            />
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="dd-text-section-heading text-foreground">
          Complete Subcategory Index
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          {STOREFRONT_CATEGORIES.map((group) => (
            <div
              key={group.slug}
              className="space-y-4 rounded-2xl border border-border bg-white p-6"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="text-lg font-bold text-foreground">{group.name}</h3>
                  <p className="text-xs text-muted-foreground">{group.summary}</p>
                </div>
                <Link
                  href={group.href}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#172B40] hover:underline"
                >
                  Open
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {group.subcategories.map((sub) => (
                  <li key={sub.slug}>
                    <Link
                      href={sub.href}
                      className="block rounded-xl border border-border/70 bg-[#F7FAFD] px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-[#66B3ED] hover:bg-[#EAF5FF]"
                    >
                      {sub.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
