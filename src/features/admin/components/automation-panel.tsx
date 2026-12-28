"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  TimerOff,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  extractErrorMessage,
  formatAdminTimestamp,
} from "@/features/admin/utils/formatters";
import type { AdminAutomationPanelData } from "@/repositories/automation.repository";

interface AutomationPanelProps {
  data: AdminAutomationPanelData;
}

export function AutomationPanel({ data }: AutomationPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  async function runAutomationAction(
    actionKey: string,
    payload: Record<string, unknown>,
    successTitle: string,
  ) {
    setBusyAction(actionKey);
    setErrorBanner(null);

    try {
      const response = await fetch("/api/admin/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json: unknown = await response.json();
      if (!response.ok) {
        const message = extractErrorMessage(json, "Automation command failed.");
        setErrorBanner(message);
        showToast({ title: "Automation error", description: message });
        return;
      }

      showToast({
        tone: "success",
        title: successTitle,
        description: "Automation telemetry and database ledgers updated.",
      });
      router.refresh();
    } catch {
      setErrorBanner("Network error while calling Admin Automation endpoint.");
    } finally {
      setBusyAction(null);
    }
  }

  const {
    summary,
    nextScheduledRuns,
    failedJobs,
    alerts,
    recentRuns,
    recentNotifications,
  } = data;

  const statCards = [
    {
      label: "Last Successful Sync",
      value: summary.lastSuccessfulSyncAt
        ? formatAdminTimestamp(summary.lastSuccessfulSyncAt)
        : "None recorded",
      icon: Clock,
      tone: "text-[#172B40] bg-[#EAF5FF]",
    },
    {
      label: "Next Scheduled Sync",
      value: nextScheduledRuns[0]?.cronSchedule ?? "Every 30 minutes",
      icon: RefreshCw,
      tone: "text-[#2C6B9E] bg-[#EAF5FF]",
    },
    {
      label: "Processed Products",
      value: summary.totalProcessedProducts,
      icon: CheckCircle2,
      tone: "text-[#16865B] bg-[#E8F6EF]",
    },
    {
      label: "Changed Offers (Price)",
      value: summary.totalChangedOffers,
      icon: TrendingUp,
      tone: "text-[#172B40] bg-[#EAF5FF]",
    },
    {
      label: "Stock Changes",
      value: summary.stockChanges,
      icon: RotateCcw,
      tone: "text-[#2C6B9E] bg-[#EAF5FF]",
    },
    {
      label: "Failed Sync Jobs",
      value: summary.failedSyncJobs,
      icon: XCircle,
      tone: "text-[#B92D2D] bg-[#FDEEEE]",
    },
    {
      label: "Stale Offers",
      value: summary.staleOffers,
      icon: AlertTriangle,
      tone: "text-[#9A6700] bg-[#FFF8DB]",
    },
    {
      label: "Expired Deals",
      value: summary.expiredDeals,
      icon: TimerOff,
      tone: "text-[#B92D2D] bg-[#FDEEEE]",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-white p-6">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Automated Monitoring & Dispatch
          </span>
          <h1 className="dd-text-page-heading text-foreground">
            Deal Automation & Job Reliability
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Monitor scheduled delta syncs, offer freshness/expiry transitions,
            dead-letter queues, operational failure alerts, and email alert delivery
            without keeping a permanent Node daemon alive.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction !== null}
            onClick={() =>
              void runAutomationAction(
                "LIFECYCLE_SWEEP",
                { action: "LIFECYCLE_SWEEP" },
                "Lifecycle & Freshness Sweep Complete",
              )
            }
          >
            <TimerOff className="size-3.5" aria-hidden="true" />
            <span>
              {busyAction === "LIFECYCLE_SWEEP"
                ? "Running Sweep..."
                : "Run Lifecycle Sweep"}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction !== null}
            onClick={() =>
              void runAutomationAction(
                "DISPATCH_NOTIFICATIONS",
                { action: "DISPATCH_NOTIFICATIONS" },
                "Notification Dispatch Completed",
              )
            }
          >
            <BellRing className="size-3.5" aria-hidden="true" />
            <span>
              {busyAction === "DISPATCH_NOTIFICATIONS"
                ? "Dispatching..."
                : "Dispatch Pending Emails"}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busyAction !== null}
            className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
            onClick={() =>
              void runAutomationAction(
                "SCHEDULED_SYNC",
                { action: "SCHEDULED_SYNC", syncType: "ADMIN_MANUAL" },
                "Delta Sync Completed",
              )
            }
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>
              {busyAction === "SCHEDULED_SYNC" ? "Syncing..." : "Run Reliable Sync"}
            </span>
          </Button>
        </div>
      </div>

      {errorBanner ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] px-4 py-3 text-xs text-[#7D1D1D]"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>{errorBanner}</span>
        </p>
      ) : null}

      <section
        aria-label="Automation KPI Summary"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-border bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </p>
                <span
                  className={`inline-flex size-8 items-center justify-center rounded-lg ${card.tone}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-lg font-bold text-foreground">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Operational Failure Alerts */}
      <section className="space-y-3 rounded-2xl border border-border bg-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-[#B92D2D]" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">
              Operational Failure Alerts ({summary.openAlerts} open)
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">
            Sent: {summary.sentNotifications} • Failed emails:{" "}
            {summary.failedNotifications}
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-4 text-xs text-muted-foreground">
            No repeated synchronization failures or operational alerts recorded.
          </p>
        ) : (
          <div className="space-y-2.5">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        alert.severity === "CRITICAL" ? "destructive" : "outline"
                      }
                    >
                      {alert.severity}
                    </Badge>
                    <span className="font-bold text-foreground">{alert.title}</span>
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {alert.status}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{alert.message}</p>
                </div>

                {alert.status === "OPEN" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAutomationAction(
                        `RESOLVE_ALERT:${alert.id}`,
                        {
                          action: "RESOLVE_ALERT",
                          alertId: alert.id,
                          status: "RESOLVED",
                        },
                        "Operational Alert Resolved",
                      )
                    }
                  >
                    Resolve
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dead-Letter / Failed Sync Jobs Queue */}
      <section className="space-y-3 rounded-2xl border border-border bg-white p-6">
        <h2 className="text-base font-bold text-foreground">
          Failed Sync Jobs & Dead-Letter Review
        </h2>
        {failedJobs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-4 text-xs text-muted-foreground">
            Failed sync job queue is empty. Exhausted sync retries automatically land
            here for administrator review and manual replay.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#F7FAFD] text-[11px] font-semibold text-muted-foreground uppercase">
                <tr>
                  <th className="px-3 py-2.5">Job Type</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Attempts</th>
                  <th className="px-3 py-2.5">Last Error</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {failedJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-3 py-3 font-mono font-semibold text-foreground">
                      {job.job_type}
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        variant={
                          job.status === "DEAD_LETTERED" ? "destructive" : "outline"
                        }
                      >
                        {job.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {job.attempt_count} / {job.max_attempts}
                    </td>
                    <td className="max-w-sm truncate px-3 py-3 text-muted-foreground">
                      {job.last_error}
                    </td>
                    <td className="space-x-2 px-3 py-3 text-right whitespace-nowrap">
                      {(job.status === "PENDING_RETRY" ||
                        job.status === "DEAD_LETTERED") && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void runAutomationAction(
                                `RETRY:${job.id}`,
                                { action: "RETRY_FAILED_JOB", jobId: job.id },
                                "Dead-Letter Job Retried",
                              )
                            }
                          >
                            Retry
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void runAutomationAction(
                                `DISMISS:${job.id}`,
                                { action: "DISMISS_FAILED_JOB", jobId: job.id },
                                "Failed Job Dismissed",
                              )
                            }
                          >
                            Dismiss
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Scheduled Invocation Windows & Recent Runs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border bg-white p-6">
          <h2 className="text-base font-bold text-foreground">
            Configured Serverless Schedules
          </h2>
          <ul className="space-y-2.5 text-xs">
            {nextScheduledRuns.map((schedule) => (
              <li
                key={schedule.jobName}
                className="rounded-xl border border-border bg-[#F7FAFD] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-foreground">
                    {schedule.jobName}
                  </span>
                  <span className="rounded-full bg-[#EAF5FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#172B40]">
                    {schedule.cronSchedule}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{schedule.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-white p-6">
          <h2 className="text-base font-bold text-foreground">
            Recent Job Executions & Email Telemetry
          </h2>
          {recentRuns.length === 0 && recentNotifications.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-4 text-xs text-muted-foreground">
              No automated cron executions or outbound alert records logged yet.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {recentRuns.slice(0, 8).map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-[#F7FAFD] px-3 py-2"
                >
                  <div>
                    <p className="font-mono font-semibold text-foreground">
                      {run.job_name} ({run.trigger_source})
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatAdminTimestamp(run.started_at)} • Attempt{" "}
                      {run.attempt_count}
                    </p>
                  </div>
                  <Badge variant={run.status === "SUCCEEDED" ? "default" : "outline"}>
                    {run.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
