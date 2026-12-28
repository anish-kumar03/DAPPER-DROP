import { z } from "zod";
import { noStoreJson, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository } from "@/repositories";

const daysSchema = z.coerce.number().int().min(1).max(365).default(30);

export async function GET(request?: Request) {
  try {
    await requireAdminApiContext();
    const rawDays = request
      ? (new URL(request.url).searchParams.get("days") ?? undefined)
      : undefined;
    const days = parseWithSchema(daysSchema, rawDays, "Invalid analytics window days.");

    const supabase = await createSupabaseServerClient();
    const [metrics, report] = await Promise.all([
      adminRepository.getAdminDashboardMetrics(supabase),
      adminRepository.getAdminPhase10AnalyticsReport(supabase, days),
    ]);

    return noStoreJson({ ok: true, metrics, report });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
