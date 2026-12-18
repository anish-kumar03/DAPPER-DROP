import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  deleteAdminArticleWithAudit,
  quickUpdateAdminArticleStatusWithAudit,
} from "@/services/editorial-cms.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminApiContext();
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const supabase = await createSupabaseServerClient();
    const article = await quickUpdateAdminArticleStatusWithAudit({
      client: supabase,
      actorUserId: session.userId,
      articleId: id,
      rawInput: body,
    });
    return noStoreJson({ ok: true, article });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminApiContext();
    const { id } = await context.params;
    const supabase = await createSupabaseServerClient();
    await deleteAdminArticleWithAudit({
      client: supabase,
      actorUserId: session.userId,
      articleId: id,
    });
    return noStoreJson({ ok: true });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
