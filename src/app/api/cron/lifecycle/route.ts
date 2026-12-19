import { z } from "zod";
import { extractCronIdempotencyKey, verifyCronAuthorization } from "@/lib/auth/cron";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { runDealLifecycleSweep } from "@/services/deal-automation.service";
import { ValidationError } from "@/utils/errors";

const lifecyclePayloadSchema = z.object({
  freshnessHours: z.coerce.number().int().min(1).max(720).optional(),
  idempotencyKey: z.string().trim().min(4).max(160).optional(),
});

export async function POST(request: Request) {
  try {
    verifyCronAuthorization(request);

    let rawBody: unknown = {};
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        throw new ValidationError("Lifecycle cron body must be valid JSON.");
      }
    }

    const input = lifecyclePayloadSchema.parse(rawBody);
    const idempotencyKey = input.idempotencyKey ?? extractCronIdempotencyKey(request);

    const triggerHeader = request.headers.get("x-trigger-source");
    const triggerSource = triggerHeader === "EDGE_FUNCTION" ? "EDGE_FUNCTION" : "CRON";

    const adminClient = createSupabaseAdminClient();
    const result = await runDealLifecycleSweep({
      client: adminClient,
      triggerSource,
      idempotencyKey,
      overrideFreshnessHours: input.freshnessHours,
    });

    return noStoreJson({ ok: true, ...result });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
