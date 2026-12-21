import { verifyCronAuthorization } from "@/lib/auth/cron";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { dispatchQueuedEmailNotifications } from "@/services/notification-dispatch.service";

export async function POST(request: Request) {
  try {
    verifyCronAuthorization(request);

    const adminClient = createSupabaseAdminClient();
    const dispatch = await dispatchQueuedEmailNotifications(adminClient);

    return noStoreJson({ ok: true, dispatch });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
