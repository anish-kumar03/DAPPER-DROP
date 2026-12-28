import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getServerEnv } from "@/config/env.server";
import {
  dealAlertNotificationTypeSchema,
  type DealAlertNotificationType,
} from "@/features/alerts/schemas";
import { uuidSchema } from "@/lib/validation/database.schema";
import { ConfigurationError, ValidationError } from "@/utils/errors";

const tokenPayloadSchema = z.object({
  userId: uuidSchema,
  type: z.union([dealAlertNotificationTypeSchema, z.literal("ALL")]),
  exp: z.number().int().positive(),
});

function resolveUnsubscribeHmacKey(): string {
  const env = getServerEnv();
  const key =
    env.AUTH_CHALLENGE_SECRET ?? env.CRON_SECRET ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.length < 16) {
    throw new ConfigurationError(
      "Notification unsubscribe signing requires a configured server secret.",
    );
  }
  return `dapper-drop-unsubscribe:${key}`;
}

export function createUnsubscribeToken(params: {
  userId: string;
  notificationType?: DealAlertNotificationType | "ALL";
  ttlDays?: number;
}): string {
  const payload = {
    userId: uuidSchema.parse(params.userId),
    type: params.notificationType ?? "ALL",
    exp: Math.floor(Date.now() / 1000) + (params.ttlDays ?? 90) * 86400,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", resolveUnsubscribeHmacKey())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyUnsubscribeToken(rawToken: string): {
  userId: string;
  type: DealAlertNotificationType | "ALL";
} {
  const parts = rawToken.trim().split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ValidationError("Malformed unsubscribe token.");
  }

  const [encoded, suppliedSig] = parts;
  const expectedSig = createHmac("sha256", resolveUnsubscribeHmacKey())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(suppliedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ValidationError("Invalid or tampered unsubscribe signature.");
  }

  let decodedJson: unknown;
  try {
    decodedJson = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new ValidationError("Corrupted unsubscribe token payload.");
  }

  const parsed = tokenPayloadSchema.safeParse(decodedJson);
  if (!parsed.success) {
    throw new ValidationError("Invalid unsubscribe payload claims.");
  }

  if (parsed.data.exp < Math.floor(Date.now() / 1000)) {
    throw new ValidationError("This unsubscribe link has expired.");
  }

  return {
    userId: parsed.data.userId,
    type: parsed.data.type,
  };
}
