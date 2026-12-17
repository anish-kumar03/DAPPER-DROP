import "server-only";

import type { Tables } from "@/lib/db/types";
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
