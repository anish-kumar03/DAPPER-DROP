import "server-only";

import { getPublicEnv } from "@/config/env.public";
import { getServerEnv } from "@/config/env.server";
import {
  createSupabasePublicReadClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import type {
  DatabaseConnectivityStatus,
  HealthReport,
  IntegrationCapabilities,
  ReadinessReport,
} from "@/types/domain";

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

/**
 * Checks application readiness including read-only Supabase PostgreSQL connectivity.
 * Never returns connection strings, credentials, or raw database error text.
 */
export async function getReadinessReport(options?: {
  timeoutMs?: number;
}): Promise<ReadinessReport> {
  const srv = getServerEnv();
  const capabilities = getIntegrationCapabilities();
  const timeoutMs = options?.timeoutMs ?? 3_000;

  let database: DatabaseConnectivityStatus = "unconfigured";
  let dbLatencyMs: number | null = null;

  if (isSupabaseAuthConfigured()) {
    const started = performance.now();
    try {
      const client = createSupabasePublicReadClient();
      const queryPromise = client.from("marketplaces").select("id").limit(1);
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<{ error: { message: string } }>((resolve) => {
        timeoutHandle = setTimeout(() => {
          resolve({ error: { message: "Database readiness timeout" } });
        }, timeoutMs);
      });
      try {
        const result = await Promise.race([queryPromise, timeoutPromise]);
        dbLatencyMs = Math.round(performance.now() - started);
        database = result.error ? "unreachable" : "connected";
      } finally {
        if (timeoutHandle !== undefined) {
          clearTimeout(timeoutHandle);
        }
      }
    } catch {
      dbLatencyMs = Math.round(performance.now() - started);
      database = "unreachable";
    }
  }

  const status =
    database === "connected"
      ? "ready"
      : database === "unconfigured"
        ? "not_configured"
        : "degraded";

  return {
    status,
    service: "dapper-drop",
    environment: srv.NODE_ENV,
    timestamp: new Date().toISOString(),
    database,
    dbLatencyMs,
    capabilities,
  };
}
