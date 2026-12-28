import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  getAdminEditorialWorkspaceData,
  saveAdminArticleWithAudit,
  saveAdminEditorialCategoryWithAudit,
} from "@/services/editorial-cms.service";

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const workspace = await getAdminEditorialWorkspaceData(supabase);
    return noStoreJson({ ok: true, ...workspace });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();
    const article = await saveAdminArticleWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });
    return noStoreJson({ ok: true, article }, 201);
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();
    const category = await saveAdminEditorialCategoryWithAudit({
      client: supabase,
      actorUserId: session.userId,
      rawInput: body,
    });
    return noStoreJson({ ok: true, category });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
