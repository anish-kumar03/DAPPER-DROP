import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  getAffiliateIntegrationStatus,
  runMarketplaceSync,
} from "@/services/marketplace-sync.service";

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const status = await getAffiliateIntegrationStatus(supabase);
    return noStoreJson({ ok: true, status });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const result = await runMarketplaceSync({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, result });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
