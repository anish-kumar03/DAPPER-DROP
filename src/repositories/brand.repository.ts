import "server-only";

import type { Tables } from "@/lib/db/types";
import {
  upsertBrandSchema,
  uuidSchema,
  type UpsertBrandInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type BrandRow = Tables<"brands">;

export async function listActiveBrands(
  client: AppSupabaseClient,
  featuredOnly = false,
): Promise<BrandRow[]> {
  let query = client
    .from("brands")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (featuredOnly) {
    query = query.eq("is_featured", true);
  }

  const { data, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listActiveBrands");
  }
  return data ?? [];
}

export async function listAllBrandsAdmin(
  client: AppSupabaseClient,
): Promise<BrandRow[]> {
  const { data, error } = await client
    .from("brands")
    .select("*")
    .order("is_featured", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listAllBrandsAdmin");
  }
  return data ?? [];
}

export async function getBrandBySlug(
  client: AppSupabaseClient,
  slug: string,
): Promise<BrandRow | null> {
  const { data, error } = await client
    .from("brands")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getBrandBySlug");
  }
  return data;
}

export async function getBrandById(
  client: AppSupabaseClient,
  brandId: string,
): Promise<BrandRow | null> {
  const validId = parseWithSchema(uuidSchema, brandId);
  const { data, error } = await client
    .from("brands")
    .select("*")
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getBrandById");
  }
  return data;
}

export async function upsertBrand(
  client: AppSupabaseClient,
  rawInput: UpsertBrandInput,
): Promise<BrandRow> {
  const input = parseWithSchema(upsertBrandSchema, rawInput, "Invalid brand payload.");

  const payload = {
    slug: input.slug,
    name: input.name,
    description: input.description ?? null,
    logo_storage_path: input.logoStoragePath ?? null,
    website_url: input.websiteUrl ?? null,
    is_featured: input.isFeatured,
    is_active: input.isActive,
  };

  if (input.id) {
    const { data, error } = await client
      .from("brands")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertBrand:update");
  }

  const { data, error } = await client
    .from("brands")
    .upsert(payload, { onConflict: "slug" })
    .select("*")
    .single();

  return unwrapData(data, error, "upsertBrand");
}
