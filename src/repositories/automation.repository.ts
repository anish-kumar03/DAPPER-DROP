import "server-only";

import { z } from "zod";
import type { DealAlertNotificationType } from "@/features/alerts/schemas";
import type { Json, Tables, TablesUpdate } from "@/lib/db/types";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { offerRepository } from "@/repositories";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type AutomationJobRunRow = Tables<"automation_job_runs">;
export type FailedSyncJobRow = Tables<"failed_sync_jobs">;
export type OperationalAlertRow = Tables<"operational_alerts">;
export type NotificationRow = Tables<"notifications">;
export type PushSubscriptionRow = Tables<"user_push_subscriptions">;

const adminAutomationRpcSummarySchema = z.object({
  lastSuccessfulSyncAt: z.string().nullable(),
  totalProcessedProducts: z.number().int().nonnegative(),
  totalChangedOffers: z.number().int().nonnegative(),
  stockChanges: z.number().int().nonnegative(),
  failedSyncJobs: z.number().int().nonnegative(),
  staleOffers: z.number().int().nonnegative(),
  expiredDeals: z.number().int().nonnegative(),
  openAlerts: z.number().int().nonnegative(),
  sentNotifications: z.number().int().nonnegative(),
  failedNotifications: z.number().int().nonnegative(),
});

export type AdminAutomationRpcSummary = z.infer<typeof adminAutomationRpcSummarySchema>;

export interface AdminAutomationPanelData {
  readonly summary: AdminAutomationRpcSummary;
  readonly recentRuns: readonly AutomationJobRunRow[];
  readonly failedJobs: readonly FailedSyncJobRow[];
  readonly alerts: readonly OperationalAlertRow[];
  readonly recentNotifications: readonly NotificationRow[];
  readonly nextScheduledRuns: readonly {
    readonly jobName: string;
    readonly cronSchedule: string;
    readonly description: string;
  }[];
}

function toJsonValue(value: unknown): Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === "object") {
    const out: { [key: string]: Json | undefined } = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = toJsonValue(v);
      }
    }
    return out;
  }
  return String(value);
}

function toJsonObject(record: Record<string, unknown>): {
  [key: string]: Json | undefined;
} {
  const out: { [key: string]: Json | undefined } = {};
  for (const [k, v] of Object.entries(record)) {
    if (v !== undefined) {
      out[k] = toJsonValue(v);
    }
  }
  return out;
}

export async function startIdempotentJobRun(
  client: AppSupabaseClient,
  params: {
    jobName: string;
    idempotencyKey?: string | null;
    triggerSource: "CRON" | "EDGE_FUNCTION" | "ADMIN_MANUAL";
    maxAttempts?: number;
    actorUserId?: string | null;
    summary?: Record<string, unknown>;
  },
): Promise<{
  readonly duplicate: boolean;
  readonly run: AutomationJobRunRow;
}> {
  const cleanKey = params.idempotencyKey?.trim() || null;

  if (cleanKey) {
    const existing = await client
      .from("automation_job_runs")
      .select("*")
      .eq("idempotency_key", cleanKey)
      .maybeSingle();

    if (existing.data) {
      return { duplicate: true, run: existing.data };
    }
  }

  const { data, error } = await client
    .from("automation_job_runs")
    .insert({
      job_name: params.jobName,
      idempotency_key: cleanKey,
      trigger_source: params.triggerSource,
      status: "RUNNING",
      attempt_count: 1,
      max_attempts: Math.min(Math.max(params.maxAttempts ?? 3, 1), 10),
      actor_user_id: params.actorUserId ?? null,
      summary: toJsonObject(params.summary ?? {}),
    })
    .select("*")
    .single();

  if (error?.code === "23505" && cleanKey) {
    const conflictLookup = await client
      .from("automation_job_runs")
      .select("*")
      .eq("idempotency_key", cleanKey)
      .single();
    return {
      duplicate: true,
      run: unwrapData(
        conflictLookup.data,
        conflictLookup.error,
        "startIdempotentJobRun",
      ),
    };
  }

  return {
    duplicate: false,
    run: unwrapData(data, error, "startIdempotentJobRun"),
  };
}

export async function completeJobRun(
  client: AppSupabaseClient,
  params: {
    runId: string;
    status: "SUCCEEDED" | "PARTIAL" | "FAILED" | "DEAD_LETTERED";
    attemptCount: number;
    startedAtMs: number;
    summary?: Record<string, unknown>;
    errorMessage?: string | null;
    nextRetryAt?: string | null;
  },
): Promise<AutomationJobRunRow> {
  const validId = parseWithSchema(uuidSchema, params.runId);
  const finishedAt = new Date().toISOString();
  const durationMs = Math.max(0, Date.now() - params.startedAtMs);

  const { data, error } = await client
    .from("automation_job_runs")
    .update({
      status: params.status,
      attempt_count: Math.max(1, params.attemptCount),
      finished_at: finishedAt,
      duration_ms: durationMs,
      summary: toJsonObject(params.summary ?? {}),
      error_message: params.errorMessage?.slice(0, 1000) ?? null,
      next_retry_at: params.nextRetryAt ?? null,
    })
    .eq("id", validId)
    .select("*")
    .single();

  return unwrapData(data, error, "completeJobRun");
}

export async function enqueueFailedSyncJob(
  client: AppSupabaseClient,
  params: {
    jobRunId?: string | null;
    syncLogId?: string | null;
    marketplaceId?: string | null;
    jobType: string;
    payload: Record<string, unknown>;
    idempotencyKey?: string | null;
    attemptCount: number;
    maxAttempts: number;
    lastError: string;
    nextRetryAt?: string | null;
  },
): Promise<FailedSyncJobRow> {
  const isExhausted = params.attemptCount >= params.maxAttempts;

  const { data, error } = await client
    .from("failed_sync_jobs")
    .insert({
      job_run_id: params.jobRunId ?? null,
      sync_log_id: params.syncLogId ?? null,
      marketplace_id: params.marketplaceId ?? null,
      job_type: params.jobType,
      payload: toJsonObject(params.payload),
      idempotency_key: params.idempotencyKey ?? null,
      attempt_count: Math.max(1, params.attemptCount),
      max_attempts: Math.max(1, params.maxAttempts),
      last_error: params.lastError.slice(0, 1000),
      status: isExhausted ? "DEAD_LETTERED" : "PENDING_RETRY",
      next_retry_at: isExhausted ? null : (params.nextRetryAt ?? null),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "enqueueFailedSyncJob");
}

export async function getFailedSyncJobById(
  client: AppSupabaseClient,
  jobId: string,
): Promise<FailedSyncJobRow | null> {
  const validId = parseWithSchema(uuidSchema, jobId);
  const { data, error } = await client
    .from("failed_sync_jobs")
    .select("*")
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getFailedSyncJobById");
  }
  return data;
}

export async function updateFailedSyncJobStatus(
  client: AppSupabaseClient,
  params: {
    jobId: string;
    status: "PENDING_RETRY" | "DEAD_LETTERED" | "RESOLVED" | "DISMISSED";
    attemptCount?: number;
    lastError?: string;
    nextRetryAt?: string | null;
    resolvedBy?: string | null;
    resolutionNotes?: string | null;
  },
): Promise<FailedSyncJobRow> {
  const validId = parseWithSchema(uuidSchema, params.jobId);
  const isTerminalResolved =
    params.status === "RESOLVED" || params.status === "DISMISSED";

  const { data, error } = await client
    .from("failed_sync_jobs")
    .update({
      status: params.status,
      ...(params.attemptCount !== undefined
        ? { attempt_count: Math.max(1, params.attemptCount) }
        : {}),
      ...(params.lastError !== undefined
        ? { last_error: params.lastError.slice(0, 1000) }
        : {}),
      next_retry_at: params.nextRetryAt ?? null,
      resolved_at: isTerminalResolved ? new Date().toISOString() : null,
      resolved_by: params.resolvedBy ?? null,
      resolution_notes: params.resolutionNotes ?? null,
    })
    .eq("id", validId)
    .select("*")
    .single();

  return unwrapData(data, error, "updateFailedSyncJobStatus");
}

export async function countRecentFailedSyncRuns(
  client: AppSupabaseClient,
  windowHours = 24,
): Promise<number> {
  const cutoffIso = new Date(
    Date.now() - Math.max(1, windowHours) * 3600 * 1000,
  ).toISOString();

  const { count, error } = await client
    .from("sync_logs")
    .select("id", { head: true, count: "exact" })
    .eq("status", "FAILED")
    .gte("started_at", cutoffIso);

  if (error) {
    throw mapDatabaseError(error, "countRecentFailedSyncRuns");
  }
  return count ?? 0;
}

export async function recordOperationalAlert(
  client: AppSupabaseClient,
  params: {
    alertKey: string;
    severity: "INFO" | "WARNING" | "CRITICAL";
    title: string;
    message: string;
    failureCount?: number;
    metadata?: Record<string, unknown>;
  },
): Promise<OperationalAlertRow> {
  const { data, error } = await client
    .from("operational_alerts")
    .insert({
      alert_key: params.alertKey.slice(0, 120),
      severity: params.severity,
      title: params.title.slice(0, 200),
      message: params.message.slice(0, 1200),
      failure_count: Math.max(1, params.failureCount ?? 1),
      metadata: toJsonObject(params.metadata ?? {}),
      status: "OPEN",
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordOperationalAlert");
}

export async function resolveOperationalAlert(
  client: AppSupabaseClient,
  params: {
    alertId: string;
    status: "ACKNOWLEDGED" | "RESOLVED";
    actorUserId: string;
  },
): Promise<OperationalAlertRow> {
  const validId = parseWithSchema(uuidSchema, params.alertId);
  const validActorId = parseWithSchema(uuidSchema, params.actorUserId);

  const { data, error } = await client
    .from("operational_alerts")
    .update({
      status: params.status,
      acknowledged_by: validActorId,
      acknowledged_at: new Date().toISOString(),
    })
    .eq("id", validId)
    .select("*")
    .single();

  return unwrapData(data, error, "resolveOperationalAlert");
}

/**
 * Transitions active offers whose `offer_expiry` has elapsed into `EXPIRED`.
 */
export async function sweepExpiredOffersDb(
  client: AppSupabaseClient,
  nowIso: string = new Date().toISOString(),
): Promise<number> {
  const { data: candidates, error } = await client
    .from("product_offers")
    .select(
      "id, product_id, marketplace_id, selling_price, discount_percent, deal_status",
    )
    .not("offer_expiry", "is", null)
    .lte("offer_expiry", nowIso)
    .neq("deal_status", "EXPIRED")
    .limit(500);

  if (error) {
    throw mapDatabaseError(error, "sweepExpiredOffersDb:select");
  }

  if (!candidates || candidates.length === 0) {
    return 0;
  }

  const ids = candidates.map((c) => c.id);
  const { error: updateErr } = await client
    .from("product_offers")
    .update({
      deal_status: "EXPIRED",
      is_active: false,
    })
    .in("id", ids);

  if (updateErr) {
    throw mapDatabaseError(updateErr, "sweepExpiredOffersDb:update");
  }

  for (const offer of candidates) {
    await offerRepository.recordDealEvent(client, {
      offerId: offer.id,
      productId: offer.product_id,
      marketplaceId: offer.marketplace_id,
      eventType: "DEAL_EXPIRED",
      previousPrice: offer.selling_price,
      newPrice: offer.selling_price,
      discountPercent: offer.discount_percent ?? 0,
    });
  }

  return candidates.length;
}

/**
 * Transitions active offers that have exceeded their configured freshness window
 * (`stale_after_hours` or `verified_until`) to `NEEDS_VERIFICATION` and sets their
 * stock status honestly to `UNKNOWN` while preserving `last_checked_at`.
 */
export async function sweepStaleOffersDb(
  client: AppSupabaseClient,
  params: {
    nowMs?: number;
    overrideFreshnessHours?: number;
    sourceReference?: string;
  } = {},
): Promise<number> {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const { data: activeOffers, error } = await client
    .from("product_offers")
    .select(
      "id, product_id, marketplace_id, stock_status, selling_price, discount_percent, last_checked_at, verified_until, stale_after_hours",
    )
    .eq("is_active", true)
    .eq("deal_status", "ACTIVE")
    .limit(500);

  if (error) {
    throw mapDatabaseError(error, "sweepStaleOffersDb:select");
  }

  const staleOffers = (activeOffers ?? []).filter((offer) => {
    if (offer.verified_until) {
      const verifiedUntilMs = Date.parse(offer.verified_until);
      if (Number.isFinite(verifiedUntilMs) && verifiedUntilMs <= nowMs) {
        return true;
      }
    }

    const freshnessHours =
      params.overrideFreshnessHours ?? (offer.stale_after_hours || 24);
    if (offer.last_checked_at) {
      const lastCheckedMs = Date.parse(offer.last_checked_at);
      if (
        Number.isFinite(lastCheckedMs) &&
        nowMs - lastCheckedMs > freshnessHours * 3600 * 1000
      ) {
        return true;
      }
    }

    return false;
  });

  if (staleOffers.length === 0) {
    return 0;
  }

  const staleIds = staleOffers.map((o) => o.id);
  const { error: updateErr } = await client
    .from("product_offers")
    .update({
      deal_status: "NEEDS_VERIFICATION",
      sync_status: "STALE",
      stock_status: "UNKNOWN",
      verified_until: null,
    })
    .in("id", staleIds);

  if (updateErr) {
    throw mapDatabaseError(updateErr, "sweepStaleOffersDb:update");
  }

  for (const offer of staleOffers) {
    if (offer.stock_status !== "UNKNOWN") {
      await offerRepository.recordStockObservation(client, {
        offerId: offer.id,
        productId: offer.product_id,
        marketplaceId: offer.marketplace_id,
        previousStatus: offer.stock_status,
        newStatus: "UNKNOWN",
        observedAt: nowIso,
        sourceReference: params.sourceReference ?? "lifecycle:freshness-sweep",
        apiCheckSucceeded: true,
      });
    }

    await offerRepository.recordDealEvent(client, {
      offerId: offer.id,
      productId: offer.product_id,
      marketplaceId: offer.marketplace_id,
      eventType: "NEEDS_VERIFICATION",
      previousPrice: offer.selling_price,
      newPrice: offer.selling_price,
      discountPercent: offer.discount_percent ?? 0,
    });
  }

  return staleOffers.length;
}

export async function findExpiringVerifiedOffersDb(
  client: AppSupabaseClient,
  horizonHours = 48,
) {
  const nowIso = new Date().toISOString();
  const upperIso = new Date(
    Date.now() + Math.max(1, horizonHours) * 3600 * 1000,
  ).toISOString();

  const { data, error } = await client
    .from("product_offers")
    .select(
      `
      *,
      product:products!inner ( id, slug, title, publishing_status, is_demo ),
      marketplace:marketplaces!inner ( id, code, name, is_active )
    `,
    )
    .eq("is_active", true)
    .eq("is_demo", false)
    .eq("deal_status", "ACTIVE")
    .eq("product.publishing_status", "PUBLISHED")
    .eq("product.is_demo", false)
    .eq("marketplace.is_active", true)
    .gt("offer_expiry", nowIso)
    .lte("offer_expiry", upperIso)
    .limit(200);

  if (error) {
    throw mapDatabaseError(error, "findExpiringVerifiedOffersDb");
  }
  return data ?? [];
}

export interface NotificationRecipientCandidate {
  readonly userId: string;
  readonly email: string | null;
  readonly fullName: string | null;
  readonly emailAlertsEnabled: boolean;
  readonly smsAlertsEnabled: boolean;
  readonly pushAlertsEnabled: boolean;
  readonly unsubscribedAll: boolean;
  readonly minDiscountPercent: number;
  readonly quietHoursStart: number | null;
  readonly quietHoursEnd: number | null;
  readonly priceDropAlerts: boolean;
  readonly backInStockAlerts: boolean;
  readonly newDealAlerts: boolean;
  readonly savedProductUpdates: boolean;
  readonly dealExpiryReminders: boolean;
}

export async function listSavedProductRecipientsDb(
  client: AppSupabaseClient,
  productId: string,
): Promise<NotificationRecipientCandidate[]> {
  const validProductId = parseWithSchema(uuidSchema, productId);
  const { data: savedRows, error: savedErr } = await client
    .from("saved_products")
    .select("user_id")
    .eq("product_id", validProductId);

  if (savedErr) {
    throw mapDatabaseError(savedErr, "listSavedProductRecipientsDb:saved");
  }

  const userIds = Array.from(new Set((savedRows ?? []).map((r) => r.user_id)));
  if (userIds.length === 0) {
    return [];
  }

  return hydrateRecipientPreferencesDb(client, userIds);
}

export async function listNewDealOptInRecipientsDb(
  client: AppSupabaseClient,
): Promise<NotificationRecipientCandidate[]> {
  const { data: prefRows, error } = await client
    .from("user_notification_preferences")
    .select("user_id")
    .eq("unsubscribed_all", false)
    .eq("new_deal_alerts", true)
    .limit(300);

  if (error) {
    throw mapDatabaseError(error, "listNewDealOptInRecipientsDb");
  }

  const userIds = (prefRows ?? []).map((r) => r.user_id);
  if (userIds.length === 0) {
    return [];
  }

  return hydrateRecipientPreferencesDb(client, userIds);
}

async function hydrateRecipientPreferencesDb(
  client: AppSupabaseClient,
  userIds: readonly string[],
): Promise<NotificationRecipientCandidate[]> {
  const [profilesRes, prefsRes] = await Promise.all([
    client
      .from("profiles")
      .select("id, email, full_name, status")
      .in("id", [...userIds])
      .eq("status", "ACTIVE"),
    client
      .from("user_notification_preferences")
      .select("*")
      .in("user_id", [...userIds]),
  ]);

  if (profilesRes.error) {
    throw mapDatabaseError(profilesRes.error, "hydrateRecipientPreferencesDb:profiles");
  }
  if (prefsRes.error) {
    throw mapDatabaseError(prefsRes.error, "hydrateRecipientPreferencesDb:prefs");
  }

  const prefMap = new Map((prefsRes.data ?? []).map((p) => [p.user_id, p]));

  return (profilesRes.data ?? []).map((profile) => {
    const prefs = prefMap.get(profile.id);
    return {
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      emailAlertsEnabled: prefs?.email_alerts_enabled ?? true,
      smsAlertsEnabled: prefs?.sms_alerts_enabled ?? false,
      pushAlertsEnabled: prefs?.push_alerts_enabled ?? false,
      unsubscribedAll: prefs?.unsubscribed_all ?? false,
      minDiscountPercent: prefs?.min_discount_percent ?? 15,
      quietHoursStart: prefs?.quiet_hours_start ?? null,
      quietHoursEnd: prefs?.quiet_hours_end ?? null,
      priceDropAlerts: prefs?.price_drop_alerts ?? true,
      backInStockAlerts: prefs?.back_in_stock_alerts ?? true,
      newDealAlerts: prefs?.new_deal_alerts ?? false,
      savedProductUpdates: prefs?.saved_product_updates ?? true,
      dealExpiryReminders: prefs?.deal_expiry_reminders ?? true,
    };
  });
}

export async function enqueueNotificationDb(
  client: AppSupabaseClient,
  params: {
    userId: string;
    channel: "IN_APP" | "EMAIL" | "SMS" | "PUSH";
    notificationType: DealAlertNotificationType | "SYSTEM_ALERT";
    productId?: string | null;
    offerId?: string | null;
    recipientAddress?: string | null;
    title: string;
    body: string;
    metadata?: Record<string, unknown>;
    idempotencyKey?: string | null;
    maxAttempts?: number;
  },
): Promise<{ queued: boolean; row: NotificationRow | null }> {
  const validUserId = parseWithSchema(uuidSchema, params.userId);
  const cleanKey = params.idempotencyKey?.trim() || null;

  if (cleanKey) {
    const existing = await client
      .from("notifications")
      .select("*")
      .eq("idempotency_key", cleanKey)
      .maybeSingle();
    if (existing.data) {
      return { queued: false, row: existing.data };
    }
  }

  const { data, error } = await client
    .from("notifications")
    .insert({
      user_id: validUserId,
      channel: params.channel,
      notification_type: params.notificationType,
      product_id: params.productId ?? null,
      offer_id: params.offerId ?? null,
      recipient_address: params.recipientAddress ?? null,
      title: params.title.slice(0, 240),
      body: params.body.slice(0, 4000),
      metadata: toJsonObject(params.metadata ?? {}),
      status: params.channel === "IN_APP" ? "SENT" : "QUEUED",
      sent_at: params.channel === "IN_APP" ? new Date().toISOString() : null,
      attempt_count: params.channel === "IN_APP" ? 1 : 0,
      max_attempts: Math.min(Math.max(params.maxAttempts ?? 3, 1), 10),
      idempotency_key: cleanKey,
    })
    .select("*")
    .single();

  if (error?.code === "23505") {
    return { queued: false, row: null };
  }

  return {
    queued: true,
    row: unwrapData(data, error, "enqueueNotificationDb"),
  };
}

export async function listPendingEmailNotificationsDb(
  client: AppSupabaseClient,
  limit = 50,
): Promise<NotificationRow[]> {
  const nowIso = new Date().toISOString();
  const { data, error } = await client
    .from("notifications")
    .select("*")
    .eq("channel", "EMAIL")
    .in("status", ["QUEUED", "FAILED"])
    .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`)
    .order("created_at", { ascending: true })
    .limit(Math.min(Math.max(limit, 1), 200));

  if (error) {
    throw mapDatabaseError(error, "listPendingEmailNotificationsDb");
  }

  return (data ?? []).filter((row) => row.attempt_count < row.max_attempts);
}

export async function updateNotificationDeliveryStatusDb(
  client: AppSupabaseClient,
  params: {
    notificationId: string;
    status: "SENT" | "FAILED";
    attemptCount: number;
    failureReason?: string | null;
    nextRetryAt?: string | null;
  },
): Promise<NotificationRow> {
  const validId = parseWithSchema(uuidSchema, params.notificationId);
  const { data, error } = await client
    .from("notifications")
    .update({
      status: params.status,
      attempt_count: Math.max(0, params.attemptCount),
      sent_at: params.status === "SENT" ? new Date().toISOString() : null,
      failure_reason: params.failureReason?.slice(0, 600) ?? null,
      next_retry_at: params.status === "FAILED" ? (params.nextRetryAt ?? null) : null,
    })
    .eq("id", validId)
    .select("*")
    .single();

  return unwrapData(data, error, "updateNotificationDeliveryStatusDb");
}

export async function applyNotificationUnsubscribeDb(
  client: AppSupabaseClient,
  params: {
    userId: string;
    notificationType?: DealAlertNotificationType | "ALL";
  },
): Promise<void> {
  const validUserId = parseWithSchema(uuidSchema, params.userId);
  const target = params.notificationType ?? "ALL";

  const patch: Partial<TablesUpdate<"user_notification_preferences">> = {};
  switch (target) {
    case "PRICE_DROP_ALERT":
      patch.price_drop_alerts = false;
      break;
    case "BACK_IN_STOCK":
      patch.back_in_stock_alerts = false;
      break;
    case "NEW_DEAL_ALERT":
      patch.new_deal_alerts = false;
      break;
    case "SAVED_PRODUCT_UPDATE":
      patch.saved_product_updates = false;
      break;
    case "DEAL_EXPIRY_REMINDER":
      patch.deal_expiry_reminders = false;
      break;
    case "ALL":
    default:
      patch.unsubscribed_all = true;
      patch.email_alerts_enabled = false;
      patch.push_alerts_enabled = false;
      break;
  }

  const { error } = await client.from("user_notification_preferences").upsert(
    {
      user_id: validUserId,
      ...patch,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    throw mapDatabaseError(error, "applyNotificationUnsubscribeDb");
  }
}

export async function listActivePushSubscriptionsForUserDb(
  client: AppSupabaseClient,
  userId: string,
): Promise<PushSubscriptionRow[]> {
  const validUserId = parseWithSchema(uuidSchema, userId);
  const { data, error } = await client
    .from("user_push_subscriptions")
    .select("*")
    .eq("user_id", validUserId)
    .eq("is_active", true);

  if (error) {
    throw mapDatabaseError(error, "listActivePushSubscriptionsForUserDb");
  }
  return data ?? [];
}

export async function getAdminAutomationPanelSummaryDb(
  client: AppSupabaseClient,
): Promise<AdminAutomationPanelData> {
  const [rpcRes, runsRes, failedRes, alertsRes, notificationsRes] = await Promise.all([
    client.rpc("get_admin_automation_summary"),
    client
      .from("automation_job_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(20),
    client
      .from("failed_sync_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25),
    client
      .from("operational_alerts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
    client
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (rpcRes.error) {
    throw mapDatabaseError(rpcRes.error, "getAdminAutomationPanelSummaryDb:rpc");
  }

  const summary = parseWithSchema(
    adminAutomationRpcSummarySchema,
    rpcRes.data,
    "Invalid automation summary returned from database.",
  );

  return {
    summary,
    recentRuns: runsRes.data ?? [],
    failedJobs: failedRes.data ?? [],
    alerts: alertsRes.data ?? [],
    recentNotifications: notificationsRes.data ?? [],
    nextScheduledRuns: [
      {
        jobName: "scheduled-delta-sync",
        cronSchedule: "Every 30 minutes (*/30 * * * *)",
        description:
          "Synchronizes Flipkart Delta Feeds, updates selling/MRP prices, and detects stock changes.",
      },
      {
        jobName: "deal-lifecycle-and-freshness-sweep",
        cronSchedule: "Every hour (15 * * * *)",
        description:
          "Marks expired deals as EXPIRED and unverified stale offers as NEEDS_VERIFICATION (UNKNOWN stock).",
      },
      {
        jobName: "verified-notification-dispatch",
        cronSchedule: "Every 15 minutes (*/15 * * * *)",
        description:
          "Sends opt-in transactional email alerts for verified price drops, restocks, and expiry reminders.",
      },
      {
        jobName: "full-catalog-reconciliation",
        cronSchedule: "Daily 02:30 UTC (30 2 * * *)",
        description:
          "Reconciles full category feeds and verifies active offer continuity.",
      },
    ],
  };
}
