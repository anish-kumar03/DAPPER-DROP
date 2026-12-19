import { createHash } from "node:crypto";
import {
  RateLimitError,
  assertSameOriginRequest,
  extractClientIp,
  noStoreJson,
  readJsonBody,
  toAuthApiErrorResponse,
} from "@/lib/auth/http";
import { getOptionalAuthContext } from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import { recordAnalyticsVisitSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { enforcePublicApiRateLimit } from "@/services/auth-rate-limit.service";

function hashVisitorToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex").slice(0, 32);
}

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    const rate = enforcePublicApiRateLimit({
      scope: "analytics_visit",
      clientIp: extractClientIp(request),
      maxRequests: 60,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      throw new RateLimitError(
        "Analytics visit limit reached temporarily. Retry shortly.",
        rate.retryAfterSeconds,
      );
    }

    const body = await readJsonBody(request);
    const input = parseWithSchema(
      recordAnalyticsVisitSchema,
      body,
      "Invalid consented visit payload.",
    );

    if (!isSupabaseAuthConfigured()) {
      return noStoreJson({ ok: true, recorded: false, mode: "preview" });
    }

    const [supabase, session] = await Promise.all([
      createSupabaseServerClient(),
      getOptionalAuthContext(),
    ]);

    const { error } = await supabase.from("analytics_visit_events").insert({
      visitor_token_hash: hashVisitorToken(input.visitorTokenHash),
      user_id: session?.userId ?? null,
      page_path: input.pagePath,
      utm_source: input.utmSource ?? null,
      utm_medium: input.utmMedium ?? null,
      utm_campaign: input.utmCampaign ?? null,
      acquisition_channel: input.acquisitionChannel,
      is_returning: input.isReturning,
      consent_granted: true,
    });

    if (error) {
      return noStoreJson({ ok: true, recorded: false });
    }

    return noStoreJson({ ok: true, recorded: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
