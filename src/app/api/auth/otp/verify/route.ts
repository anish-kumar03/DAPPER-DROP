import { NextResponse } from "next/server";
import { verifyOtpRequestSchema } from "@/features/auth/schemas";
import {
  maskEmail,
  maskPhoneE164,
  normalizeIndianPhoneToE164,
} from "@/features/auth/utils/phone";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import {
  assertSupabaseConfigured,
  extractClientIp,
  mapSupabaseAuthError,
  RateLimitError,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { syncVerifiedAuthUserToProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { enforceOtpVerifyRateLimits } from "@/services/auth-rate-limit.service";
import { logger } from "@/services/logger.service";
import { UnauthorizedError, ValidationError } from "@/utils/errors";

export async function POST(request: Request) {
  try {
    assertSupabaseConfigured();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Request payload must be valid JSON.");
    }

    const input = parseWithSchema(
      verifyOtpRequestSchema,
      body,
      "Invalid verification payload.",
    );

    const normalizedEmail = input.channel === "email" ? input.email : undefined;
    const normalizedPhone =
      input.channel === "phone" && input.phone
        ? normalizeIndianPhoneToE164(input.phone)
        : null;

    const targetKey =
      input.channel === "email"
        ? `email:${normalizedEmail ?? ""}`
        : `phone:${normalizedPhone ?? ""}`;

    const clientIp = extractClientIp(request);
    const rateLimit = enforceOtpVerifyRateLimits({ targetKey, clientIp });
    if (!rateLimit.allowed) {
      throw new RateLimitError(
        `Too many verification attempts. Retry in ${rateLimit.retryAfterSeconds}s.`,
        rateLimit.retryAfterSeconds,
      );
    }

    const supabase = await createSupabaseServerClient();

    const verifyResult =
      input.channel === "email"
        ? await supabase.auth.verifyOtp({
            email: normalizedEmail ?? "",
            token: input.token,
            type: input.otpType === "email_change" ? "email_change" : "email",
          })
        : await supabase.auth.verifyOtp({
            phone: normalizedPhone ?? "",
            token: input.token,
            type: input.otpType === "phone_change" ? "phone_change" : "sms",
          });

    if (verifyResult.error || !verifyResult.data.user) {
      logger.warn("OTP verification rejected", {
        channel: input.channel,
        maskedTarget:
          input.channel === "email" && normalizedEmail
            ? maskEmail(normalizedEmail)
            : maskPhoneE164(normalizedPhone ?? ""),
        code: verifyResult.error?.code,
      });

      if (verifyResult.error) {
        throw mapSupabaseAuthError(verifyResult.error);
      }
      throw new UnauthorizedError("Verification failed. Please request a fresh code.");
    }

    await syncVerifiedAuthUserToProfile(verifyResult.data.user);

    const createdMs = Date.parse(verifyResult.data.user.created_at ?? "");
    const lastSignInMs = Date.parse(verifyResult.data.user.last_sign_in_at ?? "");
    const isNewSignup =
      Number.isFinite(createdMs) &&
      (!Number.isFinite(lastSignInMs) ||
        Math.abs(lastSignInMs - createdMs) <= 15_000) &&
      Date.now() - createdMs <= 300_000;
    const authEvent = isNewSignup ? "sign_up" : "login";

    const redirectTo = sanitizeRedirectPath(input.next, "/account");

    logger.info("Passwordless OTP verified", {
      userId: verifyResult.data.user.id,
      channel: input.channel,
      authEvent,
    });

    return NextResponse.json(
      {
        ok: true,
        userId: verifyResult.data.user.id,
        authEvent,
        redirectTo,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
