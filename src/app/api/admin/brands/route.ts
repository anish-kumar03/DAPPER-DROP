import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { brandRepository } from "@/repositories";
import { saveAdminBrandWithAudit } from "@/services/admin-cms.service";

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const brands = await brandRepository.listAllBrandsAdmin(supabase);
    return noStoreJson({ ok: true, brands });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();

    const brand = await saveAdminBrandWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });

    return noStoreJson({ ok: true, brand }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
