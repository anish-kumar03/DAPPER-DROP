import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository } from "@/repositories";

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const metrics = await adminRepository.getAdminDashboardMetrics(supabase);
    return noStoreJson({ ok: true, metrics });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
