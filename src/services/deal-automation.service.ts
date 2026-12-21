import "server-only";

import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { parseWithSchema } from "@/lib/validation/parse";
import type { MarketplaceProvider } from "@/providers/marketplace/marketplace-provider";
import type { EmailTransport } from "@/providers/notifications/email-provider";
import { adminRepository, automationRepository } from "@/repositories";
import type { AdminAutomationPanelData } from "@/repositories/automation.repository";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { logger } from "@/services/logger.service";
import {
  recordFailedOfferVerification,
  runMarketplaceSync,
  type MarketplaceSyncInput,
  type MarketplaceSyncResult,
} from "@/services/marketplace-sync.service";
import {
  dispatchQueuedEmailNotifications,
  queueVerifiedDealNotifications,
} from "@/services/notification-dispatch.service";
import {
  calculateExponentialBackoffMs,
  withRetry,
  type RetryPolicyOptions,
} from "@/services/retry.service";
import { ConfigurationError, NotFoundError, ValidationError } from "@/utils/errors";

export const scheduledSyncJobRequestSchema = z.object({
  syncType: z
    .enum(["INITIAL_FULL", "SCHEDULED_DELTA", "ADMIN_MANUAL"])
    .default("SCHEDULED_DELTA"),
  externalCategoryId: z.string().trim().max(120).optional(),
  query: z.string().trim().max(120).optional(),
  externalProductId: z.string().trim().max(160).optional(),
  maxPages: z.coerce.number().int().min(1).max(10).default(2),
  dispatchNotifications: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(4).max(160).optional(),
});

export type ScheduledSyncJobRequest = z.infer<typeof scheduledSyncJobRequestSchema>;

const REPEATED_FAILURE_ALERT_THRESHOLD = 2;

function toIntegerPrice(val: number): number {
  return Math.max(0, Math.round(val * 100));
}

/**
 * Executes the scheduled lifecycle sweep: expires lapsed deals cleanly, downgrades
 * stale unverified offers to NEEDS_VERIFICATION + UNKNOWN stock, and queues verified
 * expiry reminders without needing a permanently running worker process.
 */
export async function runDealLifecycleSweep(params: {
  client?: AppSupabaseClient;
  triggerSource: "CRON" | "EDGE_FUNCTION" | "ADMIN_MANUAL";
  idempotencyKey?: string | null;
  actorUserId?: string | null;
  overrideFreshnessHours?: number;
  nowMs?: number;
}): Promise<{
  duplicate: boolean;
  runId: string;
  expiredCount: number;
  staleMarkedCount: number;
  expiryRemindersQueued: number;
}> {
  const dbClient = params.client ?? createSupabaseAdminClient();
  const startedMs = Date.now();
  const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();

  const { duplicate, run } = await automationRepository.startIdempotentJobRun(
    dbClient,
    {
      jobName: "LIFECYCLE_SWEEP",
      idempotencyKey: params.idempotencyKey,
      triggerSource: params.triggerSource,
      actorUserId: params.actorUserId ?? null,
    },
  );

  if (duplicate) {
    return {
      duplicate: true,
      runId: run.id,
      expiredCount: 0,
      staleMarkedCount: 0,
      expiryRemindersQueued: 0,
    };
  }

  try {
    const expiredCount = await automationRepository.sweepExpiredOffersDb(
      dbClient,
      nowIso,
    );
    const staleMarkedCount = await automationRepository.sweepStaleOffersDb(dbClient, {
      nowMs: params.nowMs,
      overrideFreshnessHours: params.overrideFreshnessHours,
      sourceReference: `lifecycle:${params.triggerSource.toLowerCase()}`,
    });

    const expiringOffers = await automationRepository.findExpiringVerifiedOffersDb(
      dbClient,
      48,
    );

    let expiryRemindersQueued = 0;
    for (const row of expiringOffers) {
      const queued = await queueVerifiedDealNotifications(dbClient, {
        type: "DEAL_EXPIRY_REMINDER",
        productId: row.product.id,
        productSlug: row.product.slug,
        productTitle: row.product.title,
        brandName: row.marketplace.name,
        publishingStatus: row.product.publishing_status,
        isDemo: row.product.is_demo,
        offerId: row.id,
        marketplaceName: row.marketplace.name,
        dealStatus: row.deal_status,
        isActiveOffer: row.is_active,
        stockStatus:
          row.stock_status === "IN_STOCK"
            ? "in_stock"
            : row.stock_status === "OUT_OF_STOCK"
              ? "out_of_stock"
              : "unknown",
        lastCheckedAt: row.last_checked_at,
        verifiedUntil: row.verified_until,
        offerExpiry: row.offer_expiry,
        staleAfterHours: row.stale_after_hours,
        currentPriceMinor: toIntegerPrice(row.selling_price),
        mrpMinor: row.mrp !== null ? toIntegerPrice(row.mrp) : null,
        discountPercent: row.discount_percent ?? 0,
        currency: row.currency === "USD" ? "USD" : "INR",
      });
      expiryRemindersQueued += queued.inAppQueued + queued.emailQueued;
    }

    await automationRepository.completeJobRun(dbClient, {
      runId: run.id,
      status: "SUCCEEDED",
      attemptCount: 1,
      startedAtMs: startedMs,
      summary: {
        expiredCount,
        staleMarkedCount,
        expiryRemindersQueued,
      },
    });

    return {
      duplicate: false,
      runId: run.id,
      expiredCount,
      staleMarkedCount,
      expiryRemindersQueued,
    };
  } catch (err) {
    const safeMsg =
      err instanceof Error ? err.message : "Lifecycle sweep failed unexpectedly.";
    await automationRepository.completeJobRun(dbClient, {
      runId: run.id,
      status: "FAILED",
      attemptCount: 1,
      startedAtMs: startedMs,
      errorMessage: safeMsg,
    });
    throw err;
  }
}

/**
 * Executes a scheduled or triggered marketplace catalog sync with idempotency locking,
 * exponential backoff retries, dead-letter capture on exhaustion, and repeated-failure alerting.
 */
export async function runReliableScheduledSync(params: {
  client?: AppSupabaseClient;
  rawInput: unknown;
  triggerSource: "CRON" | "EDGE_FUNCTION" | "ADMIN_MANUAL";
  actorUserId?: string | null;
  retryOptions?: RetryPolicyOptions;
  providerOverride?: MarketplaceProvider;
  emailProviderOverride?: EmailTransport;
}): Promise<{
  duplicate: boolean;
  runId: string;
  syncResult: MarketplaceSyncResult | null;
  notificationDispatch: {
    attempted: number;
    sent: number;
    failed: number;
    deferredUnconfigured: number;
  } | null;
  deadLetterJobId: string | null;
  operationalAlertTriggered: boolean;
}> {
  const input = parseWithSchema(
    scheduledSyncJobRequestSchema,
    params.rawInput,
    "Invalid scheduled synchronization payload.",
  );

  const dbClient = params.client ?? createSupabaseAdminClient();
  const startedMs = Date.now();
  const maxAttempts = params.retryOptions?.maxAttempts ?? 3;

  const { duplicate, run } = await automationRepository.startIdempotentJobRun(
    dbClient,
    {
      jobName: `SYNC_${input.syncType}`,
      idempotencyKey: input.idempotencyKey ?? null,
      triggerSource: params.triggerSource,
      maxAttempts,
      actorUserId: params.actorUserId ?? null,
      summary: {
        syncType: input.syncType,
        externalCategoryId: input.externalCategoryId ?? null,
      },
    },
  );

  if (duplicate) {
    return {
      duplicate: true,
      runId: run.id,
      syncResult: null,
      notificationDispatch: null,
      deadLetterJobId: null,
      operationalAlertTriggered: false,
    };
  }

  const syncPayload: MarketplaceSyncInput = {
    mode:
      input.syncType === "INITIAL_FULL"
        ? "CATEGORY_FEED"
        : input.externalProductId
          ? "PRODUCT_LOOKUP"
          : input.query
            ? "KEYWORD_SEARCH"
            : "DELTA_FEED",
    externalCategoryId: input.externalCategoryId,
    query: input.query,
    externalProductId: input.externalProductId,
    maxPages: input.maxPages,
    limit: 10,
  };

  let attemptsMade = 0;

  try {
    const execResult = await withRetry(
      async () => {
        attemptsMade++;
        return runMarketplaceSync({
          client: dbClient,
          actorUserId: params.actorUserId,
          rawInput: syncPayload,
          providerOverride: params.providerOverride,
        });
      },
      {
        maxAttempts,
        baseDelayMs: params.retryOptions?.baseDelayMs ?? 400,
        maxDelayMs: params.retryOptions?.maxDelayMs ?? 10_000,
        timeoutMs: params.retryOptions?.timeoutMs ?? 25_000,
        sleepImpl: params.retryOptions?.sleepImpl,
        shouldRetry: (err) => {
          if (
            err instanceof ValidationError ||
            err instanceof ConfigurationError ||
            err instanceof NotFoundError
          ) {
            return false;
          }
          return true;
        },
      },
    );

    let notificationDispatch: {
      attempted: number;
      sent: number;
      failed: number;
      deferredUnconfigured: number;
    } | null = null;

    if (input.dispatchNotifications) {
      notificationDispatch = await dispatchQueuedEmailNotifications(dbClient, {
        emailProviderOverride: params.emailProviderOverride,
      });
    }

    await automationRepository.completeJobRun(dbClient, {
      runId: run.id,
      status: execResult.value.status === "PARTIAL" ? "PARTIAL" : "SUCCEEDED",
      attemptCount: execResult.attempts,
      startedAtMs: startedMs,
      summary: {
        processedCount: execResult.value.processedCount,
        createdCount: execResult.value.createdCount,
        updatedCount: execResult.value.updatedCount,
        rejectedCount: execResult.value.rejectedCount,
        notificationDispatch,
      },
    });

    return {
      duplicate: false,
      runId: run.id,
      syncResult: execResult.value,
      notificationDispatch,
      deadLetterJobId: null,
      operationalAlertTriggered: false,
    };
  } catch (err) {
    const safeError =
      err instanceof Error ? err.message : "Scheduled sync exhausted retries.";

    if (input.externalProductId && params.providerOverride) {
      const mktCode = params.providerOverride.marketplaceCode;
      const mkt = await dbClient
        .from("marketplaces")
        .select("id")
        .eq("code", mktCode)
        .maybeSingle();
      if (mkt.data) {
        await recordFailedOfferVerification({
          client: dbClient,
          marketplaceId: mkt.data.id,
          externalProductId: input.externalProductId,
          sourceReference: `cron:${input.syncType}:failed`,
        });
      }
    }

    const deadLetter = await automationRepository.enqueueFailedSyncJob(dbClient, {
      jobRunId: run.id,
      jobType: `SYNC_${input.syncType}`,
      payload: syncPayload,
      idempotencyKey: input.idempotencyKey ?? null,
      attemptCount: Math.max(1, attemptsMade),
      maxAttempts,
      lastError: safeError,
    });

    await automationRepository.completeJobRun(dbClient, {
      runId: run.id,
      status: attemptsMade >= maxAttempts ? "DEAD_LETTERED" : "FAILED",
      attemptCount: Math.max(1, attemptsMade),
      startedAtMs: startedMs,
      errorMessage: safeError,
    });

    const recentFailures = await automationRepository.countRecentFailedSyncRuns(
      dbClient,
      24,
    );
    let operationalAlertTriggered = false;

    if (recentFailures >= REPEATED_FAILURE_ALERT_THRESHOLD) {
      await automationRepository.recordOperationalAlert(dbClient, {
        alertKey: `sync-failures:${syncPayload.mode}`,
        severity: "CRITICAL",
        title: "Repeated Marketplace Sync Failures Detected",
        message: `${recentFailures} marketplace sync jobs failed within the last 24 hours. Latest error: ${safeError}`,
        failureCount: recentFailures,
        metadata: {
          runId: run.id,
          deadLetterJobId: deadLetter.id,
          mode: syncPayload.mode,
        },
      });
      operationalAlertTriggered = true;
    }

    logger.error("Scheduled synchronization failed cleanly into dead-letter queue", {
      runId: run.id,
      deadLetterJobId: deadLetter.id,
      attemptsMade,
      operationalAlertTriggered,
    });

    return {
      duplicate: false,
      runId: run.id,
      syncResult: null,
      notificationDispatch: null,
      deadLetterJobId: deadLetter.id,
      operationalAlertTriggered,
    };
  }
}

export async function retryDeadLetterSyncJob(params: {
  client?: AppSupabaseClient;
  jobId: string;
  actorUserId: string;
  providerOverride?: MarketplaceProvider;
}): Promise<{
  resolved: boolean;
  error?: string;
}> {
  const dbClient = params.client ?? createSupabaseAdminClient();
  const job = await automationRepository.getFailedSyncJobById(dbClient, params.jobId);
  if (!job) {
    throw new NotFoundError("Failed sync job does not exist.");
  }

  const nextAttempt = job.attempt_count + 1;
  try {
    await runMarketplaceSync({
      client: dbClient,
      actorUserId: params.actorUserId,
      rawInput: job.payload,
      providerOverride: params.providerOverride,
    });

    await automationRepository.updateFailedSyncJobStatus(dbClient, {
      jobId: job.id,
      status: "RESOLVED",
      attemptCount: nextAttempt,
      resolvedBy: params.actorUserId,
      resolutionNotes: "Manually retried and resolved via Admin Automation Panel.",
    });

    await adminRepository.recordAdminAuditLog(dbClient, {
      actorUserId: params.actorUserId,
      action: "FAILED_SYNC_JOB_RETRY_RESOLVED",
      entityType: "failed_sync_jobs",
      entityId: job.id,
      status: "SUCCEEDED",
      payload: { attemptCount: nextAttempt },
    });

    return { resolved: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Retry failed.";
    const exhausted = nextAttempt >= job.max_attempts;
    const retryDelay = calculateExponentialBackoffMs({
      attempt: nextAttempt,
      baseDelayMs: 60_000,
      maxDelayMs: 3600_000,
    });

    await automationRepository.updateFailedSyncJobStatus(dbClient, {
      jobId: job.id,
      status: exhausted ? "DEAD_LETTERED" : "PENDING_RETRY",
      attemptCount: nextAttempt,
      lastError: msg,
      nextRetryAt: exhausted ? null : new Date(Date.now() + retryDelay).toISOString(),
    });

    return { resolved: false, error: msg };
  }
}

export async function getAutomationDashboardData(
  client: AppSupabaseClient,
): Promise<AdminAutomationPanelData> {
  return automationRepository.getAdminAutomationPanelSummaryDb(client);
}
