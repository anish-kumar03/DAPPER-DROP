import { extractCronIdempotencyKey, verifyCronAuthorization } from "@/lib/auth/cron";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import {
  runReliableScheduledSync,
  scheduledSyncJobRequestSchema,
} from "@/services/deal-automation.service";
import { ValidationError } from "@/utils/errors";

export async function POST(request: Request) {
  try {
    verifyCronAuthorization(request);

    let rawBody: unknown = {};
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        throw new ValidationError("Cron request body must be valid JSON.");
      }
    }

    const parsed = scheduledSyncJobRequestSchema.parse(rawBody);
    const idempotencyKey =
      parsed.idempotencyKey ?? extractCronIdempotencyKey(request) ?? undefined;

    const triggerHeader = request.headers.get("x-trigger-source");
    const triggerSource = triggerHeader === "EDGE_FUNCTION" ? "EDGE_FUNCTION" : "CRON";

    const adminClient = createSupabaseAdminClient();
    const outcome = await runReliableScheduledSync({
      client: adminClient,
      rawInput: {
        ...parsed,
        idempotencyKey,
      },
      triggerSource,
    });

    return noStoreJson({ ok: true, ...outcome });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
