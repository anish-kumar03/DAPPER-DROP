import { z } from "zod";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository } from "@/repositories";

const auditLogFilterSchema = z.object({
  action: z.string().trim().max(80).optional(),
  entityType: z.string().trim().max(80).optional(),
  status: z.enum(["ALL", "SUCCEEDED", "FAILED", "REJECTED"]).default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: Request) {
  try {
    await requireAdminApiContext();
    const { searchParams } = new URL(request.url);
    const filter = parseWithSchema(auditLogFilterSchema, {
      action: searchParams.get("action") ?? undefined,
      entityType: searchParams.get("entityType") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const supabase = await createSupabaseServerClient();
    const result = await adminRepository.listAuditLogsAdmin(supabase, filter);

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
