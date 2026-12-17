import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Info, Wallet } from "lucide-react";
import { CampaignBanner } from "@/components/common/campaign-banner";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { getEnabledHomepageSections } from "@/config/homepage";
import { siteConfig } from "@/config/site";
import { BrandCard } from "@/features/catalog/components/brand-card";
import { CategoryTile } from "@/features/catalog/components/category-tile";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import {
  BUDGET_COLLECTIONS,
  DEMO_EDITORIAL_COLLECTIONS,
  DEMO_FIXTURE_BRANDS,
  DEMO_FIXTURE_PRODUCTS,
} from "@/features/catalog/data/fixtures";
import { NewsletterSection } from "@/features/home/components/newsletter-section";
import { SectionHeader } from "@/features/home/components/section-header";
import type { CatalogProductFixture, HomepageSectionConfig } from "@/types/domain";

function getProductsForSection(
  section: HomepageSectionConfig,
): readonly CatalogProductFixture[] {
  const limit = section.maxItems ?? 4;

  switch (section.id) {
    case "todays-best-deals":
      return DEMO_FIXTURE_PRODUCTS.filter((p) => p.isTodaysBest).slice(0, limit);
    case "trending-shirts":
      return DEMO_FIXTURE_PRODUCTS.filter((p) => p.subcategory === "shirts").slice(
        0,
        limit,
      );
    case "tees-and-essentials":
      return DEMO_FIXTURE_PRODUCTS.filter((p) =>
        ["t-shirts", "polo-t-shirts", "hoodies", "innerwear"].includes(p.subcategory),
      ).slice(0, limit);
    case "bottoms":
      return DEMO_FIXTURE_PRODUCTS.filter((p) =>
        ["jeans", "trousers", "cargos", "joggers"].includes(p.subcategory),
      ).slice(0, limit);
    case "shoes-and-sneakers":
      return DEMO_FIXTURE_PRODUCTS.filter((p) =>
        ["sneakers", "sports-shoes", "casual-shoes", "slides"].includes(p.subcategory),
      ).slice(0, limit);
    case "formal-footwear":
      return DEMO_FIXTURE_PRODUCTS.filter((p) =>
        ["formal-shoes", "loafers"].includes(p.subcategory),
      ).slice(0, limit);
    case "accessories":
      return DEMO_FIXTURE_PRODUCTS.filter((p) => p.department === "accessories").slice(
        0,
        limit,
      );
    case "grooming":
      return DEMO_FIXTURE_PRODUCTS.filter((p) => p.department === "grooming").slice(
        0,
        limit,
      );
    case "recently-added":
      return DEMO_FIXTURE_PRODUCTS.filter((p) => p.isRecentlyAdded).slice(0, limit);
    default:
      return [];
  }
}

function renderSection(section: HomepageSectionConfig) {
  switch (section.id) {
    case "hero":
      return (
        <section key={section.id} id={section.id} className="space-y-4">
          <CampaignBanner
            eyebrow={section.eyebrow ?? "Dapper Drop"}
            title={section.title}
            description={section.subtitle ?? siteConfig.description}
            imageSrc="/campaigns/hero-campaign.jpg"
            imageAlt="Minimalist menswear architectural studio with sky-blue light beams and navy garments"
            ctaLabel={section.ctaLabel ?? "Explore Deals"}
            ctaHref={section.ctaHref ?? "/deals"}
            secondaryCtaLabel="Browse Men's Hub"
            secondaryCtaHref="/men"
            priority
          />
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
            <Info
              className="mt-0.5 size-4 shrink-0 text-[#2C6B9E]"
              aria-hidden="true"
            />
            <p>{siteConfig.fixtureBannerNotice}</p>
          </div>
        </section>
      );

    case "shop-by-category":
      return (
        <section key={section.id} id={section.id} className="space-y-5">
          <SectionHeader
            eyebrow={section.eyebrow}
            title={section.title}
            subtitle={section.subtitle}
            ctaLabel={section.ctaLabel}
            ctaHref={section.ctaHref}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STOREFRONT_CATEGORIES.map((category) => (
              <CategoryTile
                key={category.slug}
                title={category.name}
                subtitle={category.summary}
                href={category.href}
                department={category.slug}
                countLabel={`${category.subcategories.length} categories`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {STOREFRONT_CATEGORIES.flatMap((group) =>
              group.subcategories.slice(0, 3),
            ).map((sub) => (
              <Link
                key={sub.href}
                href={sub.href}
                className="rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-[#66B3ED] hover:bg-[#EAF5FF]"
              >
                {sub.name}
              </Link>
            ))}
          </div>
        </section>
      );

    case "todays-best-deals":
    case "trending-shirts":
    case "tees-and-essentials":
    case "bottoms":
    case "shoes-and-sneakers":
    case "formal-footwear":
    case "accessories":
    case "grooming":
    case "recently-added": {
      const products = getProductsForSection(section);
      return (
        <section key={section.id} id={section.id} className="space-y-5">
          <SectionHeader
            eyebrow={section.eyebrow}
            title={section.title}
            subtitle={section.subtitle}
            ctaLabel={section.ctaLabel}
            ctaHref={section.ctaHref}
            fixtureTag
          />
          <ProductGrid products={products} />
        </section>
      );
    }

    case "budget-collections":
      return (
        <section key={section.id} id={section.id} className="space-y-5">
          <SectionHeader
            eyebrow={section.eyebrow}
            title={section.title}
            subtitle={section.subtitle}
            ctaLabel={section.ctaLabel}
            ctaHref={section.ctaHref}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BUDGET_COLLECTIONS.map((bucket) => (
              <Link
                key={bucket.id}
                href={bucket.href}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-[#66B3ED] hover:bg-[#EAF5FF]/45"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EAF5FF] text-[#172B40]">
                    <Wallet className="size-5" aria-hidden="true" />
                  </span>
                  <ArrowRight
                    className="size-4 text-[#4E6075] transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{bucket.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {bucket.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      );

    case "featured-brands":
      return (
        <section key={section.id} id={section.id} className="space-y-5">
          <SectionHeader
            eyebrow={section.eyebrow}
            title={section.title}
            subtitle={section.subtitle}
            ctaLabel={section.ctaLabel}
            ctaHref={section.ctaHref}
            fixtureTag
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_FIXTURE_BRANDS.slice(0, section.maxItems ?? 6).map((brand) => (
              <BrandCard key={brand.slug} brand={brand} />
            ))}
          </div>
        </section>
      );

    case "editorial-collections":
      return (
        <section key={section.id} id={section.id} className="space-y-5">
          <SectionHeader
            eyebrow={section.eyebrow}
            title={section.title}
            subtitle={section.subtitle}
            ctaLabel={section.ctaLabel}
            ctaHref={section.ctaHref}
          />
          <div className="grid gap-5 md:grid-cols-2">
            {DEMO_EDITORIAL_COLLECTIONS.map((editorial) => (
              <Link
                key={editorial.id}
                href={editorial.href}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-[#66B3ED] hover:shadow-md"
              >
                <div className="relative aspect-video bg-[#EAF5FF]">
                  <Image
                    src={editorial.imageSrc}
                    alt={editorial.imageAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="space-y-2 p-5">
                  <p className="dd-text-caption font-semibold tracking-wider text-[#4E6075] uppercase">
                    {editorial.eyebrow}
                  </p>
                  <h3 className="text-lg font-bold text-foreground">
                    {editorial.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {editorial.description}
                  </p>
                  <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#172B40]">
                    <span>{editorial.ctaLabel}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      );

    case "newsletter":
      return (
        <NewsletterSection
          key={section.id}
          eyebrow={section.eyebrow}
          title={section.title}
          subtitle={section.subtitle}
        />
      );

    default:
      return null;
  }
}

export function HomepageRenderer() {
  const sections = getEnabledHomepageSections();

  return (
    <div className="dd-container flex flex-col gap-12 py-6 sm:gap-14 sm:py-10">
      {sections.map((section) => renderSection(section))}
    </div>
  );
}
