import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/config/env.server";
import { ConfigurationError, UnauthorizedError } from "@/utils/errors";

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Validates incoming Bearer token against `CRON_SECRET` using constant-time
 * comparison on SHA-256 digests. Fails closed when unconfigured or invalid.
 */
export function verifyCronAuthorization(request: Request): void {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) {
    throw new UnauthorizedError("Missing Bearer cron authorization token.");
  }

  const providedToken = header.slice(7).trim();
  if (!providedToken) {
    throw new UnauthorizedError("Empty cron authorization token.");
  }

  const configuredSecret = getServerEnv().CRON_SECRET;
  if (!configuredSecret || configuredSecret.length < 32) {
    throw new ConfigurationError(
      "Scheduled job authorization requires CRON_SECRET (>= 32 characters).",
    );
  }

  const expectedDigest = sha256Buffer(configuredSecret);
  const providedDigest = sha256Buffer(providedToken);

  if (!timingSafeEqual(expectedDigest, providedDigest)) {
    throw new UnauthorizedError("Invalid cron authorization token.");
  }
}

export function extractCronIdempotencyKey(
  request: Request,
  fallbackKey?: string,
): string | null {
  const raw = request.headers.get("x-idempotency-key")?.trim();
  if (raw && raw.length >= 4 && raw.length <= 160) {
    return raw;
  }
  return fallbackKey ? fallbackKey.slice(0, 160) : null;
}
