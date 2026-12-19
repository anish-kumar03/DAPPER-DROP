"use client";

import Link from "next/link";
import {
  BarChart3,
  BellRing,
  Bookmark,
  Eye,
  Megaphone,
  MousePointerClick,
  Percent,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import type {
  AdminDashboardMetrics,
  AdminPhase10AnalyticsReport,
} from "@/features/admin/schemas";
import { formatMinorUnits } from "@/utils/format";

interface AnalyticsDashboardProps {
  metrics: AdminDashboardMetrics;
  report: AdminPhase10AnalyticsReport;
}

export function AnalyticsDashboard({ metrics, report }: AnalyticsDashboardProps) {
  const maxCategoryEngagement = Math.max(
    1,
    ...metrics.topCategories.map((c) => Math.max(c.engagement_count, c.product_count)),
  );
  const maxDealActivity = Math.max(
    1,
    ...metrics.popularDeals.map((d) => d.view_count + d.save_count + d.click_count),
  );
  const maxDailyVisitors = Math.max(
    1,
    ...report.dailyVisitorSeries.map((d) => d.unique_visitors),
  );
  const maxMarketplaceClicks = Math.max(
    1,
    ...report.clicksByMarketplace.map((m) => m.click_count),
  );

  const inventoryBars = [
    { label: "Published", count: metrics.publishedProducts, color: "#16865B" },
    { label: "Draft", count: metrics.draftProducts, color: "#D97706" },
    { label: "Archived", count: metrics.archivedProducts, color: "#718096" },
    { label: "In Stock Offers", count: metrics.inStockProducts, color: "#2C6B9E" },
    { label: "Out of Stock", count: metrics.outOfStockProducts, color: "#E65C5C" },
    { label: "Unknown Stock", count: metrics.unknownStockProducts, color: "#9A6700" },
  ];
  const maxInventoryBar = Math.max(1, ...inventoryBars.map((b) => b.count));

  const windowOptions = [7, 30, 90] as const;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Analytics, Attribution &amp; Affiliate Reporting
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Computed strictly from consented visit telemetry, product views, saves,
              searches, outbound `/go/[offerId]` redirects, and reconciled partner
              reports. Zero simulated metrics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav
              aria-label="Analytics window selector"
              className="flex items-center gap-1 rounded-xl border border-border bg-[#F7FAFD] p-1"
            >
              {windowOptions.map((days) => (
                <Link
                  key={days}
                  href={`/admin/analytics?days=${days}`}
                  className={
                    report.windowDays === days
                      ? "rounded-lg bg-[#8FC9F4] px-2.5 py-1 text-xs font-semibold text-[#172B40]"
                      : "rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  }
                >
                  {days}d
                </Link>
              ))}
            </nav>
            <Link
              href="/admin/monetization"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40] hover:bg-[#8FC9F4]/35"
            >
              <Megaphone className="size-3.5" aria-hidden="true" />
              Monetization &amp; AdSense
            </Link>
          </div>
        </div>

        {/* Core Visitor & Engagement KPIs */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Daily / Window Visitors
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.dailyVisitors}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / {report.totalUniqueVisitors} ({report.windowDays}d)
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users className="size-4 text-[#16865B]" aria-hidden="true" />
              Returning Visitors
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.returningVisitors}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Eye className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Product Views ({report.windowDays}d)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.totalProductViews}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MousePointerClick className="size-4 text-[#16865B]" aria-hidden="true" />
              Outbound Clicks ({report.windowDays}d)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.totalOutboundClicks}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Percent className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Click-Through Rate (CTR)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.clickThroughRatePercent.toFixed(2)}%
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Bookmark className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Saved Deals ({report.windowDays}d)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.totalSavedDeals}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Search className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Search Activity ({report.windowDays}d)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {report.totalSearches}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BellRing className="size-4 text-[#16865B]" aria-hidden="true" />
              Alert Opt-Ins &amp; Engagement
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground">
              {report.notificationOptInUsers} opted in
            </p>
            <p className="text-[11px] text-muted-foreground">
              {report.notificationsSent} sent • {report.notificationsRead} read •{" "}
              {report.notificationsFailed} failed
            </p>
          </div>
        </div>
      </div>

      {/* Visitor Trend + Marketplace Click Reporting */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Daily visitor trend"
          className="rounded-2xl border border-border bg-white p-5"
        >
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-foreground">
            <BarChart3 className="size-4 text-[#2C6B9E]" aria-hidden="true" />
            Consented Daily &amp; Returning Visitors
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Recorded only when users opt in to analytics consent.
          </p>

          {report.dailyVisitorSeries.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No consented page-view sessions recorded in this period yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {report.dailyVisitorSeries.map((day) => {
                const widthPercent = Math.max(
                  4,
                  Math.round((day.unique_visitors / maxDailyVisitors) * 100),
                );
                return (
                  <div key={day.day} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium text-foreground">
                        {day.day}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {day.unique_visitors} unique ({day.returning_visitors}{" "}
                        returning) • {day.page_views} views
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF5FF]">
                      <div
                        className="h-full rounded-full bg-[#2C6B9E]"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-label="Affiliate clicks by marketplace and acquisition channel"
          className="space-y-5 rounded-2xl border border-border bg-white p-5"
        >
          <div>
            <h2 className="text-base font-bold text-foreground">
              Affiliate Clicks by Marketplace &amp; Channel
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Outbound clicks do not imply completed retailer purchases unless matched
              via reconciliation.
            </p>
          </div>

          <div className="space-y-2.5">
            {report.clicksByMarketplace.map((mkt) => {
              const widthPercent =
                mkt.click_count === 0
                  ? 0
                  : Math.max(
                      4,
                      Math.round((mkt.click_count / maxMarketplaceClicks) * 100),
                    );
              return (
                <div key={mkt.marketplace_id} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {mkt.marketplace_name}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {mkt.click_count} clicks
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF5FF]">
                    <div
                      className="h-full rounded-full bg-[#16865B]"
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Acquisition Channels
            </h3>
            {report.clicksByChannel.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                No attributed outbound clicks yet.
              </p>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {report.clicksByChannel.map((row) => (
                  <div
                    key={row.channel}
                    className="flex items-center justify-between rounded-lg border border-border bg-[#F7FAFD] px-3 py-2"
                  >
                    <span className="font-medium capitalize">
                      {row.channel.replaceAll("_", " ")}
                    </span>
                    <span className="font-mono font-bold">{row.click_count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Top Brands, Top Searches & Category Clicks */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">Top Brands</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ranked by outbound clicks and saves ({report.windowDays}d).
          </p>
          {report.topBrands.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No active brand activity yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-xs">
              {report.topBrands.map((brand) => (
                <li
                  key={brand.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-semibold text-foreground">{brand.name}</span>
                  <span className="font-mono text-muted-foreground">
                    {brand.click_count} clicks • {brand.save_count} saves
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">Top Search Queries</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Aggregated strictly from recorded user searches.
          </p>
          {report.topSearches.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No recorded searches yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-xs">
              {report.topSearches.map((term) => (
                <li
                  key={term.query_text}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="truncate font-semibold text-foreground">
                    {term.query_text}
                  </span>
                  <span className="shrink-0 font-mono text-muted-foreground">
                    {term.search_count}x ({term.avg_results ?? 0} avg)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">
            Category Outbound Clicks
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Direct `/go/[offerId]` traffic by product category.
          </p>
          {report.clicksByCategory.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No category clicks recorded yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-xs">
              {report.clicksByCategory.map((cat) => (
                <li
                  key={cat.category_id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-semibold text-foreground">
                    {cat.category_name}{" "}
                    <span className="font-normal text-muted-foreground">
                      ({cat.department})
                    </span>
                  </span>
                  <span className="font-mono font-bold text-[#16865B]">
                    {cat.click_count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Campaign Performance & Reconciled Conversions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">
            Campaign &amp; UTM Attribution Performance
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Breakdown across UTM campaigns and reconciled partner reports.
          </p>
          {report.campaignPerformance.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No campaign-attributed outbound clicks recorded yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Campaign</th>
                    <th className="py-2 pr-3 font-semibold">Channel</th>
                    <th className="py-2 pr-3 font-semibold">Clicks</th>
                    <th className="py-2 font-semibold">Conversions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.campaignPerformance.map((row) => (
                    <tr key={`${row.campaign}-${row.utm_source}-${row.channel}`}>
                      <td className="py-2 pr-3 font-semibold text-foreground">
                        {row.campaign}
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">{row.channel}</td>
                      <td className="py-2 pr-3 font-mono">{row.click_count}</td>
                      <td className="py-2 font-mono">{row.conversion_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Affiliate Order Reconciliation Ledger
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Populated strictly from verified partner order reports — never
                estimated.
              </p>
            </div>
            <Link
              href="/admin/monetization"
              className="text-xs font-semibold text-[#2C6B9E] underline"
            >
              Reconcile Report
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border bg-[#F7FAFD] p-3">
              <p className="text-muted-foreground">Reported Orders</p>
              <p className="mt-1 font-mono text-lg font-bold text-foreground">
                {report.conversionSummary.totalReported}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-[#F7FAFD] p-3">
              <p className="text-muted-foreground">Approved Orders</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#16865B]">
                {report.conversionSummary.approvedCount}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-[#F7FAFD] p-3">
              <p className="text-muted-foreground">Tentative / Disapproved</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {report.conversionSummary.tentativeCount} tentative •{" "}
                {report.conversionSummary.disapprovedCount} declined
              </p>
            </div>
            <div className="rounded-xl border border-border bg-[#F7FAFD] p-3">
              <p className="text-muted-foreground">Approved Commission</p>
              <p className="mt-1 font-mono text-lg font-bold text-foreground">
                {formatMinorUnits(
                  report.conversionSummary.approvedCommissionMinor,
                  "INR",
                )}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Inventory & Category Health */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Catalogue and stock status chart"
          className="rounded-2xl border border-border bg-white p-5"
        >
          <h2 className="text-base font-bold text-foreground">
            Publishing &amp; Stock Health Distribution
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Snapshot across all {metrics.totalProducts} catalogue entries.
          </p>

          <div className="mt-4 space-y-3" role="img" aria-label="Inventory bar chart">
            {inventoryBars.map((bar) => {
              const widthPercent =
                bar.count === 0
                  ? 0
                  : Math.max(4, Math.round((bar.count / maxInventoryBar) * 100));
              return (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{bar.label}</span>
                    <span className="font-mono font-semibold text-foreground">
                      {bar.count}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAF5FF]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${widthPercent}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Top categories engagement"
          className="rounded-2xl border border-border bg-white p-5"
        >
          <h2 className="text-base font-bold text-foreground">Popular Categories</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ranked by recorded engagement and active catalogue coverage.
          </p>

          {metrics.topCategories.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No active category engagement recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {metrics.topCategories.map((category) => {
                const metricValue =
                  category.engagement_count > 0
                    ? category.engagement_count
                    : category.product_count;
                const widthPercent =
                  metricValue === 0
                    ? 0
                    : Math.max(
                        4,
                        Math.round((metricValue / maxCategoryEngagement) * 100),
                      );
                return (
                  <div key={category.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        {category.name}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({category.department})
                        </span>
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {category.product_count} SKUs • {category.engagement_count}{" "}
                        events
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAF5FF]">
                      <div
                        className="h-full rounded-full bg-[#66B3ED]"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section
        aria-label="Most popular deals table"
        className="rounded-2xl border border-border bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-foreground">
              <TrendingUp className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Top Products &amp; Most Clicked Deals
            </h2>
            <p className="text-xs text-muted-foreground">
              Ranked by combined recorded views, saves, and outbound partner clicks.
            </p>
          </div>
        </div>

        {metrics.popularDeals.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No product interaction events recorded yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Deal Title</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Views</th>
                  <th className="py-2 pr-3 font-semibold">Saves</th>
                  <th className="py-2 pr-3 font-semibold">Clicks</th>
                  <th className="py-2 font-semibold">Relative Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {metrics.popularDeals.map((deal) => {
                  const totalScore =
                    deal.view_count + deal.save_count + deal.click_count;
                  const share =
                    totalScore === 0
                      ? 0
                      : Math.max(4, Math.round((totalScore / maxDealActivity) * 100));
                  return (
                    <tr key={deal.id}>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/admin/products/${deal.id}`}
                          className="font-semibold text-foreground hover:text-[#2C6B9E] hover:underline"
                        >
                          {deal.title}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{deal.product_type}</td>
                      <td className="py-2.5 pr-3">{deal.publishing_status}</td>
                      <td className="py-2.5 pr-3 font-mono">{deal.view_count}</td>
                      <td className="py-2.5 pr-3 font-mono">{deal.save_count}</td>
                      <td className="py-2.5 pr-3 font-mono">{deal.click_count}</td>
                      <td className="w-36 py-2.5">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF5FF]">
                          <div
                            className="h-full rounded-full bg-[#172B40]"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
