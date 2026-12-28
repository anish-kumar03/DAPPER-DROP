import { NextResponse } from "next/server";
import { getPublicEnv } from "@/config/env.public";
import {
  extractClientIp,
  extractUserAgent,
  RateLimitError,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { consumeFixedWindowLimit } from "@/services/auth-rate-limit.service";
import {
  isTurnstileConfigured,
  issueAuthChallengeToken,
} from "@/services/captcha.service";

export async function GET(request: Request) {
  try {
    const clientIp = extractClientIp(request);
    const limit = consumeFixedWindowLimit({
      key: `auth:challenge:${clientIp}`,
      maxRequests: 30,
      windowSeconds: 300,
    });

    if (!limit.allowed) {
      throw new RateLimitError(
        "Too many verification challenge requests. Please pause briefly.",
        limit.retryAfterSeconds,
      );
    }

    if (isTurnstileConfigured()) {
      const { NEXT_PUBLIC_TURNSTILE_SITE_KEY } = getPublicEnv();
      return NextResponse.json(
        {
          mode: "turnstile",
          siteKey: NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const issued = issueAuthChallengeToken({
      clientIp,
      userAgent: extractUserAgent(request),
    });

    return NextResponse.json(
      {
        mode: "hmac-challenge",
        challengeToken: issued.token,
        expiresInSeconds: issued.expiresInSeconds,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
