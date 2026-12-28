import type { EmailOtpType, SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import { syncVerifiedAuthUserToProfile } from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import type { Database } from "@/lib/db/types";
import { logger } from "@/services/logger.service";

const emailOtpTypeSchema = z.enum([
  "email",
  "magiclink",
  "signup",
  "email_change",
  "recovery",
  "invite",
]);

const pkceCodeSchema = z.string().trim().min(8).max(512);
const tokenHashSchema = z.string().trim().min(16).max(512);

type CallbackCredential =
  | { kind: "pkce"; code: string }
  | { kind: "token_hash"; tokenHash: string; otpType: EmailOtpType };

type CallbackVerificationResult =
  | { ok: true; user: User; method: "pkce" | "token_hash"; otpType?: EmailOtpType }
  | {
      ok: false;
      errorParam: string;
      logMessage: string;
      logMeta: Record<string, string>;
    };

function parseCallbackCredential(
  searchParams: URLSearchParams,
): CallbackCredential | null {
  const rawCode = searchParams.get("code");
  const rawTokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");

  // Reject ambiguous callbacks that supply both PKCE code and email token_hash.
  if (rawCode && rawTokenHash) {
    return null;
  }

  if (rawCode !== null) {
    const parsedCode = pkceCodeSchema.safeParse(rawCode);
    if (!parsedCode.success) {
      return null;
    }
    return { kind: "pkce", code: parsedCode.data };
  }

  if (rawTokenHash !== null) {
    const parsedTokenHash = tokenHashSchema.safeParse(rawTokenHash);
    const parsedType = emailOtpTypeSchema.safeParse(rawType);
    if (!parsedTokenHash.success || !parsedType.success) {
      return null;
    }
    return {
      kind: "token_hash",
      tokenHash: parsedTokenHash.data,
      otpType: parsedType.data,
    };
  }

  return null;
}

async function verifyCallbackCredential(
  supabase: SupabaseClient<Database>,
  credential: CallbackCredential,
): Promise<CallbackVerificationResult> {
  switch (credential.kind) {
    case "pkce": {
      const { data, error } = await supabase.auth.exchangeCodeForSession(
        credential.code,
      );
      if (error || !data.user || !data.session) {
        return {
          ok: false,
          errorParam: "verification_failed",
          logMessage: "Auth callback PKCE exchange failed",
          logMeta: { code: error?.code ?? "missing_session" },
        };
      }
      return { ok: true, user: data.user, method: "pkce" };
    }
    case "token_hash": {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: credential.tokenHash,
        type: credential.otpType,
      });
      const requiresSession = credential.otpType !== "email_change";
      if (error || !data.user || (requiresSession && !data.session)) {
        return {
          ok: false,
          errorParam: "otp_invalid_or_expired",
          logMessage: "Auth callback token verification failed",
          logMeta: {
            type: credential.otpType,
            code: error?.code ?? "missing_session",
          },
        };
      }
      return {
        ok: true,
        user: data.user,
        method: "token_hash",
        otpType: credential.otpType,
      };
    }
  }
}

/**
 * Server-side auth callback handling PKCE `code` exchange and email `token_hash`
 * verification while synchronizing verified profile identity fields.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextPath = sanitizeRedirectPath(url.searchParams.get("next"), "/account");

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/verify-otp?error=auth_unconfigured", url.origin),
    );
  }

  const credential = parseCallbackCredential(url.searchParams);
  if (!credential) {
    return NextResponse.redirect(
      new URL("/verify-otp?error=missing_token", url.origin),
    );
  }

  const supabase = await createSupabaseServerClient();
  const verification = await verifyCallbackCredential(supabase, credential);
  if (!verification.ok) {
    logger.warn(verification.logMessage, verification.logMeta);
    return NextResponse.redirect(
      new URL(`/verify-otp?error=${verification.errorParam}`, url.origin),
    );
  }

  await syncVerifiedAuthUserToProfile(verification.user);
  logger.info(
    verification.method === "pkce"
      ? "Auth callback PKCE verification succeeded"
      : "Auth callback token verification succeeded",
    {
      userId: verification.user.id,
      ...(verification.otpType ? { type: verification.otpType } : {}),
    },
  );

  const safeRedirectUrl = new URL(nextPath, url.origin);
  if (safeRedirectUrl.origin !== url.origin) {
    return NextResponse.redirect(new URL("/account", url.origin));
  }

  return NextResponse.redirect(safeRedirectUrl);
}
