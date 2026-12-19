import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Clock, ExternalLink, UserCheck } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { ProductDetailSkeleton } from "@/components/common/skeletons";
import { AdSlot } from "@/components/monetization/ad-slot";
import { AffiliateDisclosureBanner } from "@/components/monetization/affiliate-disclosure-banner";
import { SponsoredBadge } from "@/components/monetization/sponsored-badge";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { formatAdminTimestamp } from "@/features/admin/utils/formatters";
import {
  STARTER_EDITORIAL_GUIDES,
  parseGuideMarkdownSections,
} from "@/features/editorial/data/starter-guides";
import { NOINDEX_NOFOLLOW_ROBOTS, buildPublicPageMetadata } from "@/lib/seo/metadata";
import {
  buildArticleStructuredData,
  buildBreadcrumbListJsonLd,
} from "@/lib/seo/structured-data";
import { getPublicGuideDetailBySlug } from "@/services/editorial-cms.service";
import { getPublicMonetizationConfig } from "@/services/monetization.service";
import { formatDiscountLabel, formatMinorUnits } from "@/utils/format";

export function generateStaticParams() {
  return STARTER_EDITORIAL_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { article } = await getPublicGuideDetailBySlug(slug);
  if (!article) {
    return {
      title: "Guide Not Found",
      robots: NOINDEX_NOFOLLOW_ROBOTS,
    };
  }

  const metaTitle = article.seoTitle ?? article.title;
  const metaDescription =
    article.seoDescription ??
    article.excerpt ??
    `${article.title} — research-led buying guide and comparison by ${article.authorName} on Dapper Drop.`;

  return buildPublicPageMetadata({
    title: metaTitle,
    description: metaDescription,
    canonicalPath: article.canonicalUrl ?? `/guides/${article.slug}`,
    ogImageUrl: article.coverImageUrl,
    ogImageAlt: article.coverImageAlt,
    ogType: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
    authors: [article.authorName],
  });
}

async function GuideDetailContent({ slug }: { slug: string }) {
  const [{ dataMode, article, relatedGuides }, monetization] = await Promise.all([
    getPublicGuideDetailBySlug(slug),
    getPublicMonetizationConfig(),
  ]);
  if (!article) {
    notFound();
  }
  const editorialAdSlot =
    monetization.slots.find((s) => s.placementSurface === "EDITORIAL_INLINE") ?? null;

  const sections = parseGuideMarkdownSections(article.bodyMarkdown);
  const departmentMeta = article.relatedDepartment
    ? STOREFRONT_CATEGORIES.find((g) => g.slug === article.relatedDepartment)
    : undefined;

  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Buying Guides", href: "/guides" },
    ...(article.categoryName && article.categorySlug
      ? [
          {
            label: article.categoryName,
            href: `/guides?topic=${encodeURIComponent(article.categorySlug)}`,
          },
        ]
      : []),
    { label: article.title },
  ];

  return (
    <article className="dd-container space-y-10 py-8">
      <JsonLd
        data={[
          buildBreadcrumbListJsonLd(breadcrumbs, `/guides/${article.slug}`),
          buildArticleStructuredData({
            slug: article.slug,
            title: article.seoTitle ?? article.title,
            description:
              article.seoDescription ??
              article.excerpt ??
              `${article.title} by ${article.authorName}`,
            imageUrl: article.coverImageUrl,
            authorName: article.authorName,
            categoryName: article.categoryName,
            publishedAt: article.publishedAt,
            updatedAt: article.updatedAt,
          }),
        ]}
      />
      <Breadcrumb items={breadcrumbs} />

      <header className="space-y-5 rounded-2xl border border-border bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold text-[#172B40] uppercase">
            <BookOpen className="size-3.5" aria-hidden="true" />
            {article.categoryName ?? "Editorial Guide"}
          </span>
          {dataMode === "fixture" ? (
            <span className="rounded-full border border-border bg-[#F7FAFD] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Starter Editorial Preview
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            {article.readingTimeMinutes} min read
          </span>
          {monetization.sponsoredPlacementsEnabled ? (
            <SponsoredBadge
              isSponsored={article.isSponsored}
              sponsorName={article.sponsorName}
              sponsorshipDisclosure={article.sponsorshipDisclosure}
              showDisclosure
            />
          ) : null}
        </div>

        <h1 className="dd-text-page-heading max-w-4xl text-foreground">
          {article.title}
        </h1>

        {article.excerpt ? (
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            {article.excerpt}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <UserCheck className="size-4 text-[#16865B]" aria-hidden="true" />
            <span>
              Researched by{" "}
              <strong className="text-foreground">{article.authorName}</strong>
              {article.authorRole ? ` (${article.authorRole})` : ""}
            </span>
          </div>
          {article.publishedAt ? (
            <span>Published {formatAdminTimestamp(article.publishedAt)}</span>
          ) : null}
        </div>

        {article.coverImageUrl ? (
          <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl border border-border bg-[#EAF5FF]">
            <Image
              src={article.coverImageUrl}
              alt={article.coverImageAlt}
              fill
              priority
              unoptimized={!article.coverImageUrl.startsWith("/")}
              sizes="(max-width: 1024px) 100vw, 1100px"
              className="object-cover"
            />
          </div>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 rounded-2xl border border-border bg-white p-6 sm:p-8 lg:col-span-8">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 space-y-3"
            >
              {section.heading ? (
                <h2 className="text-lg font-bold text-foreground sm:text-xl">
                  {section.heading}
                </h2>
              ) : null}
              {section.blocks.map((block, idx) =>
                block.type === "list" && block.items ? (
                  <ul
                    key={`${section.id}-list-${idx}`}
                    className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground"
                  >
                    {block.items.map((entry, entryIdx) => (
                      <li key={entryIdx}>{entry}</li>
                    ))}
                  </ul>
                ) : (
                  <p
                    key={`${section.id}-p-${idx}`}
                    className="text-sm leading-relaxed text-muted-foreground"
                  >
                    {block.text}
                  </p>
                ),
              )}
            </section>
          ))}

          {article.authorBio ? (
            <aside className="rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs">
              <p className="font-bold text-foreground">
                About {article.authorName}
                {article.authorRole ? ` • ${article.authorRole}` : ""}
              </p>
              <p className="mt-1 text-muted-foreground">{article.authorBio}</p>
            </aside>
          ) : null}
        </div>

        <aside className="space-y-5 lg:col-span-4">
          {sections.some((s) => s.heading) ? (
            <nav
              aria-label="Article table of contents"
              className="space-y-2.5 rounded-2xl border border-border bg-white p-5"
            >
              <h2 className="text-xs font-bold tracking-wider text-foreground uppercase">
                In This Guide
              </h2>
              <ul className="space-y-1.5 text-xs">
                {sections
                  .filter((s) => s.heading)
                  .map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="text-[#2C6B9E] hover:text-[#172B40] hover:underline"
                      >
                        {section.heading}
                      </a>
                    </li>
                  ))}
              </ul>
            </nav>
          ) : null}

          {departmentMeta ? (
            <div className="space-y-3 rounded-2xl border border-border bg-white p-5">
              <h2 className="text-xs font-bold tracking-wider text-foreground uppercase">
                Explore {departmentMeta.name}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {departmentMeta.subcategories.slice(0, 6).map((sub) => (
                  <Link
                    key={sub.slug}
                    href={sub.href}
                    className="rounded-full border border-border bg-[#F7FAFD] px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-[#8FC9F4]"
                  >
                    {sub.name}
                  </Link>
                ))}
              </div>
              <Link
                href={departmentMeta.href}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B40] hover:underline"
              >
                Open full {departmentMeta.name} hub
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          <div className="space-y-2.5 rounded-2xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 p-5 text-xs">
            <h2 className="font-bold text-[#172B40]">Editorial Integrity Policy</h2>
            <p className="text-[#4E6075]">
              Dapper Drop guides focus on material specs, sizing mechanics, and verified
              care notes. Outbound product links route cleanly via{" "}
              <code>/go/[offerId]</code> to partner marketplaces.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/deals/under-999"
                className="font-semibold text-[#172B40] underline"
              >
                Under ₹999 Deals
              </Link>
              <Link href="/compare" className="font-semibold text-[#172B40] underline">
                Compare Specs
              </Link>
              <Link
                href="/affiliate-disclosure"
                className="font-semibold text-[#172B40] underline"
              >
                Affiliate Disclosure
              </Link>
            </div>
          </div>

          <AffiliateDisclosureBanner compact />

          {editorialAdSlot ? (
            <AdSlot
              surface="EDITORIAL_INLINE"
              settingsEnabled={monetization.adsenseEnabled}
              slotEnabled={editorialAdSlot.isEnabled}
              publisherId={monetization.adsensePublisherId}
              adsenseSlotId={editorialAdSlot.adsenseSlotId}
              adFormat={editorialAdSlot.adFormat}
              minHeightPx={editorialAdSlot.minHeightPx}
              slotLabel={editorialAdSlot.name}
            />
          ) : null}
        </aside>
      </div>

      {/* Referenced Verified Catalog Products */}
      {article.relatedProducts.length > 0 ? (
        <section aria-labelledby="related-products-heading" className="space-y-4">
          <h2 id="related-products-heading" className="dd-text-section-heading">
            Linked Catalog Entries Referenced in This Guide
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {article.relatedProducts.map((prod) => (
              <div
                key={prod.productId}
                className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 text-xs"
              >
                <div className="space-y-2">
                  <p className="font-semibold text-[#4E6075] uppercase">{prod.brand}</p>
                  <h3 className="text-sm font-bold text-foreground">
                    <Link
                      href={`/product/${encodeURIComponent(prod.slug)}`}
                      className="hover:underline"
                    >
                      {prod.title}
                    </Link>
                  </h3>
                  {prod.editorNote ? (
                    <p className="rounded-lg bg-[#F7FAFD] p-2 text-muted-foreground">
                      Editor note: {prod.editorNote}
                    </p>
                  ) : null}
                  {prod.salePriceMinor !== null ? (
                    <p className="text-sm font-bold text-foreground">
                      {formatMinorUnits(prod.salePriceMinor, "INR")}
                      {prod.discountPercent && prod.discountPercent > 0 ? (
                        <span className="ml-2 rounded bg-[#FDEEEE] px-1.5 py-0.5 text-[10px] text-[#B92D2D]">
                          {formatDiscountLabel(prod.discountPercent)}
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/product/${encodeURIComponent(prod.slug)}`}>
                      Inspect Details
                    </Link>
                  </Button>
                  {prod.primaryOfferId ? (
                    <Button asChild size="sm">
                      <a
                        href={`/go/${encodeURIComponent(prod.primaryOfferId)}`}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                      >
                        {prod.marketplaceName
                          ? `Buy on ${prod.marketplaceName}`
                          : "View Offer"}
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Sibling Buying Guides */}
      {relatedGuides.length > 0 ? (
        <section aria-labelledby="more-guides-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="more-guides-heading" className="dd-text-section-heading">
              Related Editorial Guides
            </h2>
            <Link
              href="/guides"
              className="text-xs font-semibold text-[#172B40] underline underline-offset-4"
            >
              All Buying Guides
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {relatedGuides.map((sibling) => (
              <Link
                key={sibling.id}
                href={`/guides/${encodeURIComponent(sibling.slug)}`}
                className="rounded-2xl border border-border bg-white p-5 transition-colors hover:border-[#8FC9F4]"
              >
                <p className="text-[11px] font-semibold text-[#2C6B9E]">
                  {sibling.categoryName ?? "Guide"}
                </p>
                <h3 className="mt-1 text-sm font-bold text-foreground">
                  {sibling.title}
                </h3>
                <p className="mt-2 text-xs text-muted-foreground">
                  {sibling.readingTimeMinutes} min read • {sibling.authorName}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}

export default function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <ProductDetailSkeleton />
        </div>
      }
    >
      <GuideDetailLoader params={params} />
    </Suspense>
  );
}

async function GuideDetailLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <GuideDetailContent slug={slug} />;
}
