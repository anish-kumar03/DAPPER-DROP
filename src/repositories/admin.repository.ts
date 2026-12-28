import "server-only";

import {
  adminDashboardMetricsSchema,
  adminPhase10AnalyticsReportSchema,
  type AdminDashboardMetrics,
  type AdminPhase10AnalyticsReport,
} from "@/features/admin/schemas";
import type { Json, Tables } from "@/lib/db/types";
import {
  createAdminAuditLogSchema,
  upsertBannerSchema,
  upsertHomepageSectionSchema,
  uuidSchema,
  type CreateAdminAuditLogInput,
  type UpsertBannerInput,
  type UpsertHomepageSectionInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type HomepageSectionRow = Tables<"homepage_sections">;
export type BannerRow = Tables<"banners">;
export type AdminAuditLogRow = Tables<"admin_audit_logs">;
export type SyncLogRow = Tables<"sync_logs">;

function toJsonValue(value: unknown): Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === "object") {
    const out: { [key: string]: Json | undefined } = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = toJsonValue(v);
      }
    }
    return out;
  }
  return String(value);
}

function toJsonObject(record: Record<string, unknown>): {
  [key: string]: Json | undefined;
} {
  const out: { [key: string]: Json | undefined } = {};
  for (const [k, v] of Object.entries(record)) {
    if (v !== undefined) {
      out[k] = toJsonValue(v);
    }
  }
  return out;
}

export async function listHomepageSections(
  client: AppSupabaseClient,
): Promise<HomepageSectionRow[]> {
  const { data, error } = await client
    .from("homepage_sections")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listHomepageSections");
  }
  return data ?? [];
}

export async function upsertHomepageSection(
  client: AppSupabaseClient,
  rawInput: UpsertHomepageSectionInput,
  actorUserId?: string,
): Promise<HomepageSectionRow> {
  const input = parseWithSchema(
    upsertHomepageSectionSchema,
    rawInput,
    "Invalid homepage section payload.",
  );
  const validActorId = actorUserId ? parseWithSchema(uuidSchema, actorUserId) : null;

  const { data, error } = await client
    .from("homepage_sections")
    .upsert(
      {
        section_key: input.sectionKey,
        display_order: input.displayOrder,
        is_enabled: input.isEnabled,
        eyebrow: input.eyebrow ?? null,
        title: input.title,
        subtitle: input.subtitle ?? null,
        cta_label: input.ctaLabel ?? null,
        cta_href: input.ctaHref ?? null,
        max_items: input.maxItems,
        starts_at: input.startsAt ?? null,
        ends_at: input.endsAt ?? null,
        ...(input.config ? { config: toJsonObject(input.config) } : {}),
        updated_by: validActorId,
      },
      { onConflict: "section_key" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertHomepageSection");
}

export async function listAllBannersAdmin(
  client: AppSupabaseClient,
): Promise<BannerRow[]> {
  const { data, error } = await client
    .from("banners")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    throw mapDatabaseError(error, "listAllBannersAdmin");
  }
  return data ?? [];
}

export async function upsertBanner(
  client: AppSupabaseClient,
  rawInput: UpsertBannerInput,
  actorUserId?: string,
): Promise<BannerRow> {
  const input = parseWithSchema(
    upsertBannerSchema,
    rawInput,
    "Invalid banner payload.",
  );
  const validActorId = actorUserId ? parseWithSchema(uuidSchema, actorUserId) : null;

  const payload = {
    slug: input.slug,
    title: input.title,
    subtitle: input.subtitle ?? null,
    cta_label: input.ctaLabel ?? null,
    cta_href: input.ctaHref ?? null,
    storage_bucket: input.storageBucket ?? null,
    storage_path: input.storagePath ?? null,
    placement: input.placement,
    publishing_status: input.publishingStatus,
    sort_order: input.sortOrder,
    starts_at: input.startsAt ?? null,
    ends_at: input.endsAt ?? null,
    is_sponsored: input.isSponsored,
    sponsor_name: input.sponsorName ?? null,
    sponsorship_disclosure: input.sponsorshipDisclosure ?? null,
    campaign_code: input.campaignCode ?? null,
    created_by: validActorId,
  };

  if (input.id) {
    const { data, error } = await client
      .from("banners")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertBanner:update");
  }

  const { data, error } = await client
    .from("banners")
    .upsert(payload, { onConflict: "slug" })
    .select("*")
    .single();

  return unwrapData(data, error, "upsertBanner");
}

export async function deleteBanner(
  client: AppSupabaseClient,
  bannerId: string,
): Promise<void> {
  const validId = parseWithSchema(uuidSchema, bannerId);
  const { error } = await client.from("banners").delete().eq("id", validId);
  if (error) {
    throw mapDatabaseError(error, "deleteBanner");
  }
}

export async function recordAdminAuditLog(
  client: AppSupabaseClient,
  rawInput: CreateAdminAuditLogInput,
): Promise<AdminAuditLogRow> {
  const input = parseWithSchema(
    createAdminAuditLogSchema,
    rawInput,
    "Invalid admin audit log payload.",
  );

  const { data, error } = await client
    .from("admin_audit_logs")
    .insert({
      actor_user_id: input.actorUserId ?? null,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      status: input.status,
      payload: toJsonObject(input.payload),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordAdminAuditLog");
}

export async function listAuditLogsAdmin(
  client: AppSupabaseClient,
  options?: {
    action?: string;
    entityType?: string;
    status?: string;
    page?: number;
    limit?: number;
  },
): Promise<{ items: AdminAuditLogRow[]; total: number }> {
  const limit = Math.min(Math.max(options?.limit ?? 25, 1), 100);
  const page = Math.max(options?.page ?? 1, 1);
  const offset = (page - 1) * limit;

  let query = client
    .from("admin_audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options?.action && options.action !== "ALL") {
    query = query.eq("action", options.action);
  }
  if (options?.entityType && options.entityType !== "ALL") {
    query = query.eq("entity_type", options.entityType);
  }
  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }

  const { data, count, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listAuditLogsAdmin");
  }

  return {
    items: data ?? [],
    total: count ?? 0,
  };
}

export async function listRecentSyncLogs(
  client: AppSupabaseClient,
  limit = 20,
): Promise<SyncLogRow[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const { data, error } = await client
    .from("sync_logs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    throw mapDatabaseError(error, "listRecentSyncLogs");
  }
  return data ?? [];
}

export async function getAdminDashboardMetrics(
  client: AppSupabaseClient,
): Promise<AdminDashboardMetrics> {
  const { data, error } = await client.rpc("get_admin_dashboard_metrics");
  if (error) {
    throw mapDatabaseError(error, "getAdminDashboardMetrics");
  }

  return parseWithSchema(
    adminDashboardMetricsSchema,
    data,
    "Invalid dashboard metrics payload returned from database.",
  );
}

export async function getAdminPhase10AnalyticsReport(
  client: AppSupabaseClient,
  daysBack = 30,
): Promise<AdminPhase10AnalyticsReport> {
  const safeDays = Math.min(Math.max(Math.round(daysBack), 1), 365);
  const { data, error } = await client.rpc("get_admin_phase10_analytics_report", {
    days_back: safeDays,
  });
  if (error) {
    throw mapDatabaseError(error, "getAdminPhase10AnalyticsReport");
  }

  return parseWithSchema(
    adminPhase10AnalyticsReportSchema,
    data,
    "Invalid Phase 10 analytics report payload returned from database.",
  );
}
