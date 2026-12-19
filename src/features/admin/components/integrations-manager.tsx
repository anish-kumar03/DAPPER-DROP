"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Plug,
  PlusSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  extractErrorMessage,
  formatAdminTimestamp,
} from "@/features/admin/utils/formatters";
import type { AffiliateIntegrationStatus } from "@/services/marketplace-sync.service";

interface IntegrationsManagerProps {
  status: AffiliateIntegrationStatus;
}

type SyncModeOption =
  | "CATEGORY_FEED"
  | "DELTA_FEED"
  | "OFFERS_FEED"
  | "DOTD_FEED"
  | "KEYWORD_SEARCH"
  | "PRODUCT_LOOKUP";

export function IntegrationsManager({ status }: IntegrationsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [mode, setMode] = useState<SyncModeOption>("CATEGORY_FEED");
  const [externalCategoryId, setExternalCategoryId] = useState(
    status.mappedCategories[0]?.external_category_id ?? "",
  );
  const [query, setQuery] = useState("");
  const [externalProductId, setExternalProductId] = useState("");
  const [maxPages, setMaxPages] = useState("2");
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function executeSync(payload: Record<string, unknown>) {
    setIsSyncing(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message = extractErrorMessage(
          data,
          "Marketplace synchronization failed.",
        );
        setErrorMessage(message);
        showToast({
          title: "Sync failed",
          description: message,
        });
        router.refresh();
        return;
      }

      showToast({
        tone: "success",
        title: "Synchronization completed",
        description: "Latest feed metrics and sync logs have been updated.",
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while triggering marketplace synchronization.");
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await executeSync({
      mode,
      externalCategoryId: externalCategoryId.trim() || undefined,
      query: mode === "KEYWORD_SEARCH" ? query.trim() : undefined,
      externalProductId:
        mode === "PRODUCT_LOOKUP" ? externalProductId.trim() : undefined,
      maxPages: Number(maxPages) || 2,
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
                <Plug className="size-3.5" aria-hidden="true" />
                Affiliate Provider Settings
              </span>
              {status.connected ? (
                <Badge variant="default" className="bg-[#16865B] text-white">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Connected (Server Credentials Present)
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <XCircle className="size-3" aria-hidden="true" />
                  Disconnected
                </Badge>
              )}
            </div>
            <h1 className="dd-text-page-heading text-foreground">
              {status.displayName} Integration
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Synchronize official Flipkart Affiliate v1.1.0 product/delta feeds,
              keyword search, product lookups, and active v1 offers. API tokens stay
              strictly on the server and are never exposed in client code.
            </p>
          </div>

          <Button asChild variant="outline" size="sm">
            <Link href="/admin/products/new">
              <PlusSquare className="size-4" aria-hidden="true" />
              Add Product Manually (Fallback)
            </Link>
          </Button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#16865B]/25 bg-[#E8F6EF] px-3.5 py-2.5 text-xs text-[#16865B]">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Credentials (`FLIPKART_AFFILIATE_ID`, `FLIPKART_AFFILIATE_TOKEN`) are
            isolated in server-only environment configuration
            (`src/config/env.server.ts`).
          </span>
        </div>
      </div>

      {/* Sync Metrics Grid */}
      <section
        aria-label="Affiliate sync telemetry"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Last Successful Sync
          </p>
          <p className="mt-1 text-sm font-bold text-foreground">
            {status.lastSuccessfulSync
              ? formatAdminTimestamp(
                  status.lastSuccessfulSync.finished_at ??
                    status.lastSuccessfulSync.started_at,
                )
              : "None recorded"}
          </p>
          {status.lastSuccessfulSync ? (
            <p className="mt-0.5 font-mono text-[11px] text-[#16865B]">
              {status.lastSuccessfulSync.job_name}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-medium text-muted-foreground">Last Failed Sync</p>
          <p className="mt-1 text-sm font-bold text-foreground">
            {status.lastFailedSync
              ? formatAdminTimestamp(
                  status.lastFailedSync.finished_at ?? status.lastFailedSync.started_at,
                )
              : "None"}
          </p>
          {status.lastFailedSync?.error_summary ? (
            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#B92D2D]">
              {status.lastFailedSync.error_summary}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-medium text-muted-foreground">Products Imported</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#16865B]">
            {status.totals.imported}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-medium text-muted-foreground">Products Updated</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#2C6B9E]">
            {status.totals.updated}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-medium text-muted-foreground">Products Rejected</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#B92D2D]">
            {status.totals.rejected}
          </p>
        </div>
      </section>

      {/* Admin Triggered Sync Form */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Trigger Marketplace Synchronization
            </h2>
            <p className="text-xs text-muted-foreground">
              Run an on-demand Flipkart Affiliate feed, delta, search, or offer sync.
              Respects documented 20 req/sec limits and handles 10-hour URL expiration.
            </p>
          </div>
          {status.isMockAllowed ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSyncing}
              onClick={() => executeSync({ mode: "MOCK_DEMO" })}
            >
              <FlaskConical className="size-4 text-[#9A6700]" aria-hidden="true" />
              Run Development Mock Sync (DEMO Only)
            </Button>
          ) : null}
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] px-3 py-2 text-xs text-[#7D1D1D]"
          >
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        ) : null}

        <form
          onSubmit={handleFormSubmit}
          className="grid gap-3 sm:grid-cols-4 sm:items-end"
        >
          <div className="space-y-1">
            <label htmlFor="sync-mode" className="text-xs font-semibold">
              Sync Operation
            </label>
            <select
              id="sync-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as SyncModeOption)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="CATEGORY_FEED">Category Feed (v1.1.0)</option>
              <option value="DELTA_FEED">Delta Feed (v1.1.0)</option>
              <option value="OFFERS_FEED">Active Offers (v1)</option>
              <option value="DOTD_FEED">Deals of the Day (v1)</option>
              <option value="KEYWORD_SEARCH">Keyword Search (v1.0)</option>
              <option value="PRODUCT_LOOKUP">Product ID Lookup (v1.0)</option>
            </select>
          </div>

          {mode === "CATEGORY_FEED" || mode === "DELTA_FEED" ? (
            <>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="sync-category" className="text-xs font-semibold">
                  Flipkart Category Key (optional)
                </label>
                <Input
                  id="sync-category"
                  value={externalCategoryId}
                  onChange={(e) => setExternalCategoryId(e.target.value)}
                  placeholder="e.g. mens_clothing"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sync-pages" className="text-xs font-semibold">
                  Max Pages
                </label>
                <Input
                  id="sync-pages"
                  type="number"
                  min={1}
                  max={10}
                  value={maxPages}
                  onChange={(e) => setMaxPages(e.target.value)}
                />
              </div>
            </>
          ) : null}

          {mode === "KEYWORD_SEARCH" ? (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sync-query" className="text-xs font-semibold">
                Search Keyword *
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="sync-query"
                  required
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. linen shirt"
                  className="pl-8"
                />
              </div>
            </div>
          ) : null}

          {mode === "PRODUCT_LOOKUP" ? (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sync-ext-id" className="text-xs font-semibold">
                Flipkart Product ID *
              </label>
              <Input
                id="sync-ext-id"
                required
                value={externalProductId}
                onChange={(e) => setExternalProductId(e.target.value)}
                placeholder="e.g. SHTF123456"
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-4">
            <p className="text-xs text-muted-foreground">
              {status.connected
                ? "Ready to query official Flipkart Affiliate endpoints."
                : "API credentials are disconnected. Configure server environment secrets or use Manual Fallback."}
            </p>
            <Button
              type="submit"
              disabled={isSyncing || !status.connected}
              className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
            >
              {isSyncing ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Running Sync…
                </>
              ) : (
                <>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Run Flipkart Sync
                </>
              )}
            </Button>
          </div>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[#F7FAFD] px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Monitor scheduled cron runs, stale offer windows, failed-job dead-letter
            retries, and alert delivery logs in Automation.
          </span>
          <Link
            href="/admin/automation"
            className="font-semibold text-[#172B40] underline underline-offset-4 hover:text-[#2C6B9E]"
          >
            Open Automation Panel
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Latest Sync Errors */}
        <section className="space-y-3 rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">Latest Sync Errors</h2>
          {status.latestSyncErrors.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No synchronization errors logged.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {status.latestSyncErrors.map((errItem) => (
                <li
                  key={errItem.id}
                  className="rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE] p-3"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-[#7D1D1D]">
                    <span className="font-mono">{errItem.jobName}</span>
                    <span className="text-[11px]">
                      {formatAdminTimestamp(errItem.startedAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[#7D1D1D]">{errItem.errorSummary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Sync History Table */}
        <section className="space-y-3 rounded-2xl border border-border bg-white p-5">
          <h2 className="text-base font-bold text-foreground">Recent Sync Jobs</h2>
          {status.recentLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No marketplace sync runs executed yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Job</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 pr-3 font-semibold">New / Upd / Rej</th>
                    <th className="py-2 font-semibold">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {status.recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3 font-mono font-medium">
                        {log.job_name}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={
                            log.status === "FAILED"
                              ? "destructive"
                              : log.status === "PARTIAL"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {log.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {log.records_created} / {log.records_updated} /{" "}
                        {log.records_rejected}
                      </td>
                      <td className="py-2.5 text-muted-foreground">
                        {formatAdminTimestamp(log.started_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
