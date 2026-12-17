import { NextResponse } from "next/server";
import { getPublicEnv } from "@/config/env.public";
import { sendOtpRequestSchema } from "@/features/auth/schemas";
import {
  maskEmail,
  maskPhoneE164,
  normalizeIndianPhoneToE164,
} from "@/features/auth/utils/phone";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import {
  assertSupabaseConfigured,
  extractClientIp,
  extractUserAgent,
  mapSupabaseAuthError,
  RateLimitError,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  AUTH_RATE_LIMITS,
  enforceOtpSendRateLimits,
} from "@/services/auth-rate-limit.service";
import {
  isTurnstileConfigured,
  verifyAuthAbuseProtection,
} from "@/services/captcha.service";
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
      sendOtpRequestSchema,
      body,
      "Invalid OTP request details.",
    );

    const clientIp = extractClientIp(request);
    const userAgent = extractUserAgent(request);

    await verifyAuthAbuseProtection({
      captchaToken: input.captchaToken,
      challengeToken: input.challengeToken,
      clientIp,
      userAgent,
    });

    const normalizedEmail = input.channel === "email" ? input.email : undefined;
    const normalizedPhone =
      input.channel === "phone" && input.phone
        ? normalizeIndianPhoneToE164(input.phone)
        : null;

    if (input.channel === "email" && !normalizedEmail) {
      throw new ValidationError("Enter a valid email address.");
    }
    if (input.channel === "phone" && !normalizedPhone) {
      throw new ValidationError("Enter a valid 10-digit Indian mobile number (+91).");
    }

    const targetKey =
      input.channel === "email"
        ? `email:${normalizedEmail ?? ""}`
        : `phone:${normalizedPhone ?? ""}`;

    const rateLimit = enforceOtpSendRateLimits({ targetKey, clientIp });
    if (!rateLimit.allowed) {
      throw new RateLimitError(
        `Please wait ${rateLimit.retryAfterSeconds}s before requesting another verification code.`,
        rateLimit.retryAfterSeconds,
      );
    }

    const supabase = await createSupabaseServerClient();
    const turnstileEnabled = isTurnstileConfigured();
    const safeNext = sanitizeRedirectPath(input.next, "/account");
    const siteUrlKey = "NEXT_PUBLIC_SITE_URL";
    const runtimeSiteUrl = process.env[siteUrlKey];
    const siteOrigin = (
      runtimeSiteUrl?.trim() || getPublicEnv().NEXT_PUBLIC_SITE_URL
    ).replace(/\/$/, "");
    const emailRedirectTo = `${siteOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

    if (input.intent === "link") {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new UnauthorizedError(
          "Sign in before linking a secondary contact method.",
        );
      }

      let updateRes;
      if (input.channel === "email" && normalizedEmail) {
        updateRes = await supabase.auth.updateUser({ email: normalizedEmail });
      } else if (normalizedPhone) {
        updateRes = await supabase.auth.updateUser({ phone: normalizedPhone });
      } else {
        throw new ValidationError("Provide a valid email or +91 mobile number.");
      }

      if (updateRes.error) {
        throw mapSupabaseAuthError(updateRes.error);
      }

      logger.info("Sent identity link OTP", {
        userId: user.id,
        channel: input.channel,
        maskedTarget:
          input.channel === "email" && normalizedEmail
            ? maskEmail(normalizedEmail)
            : maskPhoneE164(normalizedPhone ?? ""),
      });

      return NextResponse.json(
        {
          ok: true,
          channel: input.channel,
          otpType: input.channel === "email" ? "email_change" : "phone_change",
          maskedTarget:
            input.channel === "email" && normalizedEmail
              ? maskEmail(normalizedEmail)
              : maskPhoneE164(normalizedPhone ?? ""),
          targetValue: input.channel === "email" ? normalizedEmail : normalizedPhone,
          resendCooldownSeconds: AUTH_RATE_LIMITS.RESEND_COOLDOWN_SECONDS,
          otpExpirySeconds: 600,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const metadata =
      input.intent === "register" && input.fullName
        ? { full_name: input.fullName.trim() }
        : undefined;

    const otpRes =
      input.channel === "email" && normalizedEmail
        ? await supabase.auth.signInWithOtp({
            email: normalizedEmail,
            options: {
              shouldCreateUser: true,
              emailRedirectTo,
              data: metadata,
              ...(turnstileEnabled && input.captchaToken
                ? { captchaToken: input.captchaToken }
                : {}),
            },
          })
        : await supabase.auth.signInWithOtp({
            phone: normalizedPhone ?? "",
            options: {
              shouldCreateUser: true,
              data: metadata,
              ...(turnstileEnabled && input.captchaToken
                ? { captchaToken: input.captchaToken }
                : {}),
            },
          });

    if (otpRes.error) {
      logger.warn("Supabase OTP dispatch failed", {
        channel: input.channel,
        code: otpRes.error.code,
        status: otpRes.error.status,
      });
      throw mapSupabaseAuthError(otpRes.error);
    }

    logger.info("Dispatched passwordless OTP", {
      channel: input.channel,
      intent: input.intent,
      maskedTarget:
        input.channel === "email" && normalizedEmail
          ? maskEmail(normalizedEmail)
          : maskPhoneE164(normalizedPhone ?? ""),
    });

    return NextResponse.json(
      {
        ok: true,
        channel: input.channel,
        otpType: input.channel === "email" ? "email" : "sms",
        maskedTarget:
          input.channel === "email" && normalizedEmail
            ? maskEmail(normalizedEmail)
            : maskPhoneE164(normalizedPhone ?? ""),
        targetValue: input.channel === "email" ? normalizedEmail : normalizedPhone,
        resendCooldownSeconds: AUTH_RATE_LIMITS.RESEND_COOLDOWN_SECONDS,
        otpExpirySeconds: 600,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
