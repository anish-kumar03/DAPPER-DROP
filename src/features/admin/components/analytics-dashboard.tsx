"use client";

import Link from "next/link";
import { BarChart3, Bookmark, Eye, MousePointerClick, TrendingUp } from "lucide-react";
import type { AdminDashboardMetrics } from "@/features/admin/schemas";

interface AnalyticsDashboardProps {
  metrics: AdminDashboardMetrics;
}

export function AnalyticsDashboard({ metrics }: AnalyticsDashboardProps) {
  const maxCategoryEngagement = Math.max(
    1,
    ...metrics.topCategories.map((c) => Math.max(c.engagement_count, c.product_count)),
  );
  const maxDealActivity = Math.max(
    1,
    ...metrics.popularDeals.map((d) => d.view_count + d.save_count + d.click_count),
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

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Catalogue &amp; Deal Analytics
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Aggregated strictly from recorded PostgreSQL views, saves, outbound
              clicks, and verified inventory states. Zero simulated or placeholder
              numbers.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <BarChart3 className="size-3.5" aria-hidden="true" />
            Live Database Telemetry
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Eye className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Recorded Product Views
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {metrics.productViews}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Bookmark className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Saved Products
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {metrics.savedProducts}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MousePointerClick className="size-4 text-[#16865B]" aria-hidden="true" />
              Outbound Retailer Clicks
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-foreground">
              {metrics.outboundClicks}
            </p>
          </div>
        </div>
      </div>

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
          <h2 className="text-base font-bold text-foreground">Top Categories</h2>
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
              Most Popular Deals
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
