import { Suspense } from "react";
import Link from "next/link";
import {
  Activity,
  Archive,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Eye,
  FileEdit,
  HelpCircle,
  LayoutTemplate,
  MousePointerClick,
  Package,
  PlusSquare,
  ShieldCheck,
  Sparkles,
  TimerOff,
  XCircle,
} from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatAdminTimestamp,
  formatInrAmount,
} from "@/features/admin/utils/formatters";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository, productRepository } from "@/repositories";

async function AdminOverviewContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const [metrics, recentProducts, syncLogs] = await Promise.all([
    adminRepository.getAdminDashboardMetrics(supabase),
    productRepository.listAdminProducts(supabase, { page: 1, limit: 8 }),
    adminRepository.listRecentSyncLogs(supabase, 8),
  ]);

  const statCards = [
    {
      label: "Total Products",
      value: metrics.totalProducts,
      icon: Package,
      tone: "text-[#172B40] bg-[#EAF5FF]",
    },
    {
      label: "Published",
      value: metrics.publishedProducts,
      icon: CheckCircle2,
      tone: "text-[#16865B] bg-[#E8F6EF]",
    },
    {
      label: "Drafts",
      value: metrics.draftProducts,
      icon: FileEdit,
      tone: "text-[#9A6700] bg-[#FFF8DB]",
    },
    {
      label: "Archived",
      value: metrics.archivedProducts,
      icon: Archive,
      tone: "text-[#718096] bg-[#F7FAFD]",
    },
    {
      label: "Featured / Hero",
      value: metrics.featuredProducts,
      icon: Sparkles,
      tone: "text-[#2C6B9E] bg-[#EAF5FF]",
    },
    {
      label: "In-Stock Products",
      value: metrics.inStockProducts,
      icon: CheckCircle2,
      tone: "text-[#16865B] bg-[#E8F6EF]",
    },
    {
      label: "Out of Stock",
      value: metrics.outOfStockProducts,
      icon: XCircle,
      tone: "text-[#B92D2D] bg-[#FDEEEE]",
    },
    {
      label: "Unknown Stock",
      value: metrics.unknownStockProducts,
      icon: HelpCircle,
      tone: "text-[#9A6700] bg-[#FFF8DB]",
    },
    {
      label: "Expired Offers",
      value: metrics.expiredOffers,
      icon: TimerOff,
      tone: "text-[#B92D2D] bg-[#FDEEEE]",
    },
    {
      label: "Product Views",
      value: metrics.productViews,
      icon: Eye,
      tone: "text-[#172B40] bg-[#EAF5FF]",
    },
    {
      label: "Saved Deals",
      value: metrics.savedProducts,
      icon: Bookmark,
      tone: "text-[#2C6B9E] bg-[#EAF5FF]",
    },
    {
      label: "Outbound Clicks",
      value: metrics.outboundClicks,
      icon: MousePointerClick,
      tone: "text-[#16865B] bg-[#E8F6EF]",
    },
  ] as const;

  const latestSync = syncLogs[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Admin CMS • {guard.session.highestRole}
            </span>
            <h1 className="dd-text-page-heading text-foreground">
              Merchandising &amp; Catalogue Overview
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Live database telemetry across products, retailer offer availability, user
              engagement, homepage merchandising, and partner feed sync logs.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]">
              <Link href="/admin/products/new">
                <PlusSquare className="size-4" aria-hidden="true" />
                Add Product
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/editorial">
                <LayoutTemplate className="size-4" aria-hidden="true" />
                Editorial CMS
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/automation">
                <Activity className="size-4" aria-hidden="true" />
                Automation Panel
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/homepage">
                <LayoutTemplate className="size-4" aria-hidden="true" />
                Homepage CMS
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/monetization">
                <Sparkles className="size-4" aria-hidden="true" />
                Monetization
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <section aria-label="Catalogue and engagement metrics">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center justify-between rounded-2xl border border-border bg-white p-4"
              >
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {card.label}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-foreground">
                    {card.value}
                  </p>
                </div>
                <span
                  className={`inline-flex size-10 items-center justify-center rounded-xl ${card.tone}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <section
          aria-label="Recent product activity"
          className="rounded-2xl border border-border bg-white p-5 xl:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Recent Product Activity
              </h2>
              <p className="text-xs text-muted-foreground">
                Latest created and updated entries across affiliate, manual, and owned
                SKUs.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/products">
                Manage Catalogue
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {recentProducts.items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No products recorded yet. Create your first product to populate the CMS.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Product</th>
                    <th className="py-2 pr-3 font-semibold">Type</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 pr-3 font-semibold">Primary Price</th>
                    <th className="py-2 font-semibold">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentProducts.items.map((item) => {
                    const firstOffer = item.offers[0] ?? null;
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-3">
                          <Link
                            href={`/admin/products/${item.id}`}
                            className="font-semibold text-foreground hover:text-[#2C6B9E] hover:underline"
                          >
                            {item.title}
                          </Link>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            /{item.slug}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge variant="outline">{item.product_type}</Badge>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={
                              item.publishing_status === "PUBLISHED"
                                ? "font-semibold text-[#16865B]"
                                : item.publishing_status === "ARCHIVED"
                                  ? "font-medium text-muted-foreground"
                                  : "font-semibold text-[#9A6700]"
                            }
                          >
                            {item.publishing_status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {firstOffer ? formatInrAmount(firstOffer.selling_price) : "—"}
                        </td>
                        <td className="py-2.5 text-muted-foreground">
                          {formatAdminTimestamp(item.updated_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-label="Feed synchronization status"
          className="rounded-2xl border border-border bg-white p-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Sync Status</h2>
              <p className="text-xs text-muted-foreground">
                Latest partner feed jobs in <code>sync_logs</code>.
              </p>
            </div>
            <Activity className="size-4 text-[#2C6B9E]" aria-hidden="true" />
          </div>

          <div className="mt-3 rounded-xl border border-border bg-[#F7FAFD] p-3">
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Latest Job
            </p>
            {latestSync ? (
              <div className="mt-1 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {latestSync.job_name}
                  </span>
                  <Badge variant="outline">{latestSync.status}</Badge>
                </div>
                <p className="text-muted-foreground">
                  Processed {latestSync.records_processed} • Updated{" "}
                  {latestSync.records_updated}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatAdminTimestamp(latestSync.started_at)}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                No affiliate feed sync runs executed yet. Configure credentials or run a
                sync from Affiliate Integration Settings.
              </p>
            )}
          </div>

          {syncLogs.length > 0 ? (
            <ul className="mt-3 space-y-2 text-xs">
              {syncLogs.slice(0, 5).map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {log.job_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatAdminTimestamp(log.started_at)}
                    </p>
                  </div>
                  <Badge variant="outline">{log.status}</Badge>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-4 flex flex-col gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full justify-between"
            >
              <Link href="/admin/automation">
                <span>Deal &amp; Stock Automation Panel</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full justify-between"
            >
              <Link href="/admin/integrations">
                <span>Affiliate Integration Settings</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full justify-between"
            >
              <Link href="/admin/analytics">
                <span>View Platform Analytics</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full justify-between"
            >
              <Link href="/admin/audit-logs">
                <span>Inspect Audit Trail</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
