import { redactSensitiveFields, scrubSensitiveString } from "@/lib/monitoring/redact";

export interface ParsedSentryDsn {
  readonly envelopeUrl: string;
  readonly publicKey: string;
  readonly projectId: string;
}

export interface SentryCaptureInput {
  readonly dsn: string | null | undefined;
  readonly environment: string;
  readonly surface: "server" | "client" | "edge";
  readonly error: unknown;
  readonly digest?: string;
  readonly context?: Record<string, unknown>;
}

/**
 * Parses a Sentry DSN into its Envelope ingestion URL without throwing.
 */
export function parseSentryDsn(
  rawDsn: string | null | undefined,
): ParsedSentryDsn | null {
  if (!rawDsn || !rawDsn.trim()) {
    return null;
  }

  try {
    const parsed = new URL(rawDsn.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const publicKey = parsed.username.trim();
    const projectId =
      parsed.pathname.replace(/^\/+/, "").split("/").pop()?.trim() ?? "";
    if (!publicKey || !projectId || !/^\d+$/.test(projectId)) {
      return null;
    }

    const basePath = parsed.pathname
      .replace(new RegExp(`/${projectId}/?$`), "")
      .replace(/\/+$/, "");
    const envelopeUrl = `${parsed.protocol}//${parsed.host}${basePath}/api/${projectId}/envelope/`;

    return {
      envelopeUrl,
      publicKey,
      projectId,
    };
  } catch {
    return null;
  }
}

function generateEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`
    .padEnd(32, "0")
    .slice(0, 32);
}

/**
 * Builds a newline-delimited Sentry Envelope payload with secrets & PII redacted.
 */
export function buildScrubbedSentryEnvelope(input: SentryCaptureInput): {
  envelopeUrl: string;
  headers: Record<string, string>;
  body: string;
} | null {
  const parsedDsn = parseSentryDsn(input.dsn);
  if (!parsedDsn) {
    return null;
  }

  const eventId = generateEventId();
  const sentAt = new Date().toISOString();
  const errName =
    input.error instanceof Error ? input.error.name : "UnhandledApplicationError";
  const errMessage =
    input.error instanceof Error
      ? scrubSensitiveString(input.error.message)
      : scrubSensitiveString(String(input.error ?? "Unknown error"));

  const scrubbedExtra = input.context
    ? redactSensitiveFields(input.context)
    : undefined;

  const headerLine = JSON.stringify({
    event_id: eventId,
    sent_at: sentAt,
    sdk: { name: "dapper-drop.monitoring", version: "1.0.0" },
  });

  const itemHeaderLine = JSON.stringify({ type: "event" });

  const eventPayload = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: input.surface === "client" ? "javascript" : "node",
    level: "error",
    environment: input.environment,
    tags: {
      surface: input.surface,
      ...(input.digest ? { next_digest: input.digest } : {}),
    },
    exception: {
      values: [
        {
          type: errName,
          value: errMessage.slice(0, 500),
        },
      ],
    },
    ...(scrubbedExtra ? { extra: scrubbedExtra } : {}),
  });

  return {
    envelopeUrl: parsedDsn.envelopeUrl,
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsedDsn.publicKey}, sentry_client=dapper-drop/1.0.0`,
    },
    body: `${headerLine}\n${itemHeaderLine}\n${eventPayload}`,
  };
}

/**
 * Best-effort client error reporting hook. Completely silent no-op when
 * NEXT_PUBLIC_SENTRY_DSN is unconfigured.
 */
export function captureClientExceptionSafely(params: {
  error: unknown;
  digest?: string;
  surface?: "client" | "edge";
}): void {
  const publicDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  const envelope = buildScrubbedSentryEnvelope({
    dsn: publicDsn,
    environment: process.env.NODE_ENV ?? "production",
    surface: params.surface ?? "client",
    error: params.error,
    digest: params.digest,
  });

  if (!envelope || typeof fetch !== "function") {
    return;
  }

  void fetch(envelope.envelopeUrl, {
    method: "POST",
    headers: envelope.headers,
    body: envelope.body,
    keepalive: true,
  }).catch(() => {
    // Monitoring dispatch must never trigger secondary UI exceptions
  });
}
