import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getServerEnv } from "@/config/env.server";
import { logger } from "@/services/logger.service";
import { ForbiddenError, ValidationError } from "@/utils/errors";

const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const usedChallengeNonces = new Map<string, number>();

let ephemeralSecret: string | undefined;

function getChallengeHmacSecret(): string {
  const env = getServerEnv();
  if (env.AUTH_CHALLENGE_SECRET) {
    return env.AUTH_CHALLENGE_SECRET;
  }

  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString("hex");
  }
  return ephemeralSecret;
}

function purgeExpiredNonces(nowMs: number): void {
  if (usedChallengeNonces.size < 250) {
    return;
  }
  for (const [nonce, expiresAt] of usedChallengeNonces.entries()) {
    if (expiresAt <= nowMs) {
      usedChallengeNonces.delete(nonce);
    }
  }
}

export interface SignedChallengePayload {
  nonce: string;
  action: "otp_send";
  issuedAt: number;
  clientHash: string;
}

export function hashClientFingerprint(clientIp: string, userAgent: string): string {
  return createHmac("sha256", getChallengeHmacSecret())
    .update(`${clientIp}|${userAgent.slice(0, 120)}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Issues a short-lived HMAC-signed abuse-protection challenge token for environments
 * where Cloudflare Turnstile credentials have not yet been configured.
 */
export function issueAuthChallengeToken(params: {
  clientIp: string;
  userAgent: string;
  nowMs?: number;
}): { token: string; expiresInSeconds: number } {
  const nowMs = params.nowMs ?? Date.now();
  const payload: SignedChallengePayload = {
    nonce: randomBytes(16).toString("hex"),
    action: "otp_send",
    issuedAt: nowMs,
    clientHash: hashClientFingerprint(params.clientIp, params.userAgent),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", getChallengeHmacSecret())
    .update(encoded)
    .digest("base64url");

  return {
    token: `${encoded}.${signature}`,
    expiresInSeconds: Math.floor(CHALLENGE_TTL_MS / 1000),
  };
}

export function verifySignedAuthChallengeToken(params: {
  token: string | undefined;
  clientIp: string;
  userAgent: string;
  nowMs?: number;
}): void {
  const nowMs = params.nowMs ?? Date.now();
  purgeExpiredNonces(nowMs);

  if (!params.token) {
    throw new ValidationError(
      "Complete the verification check before requesting an OTP.",
    );
  }

  const parts = params.token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ForbiddenError("Verification challenge is invalid. Please try again.");
  }

  const [encoded, providedSig] = parts;
  const expectedSig = createHmac("sha256", getChallengeHmacSecret())
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new ForbiddenError("Verification challenge signature is invalid.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new ForbiddenError("Verification challenge payload could not be verified.");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("nonce" in parsed) ||
    !("action" in parsed) ||
    !("issuedAt" in parsed) ||
    !("clientHash" in parsed) ||
    typeof parsed.nonce !== "string" ||
    parsed.action !== "otp_send" ||
    typeof parsed.issuedAt !== "number" ||
    typeof parsed.clientHash !== "string"
  ) {
    throw new ForbiddenError("Verification challenge format is invalid.");
  }

  if (parsed.issuedAt > nowMs + 5_000 || nowMs - parsed.issuedAt > CHALLENGE_TTL_MS) {
    throw new ForbiddenError("Verification challenge expired. Refresh and retry.");
  }

  const expectedClientHash = hashClientFingerprint(params.clientIp, params.userAgent);
  if (parsed.clientHash !== expectedClientHash) {
    throw new ForbiddenError("Verification challenge mismatch. Please refresh.");
  }

  if (usedChallengeNonces.has(parsed.nonce)) {
    throw new ForbiddenError(
      "Verification challenge already used. Please request again.",
    );
  }

  usedChallengeNonces.set(parsed.nonce, parsed.issuedAt + CHALLENGE_TTL_MS);
}

export function isTurnstileConfigured(): boolean {
  const serverEnv = getServerEnv();
  return Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() &&
    serverEnv.TURNSTILE_SECRET_KEY,
  );
}

const turnstileVerifyResponseSchema = z.object({
  success: z.boolean().optional(),
  "error-codes": z.array(z.string()).optional(),
});

/**
 * Enforces Cloudflare Turnstile verification when configured, or verifies
 * our single-use HMAC anti-abuse challenge token when Turnstile is pending.
 */
export async function verifyAuthAbuseProtection(params: {
  captchaToken?: string;
  challengeToken?: string;
  clientIp: string;
  userAgent: string;
}): Promise<{ mode: "turnstile" | "hmac-challenge" }> {
  const serverEnv = getServerEnv();

  if (serverEnv.TURNSTILE_SECRET_KEY) {
    if (!params.captchaToken) {
      throw new ValidationError(
        "Complete the Cloudflare Turnstile verification before requesting an OTP.",
      );
    }

    const body = new URLSearchParams({
      secret: serverEnv.TURNSTILE_SECRET_KEY,
      response: params.captchaToken,
      ...(params.clientIp !== "unknown" ? { remoteip: params.clientIp } : {}),
    });

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
    );

    if (!response.ok) {
      logger.warn("Turnstile verification HTTP failure", {
        status: response.status,
      });
      throw new ForbiddenError("CAPTCHA verification service unavailable.");
    }

    const rawJson: unknown = await response.json();
    const parsed = turnstileVerifyResponseSchema.safeParse(rawJson);
    if (!parsed.success || !parsed.data.success) {
      logger.warn("Turnstile verification rejected", {
        errorCodes: parsed.success
          ? (parsed.data["error-codes"] ?? [])
          : ["parse_error"],
      });
      throw new ForbiddenError("CAPTCHA verification failed. Please retry.");
    }

    return { mode: "turnstile" };
  }

  verifySignedAuthChallengeToken({
    token: params.challengeToken,
    clientIp: params.clientIp,
    userAgent: params.userAgent,
  });

  return { mode: "hmac-challenge" };
}

export function resetCaptchaChallengesForTests(): void {
  usedChallengeNonces.clear();
}
