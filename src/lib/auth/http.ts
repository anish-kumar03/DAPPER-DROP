import "server-only";

import { NextResponse } from "next/server";
import { isSupabaseAuthConfigured } from "@/lib/db/supabase-server";
import { isSameOriginMutationAllowed } from "@/lib/auth/origin";
import { captureServerExceptionSafely } from "@/services/monitoring.service";
import {
  AppError,
  ConfigurationError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
  toSafeErrorPayload,
} from "@/utils/errors";

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first.slice(0, 64);
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return "local";
}

export function extractUserAgent(request: Request): string {
  return (request.headers.get("user-agent") ?? "unknown").slice(0, 160);
}

export function assertSameOriginRequest(request: Request): void {
  if (!isSameOriginMutationAllowed(request)) {
    throw new ForbiddenError("Cross-origin state-changing request rejected.");
  }
}

export function assertSupabaseConfigured(): void {
  if (!isSupabaseAuthConfigured()) {
    throw new ConfigurationError(
      "Supabase authentication environment is not configured.",
    );
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  public constructor(message: string, retryAfterSeconds: number) {
    super(message, {
      code: "VALIDATION_ERROR",
      statusCode: 429,
    });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError("Request payload must be valid JSON.");
  }
}

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function toAuthApiErrorResponse(error: unknown): NextResponse {
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: error.message,
        statusCode: 429,
        retryAfterSeconds: error.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(error.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const payload = toSafeErrorPayload(error);
  if (payload.statusCode >= 500 && payload.code === "INTERNAL_ERROR") {
    void captureServerExceptionSafely({ error });
  }
  return NextResponse.json(payload, {
    status: payload.statusCode,
    headers: { "Cache-Control": "no-store" },
  });
}

export function mapSupabaseAuthError(error: {
  message: string;
  code?: string;
  status?: number;
}): AppError {
  const code = error.code?.toLowerCase() ?? "";
  const message = error.message.toLowerCase();

  if (
    error.status === 429 ||
    code.includes("rate_limit") ||
    message.includes("rate limit") ||
    message.includes("for security purposes")
  ) {
    return new RateLimitError(
      "Too many verification requests. Please wait a moment before trying again.",
      60,
    );
  }

  if (code === "otp_expired" || message.includes("expired")) {
    return new ValidationError(
      "This verification code has expired. Request a new 6-digit code.",
    );
  }

  if (
    code === "email_exists" ||
    code === "phone_exists" ||
    code === "identity_already_exists" ||
    message.includes("already been registered") ||
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return new ValidationError(
      "This verified email or mobile number is already linked to another account.",
    );
  }

  if (code === "otp_disabled" || code === "signup_disabled") {
    return new ForbiddenError(
      "Account registration via this channel is currently disabled.",
    );
  }

  if (
    error.status === 401 ||
    error.status === 403 ||
    message.includes("invalid") ||
    message.includes("token")
  ) {
    return new UnauthorizedError(
      "Invalid 6-digit verification code. Check your code and try again.",
    );
  }

  return new ValidationError("Authentication request could not be completed.");
}
