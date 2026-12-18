import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { ProductGridSkeleton } from "@/components/common/skeletons";
import { JsonLd } from "@/components/seo/json-ld";
import { formatAdminTimestamp } from "@/features/admin/utils/formatters";
import { RecentlyViewedStrip } from "@/features/catalog/components/recently-viewed-strip";
import { summarizePriceHistory } from "@/features/deals/utils/price-history-analysis";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbListJsonLd } from "@/lib/seo/structured-data";
import { getPriceHistoryFeed } from "@/services/discovery.service";
import { formatMinorUnits } from "@/utils/format";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Price History & Deal Ledger",
  description:
    "Verified price observations, discount shifts, and tracked observation windows across Dapper Drop.",
  canonicalPath: "/history",
});

async function PriceHistoryContent() {
  const { dataMode, entries } = await getPriceHistoryFeed(25);
  const feedSummary = summarizePriceHistory(
    entries.map((entry) => ({
      previousPriceMinor: entry.previousPriceMinor,
      newPriceMinor: entry.newPriceMinor,
      observedAt: entry.observedAt,
    })),
    null,
  );

  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "Price History" }];

  return (
    <div className="dd-container space-y-8 py-8">
      <JsonLd data={buildBreadcrumbListJsonLd(breadcrumbs, "/history")} />
      <Breadcrumb items={breadcrumbs} />

      <header className="space-y-3 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <span className="inline-flex rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-3 py-1 text-[11px] font-semibold text-[#172B40] uppercase">
          {dataMode === "database"
            ? "Append-Only Verified Price Ledger"
            : "History Preview Architecture"}
        </span>
        <h1 className="dd-text-page-heading text-foreground">
          Price History & Drop Tracker
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Inspect timestamped marketplace price transitions and revisit recently viewed
          items. Purchases occur directly on partner storefronts via{" "}
          <code className="rounded bg-[#EAF5FF] px-1 py-0.5 text-xs">
            /go/[offerId]
          </code>
          —Dapper Drop never records internal checkout orders.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/account/activity"
            className="inline-flex items-center rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            Open Account Deal Activity
          </Link>
          <Link
            href="/account/recent"
            className="inline-flex items-center rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            Open Synced Recently Viewed
          </Link>
        </div>
      </header>

      <section aria-labelledby="ledger-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ledger-heading" className="dd-text-section-heading text-foreground">
            Recent Marketplace Price Changes
          </h2>
          <p className="text-xs text-muted-foreground">{feedSummary.coverageSummary}</p>
        </div>

        <p className="rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 px-4 py-2.5 text-xs text-[#172B40]">
          Historical figures reflect append-only verified price transitions within the
          tracked observation period. Dapper Drop never fabricates missing points or
          unverified &ldquo;all-time lowest price&rdquo; claims.
        </p>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-sm text-muted-foreground">
            {dataMode === "database"
              ? "No verified price transitions have been logged yet. Sync cycles and offer price updates append immutable observations here automatically."
              : "Connect Supabase PostgreSQL to track live append-only marketplace price history across synced product offers."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#F7FAFD] text-[11px] font-semibold text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Marketplace</th>
                  <th className="px-4 py-3">Previous Price</th>
                  <th className="px-4 py-3">New Price</th>
                  <th className="px-4 py-3">Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 font-medium text-foreground">
                      <Link
                        href={`/product/${encodeURIComponent(entry.productSlug)}`}
                        className="hover:underline"
                      >
                        {entry.productTitle}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {entry.marketplaceName}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {entry.previousPriceMinor !== null
                        ? formatMinorUnits(entry.previousPriceMinor, entry.currency)
                        : "Initial listing"}
                    </td>
                    <td className="px-4 py-3 font-bold text-foreground">
                      {formatMinorUnits(entry.newPriceMinor, entry.currency)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatAdminTimestamp(entry.observedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <RecentlyViewedStrip title="Your Recently Viewed Drops" limit={8} />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <ProductGridSkeleton count={4} />
        </div>
      }
    >
      <PriceHistoryContent />
    </Suspense>
  );
}
