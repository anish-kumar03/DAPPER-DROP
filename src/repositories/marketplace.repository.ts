import "server-only";

import type { Json, Tables } from "@/lib/db/types";
import {
  upsertMarketplaceSchema,
  uuidSchema,
  type UpsertMarketplaceInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type MarketplaceRow = Tables<"marketplaces">;
export type ExternalIdentifierRow = Tables<"external_product_identifiers">;
export type MarketplaceCategoryRow = Tables<"marketplace_categories">;
export type SyncLogRow = Tables<"sync_logs">;

export type SyncJobType =
  | "CATEGORY_FEED"
  | "DELTA_FEED"
  | "OFFERS_FEED"
  | "DOTD_FEED"
  | "KEYWORD_SEARCH"
  | "PRODUCT_LOOKUP"
  | "FULL_FEED"
  | "MOCK_DEMO";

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

export async function listActiveMarketplaces(
  client: AppSupabaseClient,
): Promise<MarketplaceRow[]> {
  const { data, error } = await client
    .from("marketplaces")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listActiveMarketplaces");
  }
  return data ?? [];
}

export async function getMarketplaceByCode(
  client: AppSupabaseClient,
  code: string,
): Promise<MarketplaceRow | null> {
  const { data, error } = await client
    .from("marketplaces")
    .select("*")
    .eq("code", code)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getMarketplaceByCode");
  }
  return data;
}

export async function upsertMarketplace(
  client: AppSupabaseClient,
  rawInput: UpsertMarketplaceInput,
): Promise<MarketplaceRow> {
  const input = parseWithSchema(
    upsertMarketplaceSchema,
    rawInput,
    "Invalid marketplace payload.",
  );

  const { data, error } = await client
    .from("marketplaces")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
        code: input.code,
        name: input.name,
        base_url: input.baseUrl,
        affiliate_program_name: input.affiliateProgramName ?? null,
        allowed_redirect_hosts: input.allowedRedirectHosts,
        is_active: input.isActive,
        sync_enabled: input.syncEnabled,
      },
      { onConflict: "code" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertMarketplace");
}

export async function resolveExternalIdentifier(
  client: AppSupabaseClient,
  marketplaceId: string,
  externalProductId: string,
): Promise<ExternalIdentifierRow | null> {
  const validMarketplaceId = parseWithSchema(uuidSchema, marketplaceId);
  const { data, error } = await client
    .from("external_product_identifiers")
    .select("*")
    .eq("marketplace_id", validMarketplaceId)
    .eq("external_product_id", externalProductId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "resolveExternalIdentifier");
  }
  return data;
}

export async function upsertExternalIdentifier(
  client: AppSupabaseClient,
  params: {
    productId: string;
    marketplaceId: string;
    externalProductId: string;
    externalSku?: string | null;
    canonicalUrl?: string | null;
  },
): Promise<ExternalIdentifierRow> {
  const { data, error } = await client
    .from("external_product_identifiers")
    .upsert(
      {
        product_id: parseWithSchema(uuidSchema, params.productId),
        marketplace_id: parseWithSchema(uuidSchema, params.marketplaceId),
        external_product_id: params.externalProductId.trim(),
        external_sku: params.externalSku ?? null,
        canonical_url: params.canonicalUrl ?? null,
      },
      { onConflict: "marketplace_id,external_product_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertExternalIdentifier");
}

export async function listMarketplaceCategories(
  client: AppSupabaseClient,
  marketplaceId: string,
): Promise<MarketplaceCategoryRow[]> {
  const validId = parseWithSchema(uuidSchema, marketplaceId);
  const { data, error } = await client
    .from("marketplace_categories")
    .select("*")
    .eq("marketplace_id", validId)
    .order("external_category_name", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listMarketplaceCategories");
  }
  return data ?? [];
}

export async function upsertMarketplaceCategory(
  client: AppSupabaseClient,
  params: {
    marketplaceId: string;
    externalCategoryId: string;
    externalCategoryName: string;
    categoryId?: string | null;
    feedEndpoint?: string | null;
    isActive?: boolean;
  },
): Promise<MarketplaceCategoryRow> {
  const { data, error } = await client
    .from("marketplace_categories")
    .upsert(
      {
        marketplace_id: parseWithSchema(uuidSchema, params.marketplaceId),
        external_category_id: params.externalCategoryId.trim(),
        external_category_name: params.externalCategoryName.trim(),
        category_id: params.categoryId
          ? parseWithSchema(uuidSchema, params.categoryId)
          : null,
        feed_endpoint: params.feedEndpoint ?? null,
        is_active: params.isActive ?? true,
      },
      { onConflict: "marketplace_id,external_category_id" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertMarketplaceCategory");
}

export async function createSyncLog(
  client: AppSupabaseClient,
  params: {
    marketplaceId: string;
    jobName: string;
    syncType: SyncJobType;
    metadata?: Record<string, unknown>;
  },
): Promise<SyncLogRow> {
  const { data, error } = await client
    .from("sync_logs")
    .insert({
      marketplace_id: parseWithSchema(uuidSchema, params.marketplaceId),
      job_name: params.jobName,
      sync_type: params.syncType,
      status: "STARTED",
      records_processed: 0,
      records_created: 0,
      records_updated: 0,
      records_rejected: 0,
      metadata: toJsonObject(params.metadata ?? {}),
    })
    .select("*")
    .single();

  return unwrapData(data, error, "createSyncLog");
}

export async function completeSyncLog(
  client: AppSupabaseClient,
  params: {
    syncLogId: string;
    status: "SUCCEEDED" | "PARTIAL" | "FAILED";
    recordsProcessed: number;
    recordsCreated: number;
    recordsUpdated: number;
    recordsRejected: number;
    errorSummary?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<SyncLogRow> {
  const validId = parseWithSchema(uuidSchema, params.syncLogId);
  const { data, error } = await client
    .from("sync_logs")
    .update({
      status: params.status,
      records_processed: Math.max(0, params.recordsProcessed),
      records_created: Math.max(0, params.recordsCreated),
      records_updated: Math.max(0, params.recordsUpdated),
      records_rejected: Math.max(0, params.recordsRejected),
      error_summary: params.errorSummary?.slice(0, 1000) ?? null,
      ...(params.metadata ? { metadata: toJsonObject(params.metadata) } : {}),
      finished_at: new Date().toISOString(),
    })
    .eq("id", validId)
    .select("*")
    .single();

  return unwrapData(data, error, "completeSyncLog");
}

export async function listSyncLogsForMarketplace(
  client: AppSupabaseClient,
  marketplaceId: string,
  limit = 20,
): Promise<SyncLogRow[]> {
  const validId = parseWithSchema(uuidSchema, marketplaceId);
  const { data, error } = await client
    .from("sync_logs")
    .select("*")
    .eq("marketplace_id", validId)
    .order("started_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (error) {
    throw mapDatabaseError(error, "listSyncLogsForMarketplace");
  }
  return data ?? [];
}
