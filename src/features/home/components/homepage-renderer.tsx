import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { CampaignBanner } from "@/components/common/campaign-banner";
import { EmptyState } from "@/components/common/empty-state";
import { AdSlot } from "@/components/monetization/ad-slot";
import { AffiliateDisclosureBanner } from "@/components/monetization/affiliate-disclosure-banner";
import { SponsoredBadge } from "@/components/monetization/sponsored-badge";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { BrandCard } from "@/features/catalog/components/brand-card";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { BUDGET_COLLECTIONS } from "@/features/catalog/data/fixtures";
import { NewsletterSection } from "@/features/home/components/newsletter-section";
import { SectionHeader } from "@/features/home/components/section-header";
import { selectProductsForHomepageSection } from "@/features/home/utils/homepage-sections";
import {
  getHomepageDiscoveryData,
  selectFixtureProductsForHomepageSection,
} from "@/services/discovery.service";
import { getPublicMonetizationConfig } from "@/services/monetization.service";

export async function HomepageRenderer() {
  const [data, monetization] = await Promise.all([
    getHomepageDiscoveryData(),
    getPublicMonetizationConfig(),
  ]);
  const isFixtureMode = data.dataMode === "fixture";

  const heroBanner = data.banners.find((b) => b.placement === "HERO") ?? null;
  const homeAdSlot =
    monetization.slots.find((s) => s.placementSurface === "HOME_INLINE") ?? null;

  return (
    <div className="dd-container space-y-14 py-8 sm:space-y-16 sm:py-10">
      {data.sections.length === 0 ? (
        <EmptyState
          title="Storefront homepage sections are not published yet"
          description="Curate and enable homepage sections and campaign banners in the Admin CMS to publish live collections here."
          actionLabel="Browse Active Deals"
          actionHref="/deals"
        />
      ) : null}

      {data.sections.map((section) => {
        const key = section.sectionKey;

        if (key === "hero") {
          return (
            <section key={key} aria-label="Main campaign banner">
              <CampaignBanner
                eyebrow={
                  section.eyebrow ?? "Dapper Drop • Curated Menswear & Deal Radar"
                }
                title={heroBanner?.title ?? section.title}
                description={
                  heroBanner?.subtitle ??
                  section.subtitle ??
                  "Discover men's fashion, everyday essentials, footwear, and grooming across trusted partner storefronts."
                }
                imageSrc={heroBanner?.imageUrl ?? "/campaigns/hero-campaign.jpg"}
                imageAlt="Editorial campaign banner introducing Dapper Drop menswear and grooming platform"
                ctaLabel={
                  heroBanner?.ctaLabel ?? section.ctaLabel ?? "Explore Today's Deals"
                }
                ctaHref={heroBanner?.ctaHref ?? section.ctaHref ?? "/deals"}
                secondaryCtaLabel="Browse Men's Catalog"
                secondaryCtaHref="/men"
                isSponsored={Boolean(
                  monetization.sponsoredPlacementsEnabled && heroBanner?.isSponsored,
                )}
                sponsorName={heroBanner?.sponsorName}
                sponsorshipDisclosure={heroBanner?.sponsorshipDisclosure}
                priority
              />
              <div className="mt-4">
                <AffiliateDisclosureBanner compact />
              </div>
            </section>
          );
        }

        if (key === "shop-by-category") {
          return (
            <section
              key={key}
              aria-labelledby="heading-shop-by-category"
              className="space-y-6"
            >
              <SectionHeader
                eyebrow={section.eyebrow ?? undefined}
                title={section.title}
                headingId="heading-shop-by-category"
                subtitle={section.subtitle ?? undefined}
                ctaLabel={section.ctaLabel ?? undefined}
                ctaHref={section.ctaHref ?? undefined}
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {STOREFRONT_CATEGORIES.map((category) => (
                  <div
                    key={category.slug}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all hover:border-[#8FC9F4] hover:shadow-md"
                  >
                    <Link href={category.href} className="group block">
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAF5FF]">
                        <Image
                          src={category.campaignImage}
                          alt={category.campaignAlt}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="space-y-1.5 p-4">
                        <h3 className="text-base font-semibold text-foreground">
                          {category.name}
                        </h3>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {category.summary}
                        </p>
                      </div>
                    </Link>
                    <div className="flex flex-wrap gap-1.5 border-t border-border/70 px-4 py-3">
                      {category.subcategories.slice(0, 4).map((sub) => (
                        <Link
                          key={sub.slug}
                          href={`/men/${category.slug}/${sub.slug}`}
                          className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:border-[#8FC9F4] hover:bg-[#EAF5FF]"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (key === "budget-collections") {
          return (
            <section
              key={key}
              aria-labelledby="heading-budget-collections"
              className="space-y-6"
            >
              <SectionHeader
                eyebrow={section.eyebrow ?? undefined}
                title={section.title}
                headingId="heading-budget-collections"
                subtitle={section.subtitle ?? undefined}
                ctaLabel={section.ctaLabel ?? undefined}
                ctaHref={section.ctaHref ?? undefined}
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {BUDGET_COLLECTIONS.map((bucket) => (
                  <Link
                    key={bucket.id}
                    href={bucket.href}
                    className="group flex flex-col justify-between rounded-2xl border border-border bg-gradient-to-br from-white to-[#EAF5FF] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#8FC9F4] hover:shadow-md"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#172B40] uppercase">
                        <Sparkles
                          className="size-3.5 text-[#66B3ED]"
                          aria-hidden="true"
                        />
                        Price Bracket
                      </span>
                      <h3 className="text-xl font-bold text-foreground">
                        {bucket.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {bucket.subtitle}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#172B40]">
                      <span>Filter drops</span>
                      <ArrowRight
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        }

        if (key === "featured-brands") {
          const spotlightBrands =
            section.config.spotlightBrandIds.length > 0
              ? data.brands.filter((b) =>
                  section.config.spotlightBrandIds.includes(b.id),
                )
              : data.brands.slice(0, section.maxItems);

          return (
            <section
              key={key}
              aria-labelledby="heading-featured-brands"
              className="space-y-6"
            >
              <SectionHeader
                eyebrow={section.eyebrow ?? undefined}
                title={section.title}
                headingId="heading-featured-brands"
                subtitle={section.subtitle ?? undefined}
                ctaLabel={section.ctaLabel ?? undefined}
                ctaHref={section.ctaHref ?? undefined}
                fixtureTag={isFixtureMode}
              />
              {spotlightBrands.length === 0 ? (
                <EmptyState
                  title="No featured brands published yet"
                  description="Publish active brands in the Admin CMS to highlight them on the storefront."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {spotlightBrands.map((brand) => (
                    <BrandCard key={brand.id} brand={brand} />
                  ))}
                </div>
              )}
            </section>
          );
        }

        if (key === "editorial-collections") {
          const collections =
            section.config.pinnedCollectionSlugs.length > 0
              ? data.collections.filter((col) =>
                  section.config.pinnedCollectionSlugs.includes(col.slug),
                )
              : data.collections;

          return (
            <section
              key={key}
              aria-labelledby="heading-editorial-collections"
              className="space-y-6"
            >
              <SectionHeader
                eyebrow={section.eyebrow ?? undefined}
                title={section.title}
                headingId="heading-editorial-collections"
                subtitle={section.subtitle ?? undefined}
                ctaLabel={section.ctaLabel ?? undefined}
                ctaHref={section.ctaHref ?? undefined}
              />
              {collections.length === 0 ? (
                <EmptyState
                  title="No editorial collections published yet"
                  description="Create and publish editorial lookbooks in Admin CMS to feature curated style stories here."
                />
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {collections.map((collection) => (
                    <article
                      key={collection.id}
                      className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-xs sm:grid-cols-12"
                    >
                      <div className="relative aspect-[4/3] w-full bg-[#EAF5FF] sm:col-span-5 sm:aspect-auto">
                        {collection.imageUrl ? (
                          <Image
                            src={collection.imageUrl}
                            alt={collection.title}
                            fill
                            unoptimized
                            sizes="(max-width: 768px) 100vw, 25vw"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#EAF5FF] p-4 text-center text-xs font-semibold text-[#172B40]">
                            Editorial Lookbook
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col justify-between gap-4 p-5 sm:col-span-7">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {collection.eyebrow ? (
                              <p className="text-[11px] font-semibold tracking-wider text-[#4E6075] uppercase">
                                {collection.eyebrow}
                              </p>
                            ) : null}
                            {monetization.sponsoredPlacementsEnabled ? (
                              <SponsoredBadge
                                isSponsored={collection.isSponsored}
                                sponsorName={collection.sponsorName}
                                sponsorshipDisclosure={collection.sponsorshipDisclosure}
                              />
                            ) : null}
                          </div>
                          <h3 className="text-lg font-semibold text-foreground">
                            {collection.title}
                          </h3>
                          {collection.description ? (
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {collection.description}
                            </p>
                          ) : null}
                        </div>
                        <Link
                          href={collection.ctaHref ?? "/men"}
                          className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#172B40] underline underline-offset-4 hover:text-[#66B3ED]"
                        >
                          {collection.ctaLabel ?? "Explore collection"}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        }

        if (key === "newsletter") {
          return (
            <div key={key} className="space-y-8">
              {homeAdSlot ? (
                <AdSlot
                  surface="HOME_INLINE"
                  settingsEnabled={monetization.adsenseEnabled}
                  slotEnabled={homeAdSlot.isEnabled}
                  publisherId={monetization.adsensePublisherId}
                  adsenseSlotId={homeAdSlot.adsenseSlotId}
                  adFormat={homeAdSlot.adFormat}
                  minHeightPx={homeAdSlot.minHeightPx}
                  slotLabel={homeAdSlot.name}
                />
              ) : null}
              <NewsletterSection
                eyebrow={section.eyebrow ?? undefined}
                title={section.title}
                subtitle={section.subtitle ?? undefined}
              />
            </div>
          );
        }

        const sectionProducts = isFixtureMode
          ? selectFixtureProductsForHomepageSection(key, section.maxItems)
          : selectProductsForHomepageSection(
              key,
              data.products,
              section.maxItems,
              section.config.pinnedProductIds,
            );

        return (
          <section key={key} aria-labelledby={`heading-${key}`} className="space-y-6">
            <SectionHeader
              eyebrow={section.eyebrow ?? undefined}
              title={section.title}
              headingId={`heading-${key}`}
              subtitle={section.subtitle ?? undefined}
              ctaLabel={section.ctaLabel ?? undefined}
              ctaHref={section.ctaHref ?? undefined}
              fixtureTag={isFixtureMode}
            />
            <ProductGrid
              products={sectionProducts}
              columns={4}
              emptyTitle="No published products in this section yet"
              emptyDescription="Published products assigned to this section will appear automatically when added."
              emptyActionLabel="Browse All Deals"
              emptyActionHref="/deals"
            />
          </section>
        );
      })}
    </div>
  );
}
