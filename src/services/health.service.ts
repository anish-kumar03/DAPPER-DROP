import "server-only";

import { getPublicEnv } from "@/config/env.public";
import { getServerEnv } from "@/config/env.server";
import type { HealthReport, IntegrationCapabilities } from "@/types/domain";

/**
 * Inspects integration configuration presence as booleans only.
 * Never returns credential strings or secret values.
 */
export function getIntegrationCapabilities(): IntegrationCapabilities {
  const pub = getPublicEnv();
  const srv = getServerEnv();

  const smtpConfigured = Boolean(
    srv.SMTP_HOST &&
    srv.SMTP_PORT &&
    srv.SMTP_USER &&
    srv.SMTP_PASS &&
    srv.SMTP_FROM_EMAIL,
  );

  const smsConfigured =
    srv.SMS_PROVIDER !== "disabled" && Boolean(srv.SMS_API_KEY && srv.SMS_SENDER_ID);

  return {
    supabaseConfigured: Boolean(
      pub.NEXT_PUBLIC_SUPABASE_URL &&
      pub.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      srv.SUPABASE_SERVICE_ROLE_KEY,
    ),
    flipkartAffiliateConfigured: Boolean(
      srv.FLIPKART_AFFILIATE_ID && srv.FLIPKART_AFFILIATE_TOKEN,
    ),
    smtpConfigured,
    smsConfigured,
    analyticsConfigured: Boolean(pub.NEXT_PUBLIC_GA4_MEASUREMENT_ID),
    cronSecretConfigured: Boolean(srv.CRON_SECRET && srv.CRON_SECRET.length >= 32),
    monitoringConfigured: Boolean(srv.SENTRY_DSN || pub.NEXT_PUBLIC_SENTRY_DSN),
  };
}

export function getHealthReport(): HealthReport {
  const srv = getServerEnv();

  return {
    status: "ok",
    service: "dapper-drop",
    environment: srv.NODE_ENV,
    timestamp: new Date().toISOString(),
    capabilities: getIntegrationCapabilities(),
  };
}
