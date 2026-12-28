import { z } from "zod";
import { noStoreJson, readJsonBody, toAuthApiErrorResponse } from "@/lib/auth/http";
import { requireAdminApiContext } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import { adminRepository, automationRepository } from "@/repositories";
import {
  getAutomationDashboardData,
  retryDeadLetterSyncJob,
  runDealLifecycleSweep,
  runReliableScheduledSync,
} from "@/services/deal-automation.service";
import { dispatchQueuedEmailNotifications } from "@/services/notification-dispatch.service";

const automationActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("LIFECYCLE_SWEEP"),
    freshnessHours: z.coerce.number().int().min(1).max(720).optional(),
  }),
  z.object({
    action: z.literal("DISPATCH_NOTIFICATIONS"),
  }),
  z.object({
    action: z.literal("SCHEDULED_SYNC"),
    syncType: z
      .enum(["INITIAL_FULL", "SCHEDULED_DELTA", "ADMIN_MANUAL"])
      .default("ADMIN_MANUAL"),
    externalCategoryId: z.string().trim().max(120).optional(),
  }),
  z.object({
    action: z.literal("RETRY_FAILED_JOB"),
    jobId: uuidSchema,
  }),
  z.object({
    action: z.literal("DISMISS_FAILED_JOB"),
    jobId: uuidSchema,
    notes: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal("RESOLVE_ALERT"),
    alertId: uuidSchema,
    status: z.enum(["ACKNOWLEDGED", "RESOLVED"]).default("RESOLVED"),
  }),
]);

export async function GET() {
  try {
    await requireAdminApiContext();
    const supabase = await createSupabaseServerClient();
    const data = await getAutomationDashboardData(supabase);
    return noStoreJson({ ok: true, data });
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminApiContext();
    const body = await readJsonBody(request);
    const input = parseWithSchema(
      automationActionSchema,
      body,
      "Invalid admin automation command.",
    );

    const adminDb = createSupabaseAdminClient();

    switch (input.action) {
      case "LIFECYCLE_SWEEP": {
        const result = await runDealLifecycleSweep({
          client: adminDb,
          triggerSource: "ADMIN_MANUAL",
          actorUserId: session.userId,
          overrideFreshnessHours: input.freshnessHours,
        });
        await adminRepository.recordAdminAuditLog(adminDb, {
          actorUserId: session.userId,
          action: "ADMIN_TRIGGERED_LIFECYCLE_SWEEP",
          entityType: "automation_job_runs",
          entityId: result.runId,
          status: "SUCCEEDED",
          payload: result,
        });
        return noStoreJson({ ok: true, result });
      }
      case "DISPATCH_NOTIFICATIONS": {
        const result = await dispatchQueuedEmailNotifications(adminDb);
        return noStoreJson({ ok: true, result });
      }
      case "SCHEDULED_SYNC": {
        const result = await runReliableScheduledSync({
          client: adminDb,
          rawInput: {
            syncType: input.syncType,
            externalCategoryId: input.externalCategoryId,
          },
          triggerSource: "ADMIN_MANUAL",
          actorUserId: session.userId,
        });
        return noStoreJson({ ok: true, result });
      }
      case "RETRY_FAILED_JOB": {
        const result = await retryDeadLetterSyncJob({
          client: adminDb,
          jobId: input.jobId,
          actorUserId: session.userId,
        });
        return noStoreJson({ ok: true, result });
      }
      case "DISMISS_FAILED_JOB": {
        const job = await automationRepository.updateFailedSyncJobStatus(adminDb, {
          jobId: input.jobId,
          status: "DISMISSED",
          resolvedBy: session.userId,
          resolutionNotes: input.notes ?? "Dismissed manually in Admin Automation.",
        });
        return noStoreJson({ ok: true, job });
      }
      case "RESOLVE_ALERT": {
        const alert = await automationRepository.resolveOperationalAlert(adminDb, {
          alertId: input.alertId,
          status: input.status,
          actorUserId: session.userId,
        });
        return noStoreJson({ ok: true, alert });
      }
    }
  } catch (error) {
    return toAuthApiErrorResponse(error);
  }
}
