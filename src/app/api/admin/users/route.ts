import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  getMaskedAdminUsersDirectory,
  moderateAdminUserStatus,
} from "@/services/admin-cms.service";

const userListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  try {
    await requireAdminApiContext();
    const { searchParams } = new URL(request.url);
    const filter = parseWithSchema(userListQuerySchema, {
      q: searchParams.get("q") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const supabase = await createSupabaseServerClient();
    const result = await getMaskedAdminUsersDirectory({
      client: supabase,
      q: filter.q,
      page: filter.page,
      limit: filter.limit,
    });

    return noStoreJson({
      ok: true,
      items: result.items,
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);

    const user = await moderateAdminUserStatus({
      actorUserId: session.userId,
      actorRoles: session.roles,
      rawInput: body,
    });

    return noStoreJson({ ok: true, user });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
