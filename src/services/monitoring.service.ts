import "server-only";

import { getPublicEnv } from "@/config/env.public";
import { getServerEnv } from "@/config/env.server";
import { buildScrubbedSentryEnvelope } from "@/lib/monitoring/sentry";

/**
 * Dispatches sanitized server error events to Sentry when SENTRY_DSN is configured.
 * Fails safely and never blocks request error responses or logs credentials.
 */
export async function captureServerExceptionSafely(params: {
  error: unknown;
  context?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    const srv = getServerEnv();
    const pub = getPublicEnv();
    const dsn = srv.SENTRY_DSN ?? pub.NEXT_PUBLIC_SENTRY_DSN;
    if (!dsn) {
      return false;
    }

    const envelope = buildScrubbedSentryEnvelope({
      dsn,
      environment: srv.SENTRY_ENVIRONMENT ?? srv.NODE_ENV,
      surface: "server",
      error: params.error,
      context: params.context,
    });

    if (!envelope) {
      return false;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const response = await fetch(envelope.envelopeUrl, {
        method: "POST",
        headers: envelope.headers,
        body: envelope.body,
        signal: controller.signal,
      });
      return response.ok;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}
