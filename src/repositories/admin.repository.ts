import "server-only";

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
        updated_by: validActorId,
      },
      { onConflict: "section_key" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertHomepageSection");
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

  const { data, error } = await client
    .from("banners")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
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
        created_by: validActorId,
      },
      { onConflict: "slug" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertBanner");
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
      payload: toJsonObject(input.payload),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "recordAdminAuditLog");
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
