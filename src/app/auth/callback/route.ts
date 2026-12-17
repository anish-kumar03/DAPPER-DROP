import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import { syncVerifiedAuthUserToProfile } from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { logger } from "@/services/logger.service";

const emailOtpTypeSchema = z.enum([
  "email",
  "magiclink",
  "signup",
  "email_change",
  "recovery",
  "invite",
]);

/**
 * Server-side auth callback handling PKCE `code` exchange and email `token_hash`
 * verification while synchronizing verified profile identity fields.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type");
  const nextPath = sanitizeRedirectPath(url.searchParams.get("next"), "/account");

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/verify-otp?error=auth_unconfigured", url.origin),
    );
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      await syncVerifiedAuthUserToProfile(data.user);
      logger.info("Auth callback PKCE verification succeeded", {
        userId: data.user.id,
      });
      return NextResponse.redirect(new URL(nextPath, url.origin));
    }

    logger.warn("Auth callback PKCE exchange failed", {
      code: error?.code ?? "unknown",
    });
    return NextResponse.redirect(
      new URL("/verify-otp?error=verification_failed", url.origin),
    );
  }

  const parsedType = emailOtpTypeSchema.safeParse(rawType);
  if (tokenHash && parsedType.success) {
    const otpType: EmailOtpType = parsedType.data;
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });

    if (!error && data.user) {
      await syncVerifiedAuthUserToProfile(data.user);
      logger.info("Auth callback token verification succeeded", {
        userId: data.user.id,
        type: otpType,
      });
      return NextResponse.redirect(new URL(nextPath, url.origin));
    }

    logger.warn("Auth callback token verification failed", {
      type: otpType,
      code: error?.code ?? "unknown",
    });
    return NextResponse.redirect(
      new URL("/verify-otp?error=otp_invalid_or_expired", url.origin),
    );
  }

  return NextResponse.redirect(new URL("/verify-otp?error=missing_token", url.origin));
}
