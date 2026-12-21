import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { EmptyState } from "@/components/common/empty-state";
import { ProductGridSkeleton } from "@/components/common/skeletons";
import { SponsoredBadge } from "@/components/monetization/sponsored-badge";
import { JsonLd } from "@/components/seo/json-ld";
import { formatAdminTimestamp } from "@/features/admin/utils/formatters";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/seo/structured-data";
import { getPublicGuidesHubData } from "@/services/editorial-cms.service";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Editorial Buying Guides & Style Research",
  description:
    "Independent men's fashion buying guides, budget shirt fabric comparisons, everyday sneaker specs, skincare routines, and outfit blueprints on Dapper Drop.",
  canonicalPath: "/guides",
});

async function GuidesHubContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawTopic = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  const selectedTopic = rawTopic?.trim().toLowerCase() || undefined;

  const { dataMode, categories, articles } = await getPublicGuidesHubData({
    categorySlug: selectedTopic,
  });

  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Buying Guides" }];
  const featuredGuide = articles.find((a) => a.isFeatured) ?? articles[0] ?? null;
  const remainingGuides = featuredGuide
    ? articles.filter((a) => a.id !== featuredGuide.id)
    : [];

  return (
    <div className="dd-container space-y-8 py-8">
      <JsonLd
        data={[
          buildBreadcrumbListJsonLd(breadcrumbs, "/guides"),
          buildCollectionPageJsonLd({
            name: "Dapper Drop Editorial Buying Guides",
            description:
              "Research-led menswear, footwear, grooming, and comparison guides backed by textile specs and verified deal links.",
            path: "/guides",
          }),
        ]}
      />
      <Breadcrumb items={breadcrumbs} />

      <header className="space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold text-[#172B40] uppercase">
            <BookOpen className="size-3.5" aria-hidden="true" />
            {dataMode === "database"
              ? "Verified Editorial Library"
              : "Starter Editorial Preview"}
          </span>
          <span className="text-xs text-muted-foreground">
            {articles.length} {articles.length === 1 ? "guide" : "guides"}
          </span>
        </div>

        <h1 className="dd-text-page-heading text-foreground">
          Men&apos;s Fashion, Grooming &amp; Deal Buying Guides
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Practical material specifications, outsole construction checks, skincare UV
          filter comparisons, and capsule wardrobe combinations crafted to help shoppers
          evaluate real quality before visiting partner storefronts.
        </p>

        {categories.length > 0 ? (
          <nav
            aria-label="Editorial guide topics"
            className="flex flex-wrap gap-2 border-t border-border/70 pt-4"
          >
            <Link
              href="/guides"
              className={
                !selectedTopic
                  ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                  : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
              }
            >
              All Topics
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/guides?topic=${encodeURIComponent(cat.slug)}`}
                className={
                  selectedTopic === cat.slug
                    ? "rounded-full border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]"
                    : "rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                }
              >
                {cat.name}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {articles.length === 0 ? (
        <EmptyState
          title="No published guides in this topic yet"
          description="Editorial guides published in the Admin CMS will appear here automatically."
          actionLabel="View All Topics"
          actionHref="/guides"
        />
      ) : (
        <div className="space-y-8">
          {featuredGuide ? (
            <article className="grid overflow-hidden rounded-2xl border border-border bg-white shadow-xs md:grid-cols-12">
              <div className="relative aspect-[16/10] w-full bg-[#EAF5FF] md:col-span-5 md:aspect-auto">
                {featuredGuide.coverImageUrl ? (
                  <Image
                    src={featuredGuide.coverImageUrl}
                    alt={featuredGuide.coverImageAlt}
                    fill
                    priority
                    unoptimized={!featuredGuide.coverImageUrl.startsWith("/")}
                    sizes="(max-width: 768px) 100vw, 42vw"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="flex flex-col justify-between gap-4 p-6 md:col-span-7 md:p-8">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {featuredGuide.categoryName ? (
                      <span className="rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
                        {featuredGuide.categoryName}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {featuredGuide.readingTimeMinutes} min read
                    </span>
                    <SponsoredBadge
                      isSponsored={featuredGuide.isSponsored}
                      sponsorName={featuredGuide.sponsorName}
                    />
                  </div>
                  <h2 className="text-xl font-bold text-foreground sm:text-2xl">
                    <Link
                      href={`/guides/${encodeURIComponent(featuredGuide.slug)}`}
                      className="hover:underline"
                    >
                      {featuredGuide.title}
                    </Link>
                  </h2>
                  {featuredGuide.excerpt ? (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {featuredGuide.excerpt}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4 text-xs">
                  <p className="text-muted-foreground">
                    By{" "}
                    <strong className="text-foreground">
                      {featuredGuide.authorName}
                    </strong>
                    {featuredGuide.publishedAt
                      ? ` • ${formatAdminTimestamp(featuredGuide.publishedAt)}`
                      : ""}
                  </p>
                  <Link
                    href={`/guides/${encodeURIComponent(featuredGuide.slug)}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#172B40] hover:text-[#2C6B9E] hover:underline"
                  >
                    Read full guide
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ) : null}

          {remainingGuides.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {remainingGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#8FC9F4] hover:shadow-md"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full bg-[#EAF5FF]">
                      {guide.coverImageUrl ? (
                        <Image
                          src={guide.coverImageUrl}
                          alt={guide.coverImageAlt}
                          fill
                          unoptimized={!guide.coverImageUrl.startsWith("/")}
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="font-semibold text-[#2C6B9E]">
                          {guide.categoryName ?? "Editorial Guide"}
                        </span>
                        <span>{guide.readingTimeMinutes} min read</span>
                      </div>
                      <SponsoredBadge
                        isSponsored={guide.isSponsored}
                        sponsorName={guide.sponsorName}
                      />
                      <h2 className="text-base font-bold text-foreground">
                        <Link
                          href={`/guides/${encodeURIComponent(guide.slug)}`}
                          className="hover:underline"
                        >
                          {guide.title}
                        </Link>
                      </h2>
                      {guide.excerpt ? (
                        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {guide.excerpt}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/70 px-5 py-3 text-xs">
                    <span className="text-muted-foreground">{guide.authorName}</span>
                    <Link
                      href={`/guides/${encodeURIComponent(guide.slug)}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#172B40] hover:underline"
                    >
                      Read
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Clean SEO Internal Linking Hub */}
      <section
        aria-label="Explore related departments and budget pages"
        className="rounded-2xl border border-border bg-[#F7FAFD] p-6"
      >
        <h2 className="text-sm font-bold text-foreground">
          Connect Guides With Live Discovery Routes
        </h2>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link
            href="/men/clothing/shirts"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Men&apos;s Shirts
          </Link>
          <Link
            href="/men/clothing/jeans"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Men&apos;s Jeans
          </Link>
          <Link
            href="/men/shoes/sneakers"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Sneakers
          </Link>
          <Link
            href="/men/accessories/belts"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Leather Belts
          </Link>
          <Link
            href="/men/grooming/skincare"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Skincare Essentials
          </Link>
          <Link
            href="/deals/under-499"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Deals Under ₹499
          </Link>
          <Link
            href="/deals/under-999"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Deals Under ₹999
          </Link>
          <Link
            href="/brands"
            className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-foreground hover:border-[#8FC9F4]"
          >
            Featured Brands
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function GuidesHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <ProductGridSkeleton count={6} />
        </div>
      }
    >
      <GuidesHubContent searchParams={searchParams} />
    </Suspense>
  );
}
