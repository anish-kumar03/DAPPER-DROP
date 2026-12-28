import "server-only";

import { getPublicEnv } from "@/config/env.public";
import type { DealAlertNotificationType } from "@/features/alerts/schemas";
import { resolveEffectiveOfferLifecycle } from "@/features/deals/utils/deal-lifecycle";
import {
  NodemailerSmtpProvider,
  type EmailTransport,
} from "@/providers/notifications/email-provider";
import { NoopFuturePushProvider } from "@/providers/notifications/push-provider";
import { automationRepository } from "@/repositories";
import type { NotificationRecipientCandidate } from "@/repositories/automation.repository";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import { logger } from "@/services/logger.service";
import { renderDealNotificationTemplate } from "@/services/notification-templates";
import { calculateExponentialBackoffMs } from "@/services/retry.service";
import { createUnsubscribeToken } from "@/services/unsubscribe-token.service";
import type { CurrencyCode } from "@/types/domain";

export function isHourWithinQuietHours(
  hourUtc: number,
  quietStart: number | null,
  quietEnd: number | null,
): boolean {
  if (quietStart === null || quietEnd === null) {
    return false;
  }
  if (quietStart === quietEnd) {
    return false;
  }
  if (quietStart < quietEnd) {
    return hourUtc >= quietStart && hourUtc < quietEnd;
  }
  return hourUtc >= quietStart || hourUtc < quietEnd;
}

export function isRecipientOptedInForDealNotification(params: {
  recipient: NotificationRecipientCandidate;
  type: DealAlertNotificationType;
  discountPercent: number;
  nowUtcHour?: number;
}): boolean {
  const { recipient, type, discountPercent } = params;
  if (recipient.unsubscribedAll || !recipient.emailAlertsEnabled) {
    return false;
  }

  const hour = params.nowUtcHour ?? new Date().getUTCHours();
  if (
    isHourWithinQuietHours(hour, recipient.quietHoursStart, recipient.quietHoursEnd)
  ) {
    return false;
  }

  if (
    (type === "PRICE_DROP_ALERT" || type === "NEW_DEAL_ALERT") &&
    discountPercent < recipient.minDiscountPercent
  ) {
    return false;
  }

  switch (type) {
    case "PRICE_DROP_ALERT":
      return recipient.priceDropAlerts;
    case "BACK_IN_STOCK":
      return recipient.backInStockAlerts;
    case "NEW_DEAL_ALERT":
      return recipient.newDealAlerts;
    case "SAVED_PRODUCT_UPDATE":
      return recipient.savedProductUpdates;
    case "DEAL_EXPIRY_REMINDER":
      return recipient.dealExpiryReminders;
  }
}

export interface QueueVerifiedDealAlertInput {
  readonly type: DealAlertNotificationType;
  readonly productId: string;
  readonly productSlug: string;
  readonly productTitle: string;
  readonly brandName: string;
  readonly publishingStatus: string;
  readonly isDemo: boolean;
  readonly offerId: string;
  readonly marketplaceName: string;
  readonly dealStatus:
    "ACTIVE" | "EXPIRED" | "PAUSED" | "UNAVAILABLE" | "NEEDS_VERIFICATION";
  readonly isActiveOffer: boolean;
  readonly stockStatus: "in_stock" | "low_stock" | "out_of_stock" | "unknown";
  readonly lastCheckedAt: string | null;
  readonly verifiedUntil?: string | null;
  readonly offerExpiry?: string | null;
  readonly staleAfterHours?: number | null;
  readonly previousPriceMinor?: number | null;
  readonly currentPriceMinor: number;
  readonly mrpMinor?: number | null;
  readonly discountPercent: number;
  readonly currency: CurrencyCode;
}

/**
 * Queues opt-in notifications ONLY after confirming the product is published,
 * non-demo, within its verification freshness window, and currently ACTIVE.
 */
export async function queueVerifiedDealNotifications(
  client: AppSupabaseClient,
  input: QueueVerifiedDealAlertInput,
): Promise<{
  readonly skippedReason: string | null;
  readonly inAppQueued: number;
  readonly emailQueued: number;
}> {
  if (input.isDemo || input.publishingStatus !== "PUBLISHED") {
    return {
      skippedReason: "UNPUBLISHED_OR_DEMO_PRODUCT",
      inAppQueued: 0,
      emailQueued: 0,
    };
  }

  const lifecycle = resolveEffectiveOfferLifecycle({
    dealStatus: input.dealStatus,
    isActive: input.isActiveOffer,
    stockStatus: input.stockStatus,
    lastCheckedAt: input.lastCheckedAt,
    verifiedUntil: input.verifiedUntil,
    offerExpiry: input.offerExpiry,
    staleAfterHours: input.staleAfterHours,
  });

  if (!lifecycle.isVerifiedFresh || lifecycle.effectiveLifecycle !== "ACTIVE") {
    return {
      skippedReason: "UNVERIFIED_OR_STALE_DEAL",
      inAppQueued: 0,
      emailQueued: 0,
    };
  }

  if (input.type === "BACK_IN_STOCK" && lifecycle.effectiveStockStatus !== "in_stock") {
    return {
      skippedReason: "OFFER_NOT_CONFIRMED_IN_STOCK",
      inAppQueued: 0,
      emailQueued: 0,
    };
  }

  const candidates =
    input.type === "NEW_DEAL_ALERT"
      ? await automationRepository.listNewDealOptInRecipientsDb(client)
      : await automationRepository.listSavedProductRecipientsDb(
          client,
          input.productId,
        );

  if (candidates.length === 0) {
    return { skippedReason: null, inAppQueued: 0, emailQueued: 0 };
  }

  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  const verifiedAtIso = input.lastCheckedAt ?? new Date().toISOString();
  const dayKey = new Date().toISOString().slice(0, 10);

  let inAppQueued = 0;
  let emailQueued = 0;
  const pushProvider = new NoopFuturePushProvider();

  for (const recipient of candidates) {
    if (
      !isRecipientOptedInForDealNotification({
        recipient,
        type: input.type,
        discountPercent: input.discountPercent,
      })
    ) {
      continue;
    }

    let unsubscribeUrl = `${siteUrl}/account/privacy`;
    try {
      const token = createUnsubscribeToken({
        userId: recipient.userId,
        notificationType: input.type,
      });
      unsubscribeUrl = `${siteUrl}/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
    } catch {
      // Fall back to authenticated account privacy page if HMAC secret absent in test
    }

    const rendered = renderDealNotificationTemplate({
      type: input.type,
      productTitle: input.productTitle,
      productSlug: input.productSlug,
      brandName: input.brandName,
      marketplaceName: input.marketplaceName,
      offerId: input.offerId,
      previousPriceMinor: input.previousPriceMinor,
      currentPriceMinor: input.currentPriceMinor,
      mrpMinor: input.mrpMinor,
      discountPercent: input.discountPercent,
      currency: input.currency,
      verifiedAtIso,
      offerExpiryIso: input.offerExpiry,
      siteUrl,
      unsubscribeUrl,
    });

    const inAppKey = `inapp:${input.type}:${recipient.userId}:${input.offerId}:${dayKey}`;
    const inAppRes = await automationRepository.enqueueNotificationDb(client, {
      userId: recipient.userId,
      channel: "IN_APP",
      notificationType: input.type,
      productId: input.productId,
      offerId: input.offerId,
      title: rendered.inAppTitle,
      body: rendered.inAppBody,
      metadata: {
        offerId: input.offerId,
        productSlug: input.productSlug,
        verifiedAt: verifiedAtIso,
      },
      idempotencyKey: inAppKey,
    });
    if (inAppRes.queued) {
      inAppQueued++;
    }

    if (recipient.email) {
      const emailKey = `email:${input.type}:${recipient.userId}:${input.offerId}:${dayKey}`;
      const emailRes = await automationRepository.enqueueNotificationDb(client, {
        userId: recipient.userId,
        channel: "EMAIL",
        notificationType: input.type,
        productId: input.productId,
        offerId: input.offerId,
        recipientAddress: recipient.email,
        title: rendered.subject,
        body: rendered.textBody,
        metadata: {
          htmlBody: rendered.htmlBody,
          unsubscribeUrl,
          productSlug: input.productSlug,
          verifiedAt: verifiedAtIso,
        },
        idempotencyKey: emailKey,
      });
      if (emailRes.queued) {
        emailQueued++;
      }
    }

    if (recipient.pushAlertsEnabled && pushProvider.isConfigured()) {
      const subs = await automationRepository.listActivePushSubscriptionsForUserDb(
        client,
        recipient.userId,
      );
      for (const sub of subs) {
        await pushProvider.sendPush({
          endpoint: sub.endpoint,
          p256dhKey: sub.p256dh_key,
          authKey: sub.auth_key,
          title: rendered.inAppTitle,
          body: rendered.inAppBody,
          targetUrl: `${siteUrl}/go/${encodeURIComponent(input.offerId)}`,
        });
      }
    }
  }

  return { skippedReason: null, inAppQueued, emailQueued };
}

export async function dispatchQueuedEmailNotifications(
  client: AppSupabaseClient,
  options?: {
    emailProviderOverride?: EmailTransport;
    limit?: number;
    retryBaseDelayMs?: number;
  },
): Promise<{
  readonly attempted: number;
  readonly sent: number;
  readonly failed: number;
  readonly deferredUnconfigured: number;
}> {
  const pending = await automationRepository.listPendingEmailNotificationsDb(
    client,
    options?.limit ?? 50,
  );
  if (pending.length === 0) {
    return { attempted: 0, sent: 0, failed: 0, deferredUnconfigured: 0 };
  }

  const transport = options?.emailProviderOverride ?? new NodemailerSmtpProvider();
  if (!transport.isConfigured()) {
    return {
      attempted: 0,
      sent: 0,
      failed: 0,
      deferredUnconfigured: pending.length,
    };
  }

  let sent = 0;
  let failed = 0;

  for (const row of pending) {
    if (!row.recipient_address) {
      await automationRepository.updateNotificationDeliveryStatusDb(client, {
        notificationId: row.id,
        status: "FAILED",
        attemptCount: row.max_attempts,
        failureReason: "Missing recipient email address on queued record.",
      });
      failed++;
      continue;
    }

    const meta =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    const htmlBody =
      typeof meta.htmlBody === "string" ? meta.htmlBody : `<p>${row.body}</p>`;
    const unsubscribeUrl =
      typeof meta.unsubscribeUrl === "string" ? meta.unsubscribeUrl : undefined;

    const nextAttempt = row.attempt_count + 1;
    try {
      await transport.sendMail({
        to: row.recipient_address,
        subject: row.title,
        text: row.body,
        html: htmlBody,
        unsubscribeUrl,
      });

      await automationRepository.updateNotificationDeliveryStatusDb(client, {
        notificationId: row.id,
        status: "SENT",
        attemptCount: nextAttempt,
      });
      sent++;
    } catch (err) {
      const reason = err instanceof Error ? err.message : "SMTP email delivery error.";
      const retryMs = calculateExponentialBackoffMs({
        attempt: nextAttempt,
        baseDelayMs: options?.retryBaseDelayMs ?? 60_000,
        maxDelayMs: 3600_000,
      });
      const nextRetryAt =
        nextAttempt < row.max_attempts
          ? new Date(Date.now() + retryMs).toISOString()
          : null;

      await automationRepository.updateNotificationDeliveryStatusDb(client, {
        notificationId: row.id,
        status: "FAILED",
        attemptCount: nextAttempt,
        failureReason: reason,
        nextRetryAt,
      });
      logger.warn("Deal alert email dispatch failed", {
        notificationId: row.id,
        attempt: nextAttempt,
        reason,
      });
      failed++;
    }
  }

  return {
    attempted: pending.length,
    sent,
    failed,
    deferredUnconfigured: 0,
  };
}
