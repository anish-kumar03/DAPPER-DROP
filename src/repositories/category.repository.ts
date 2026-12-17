import "server-only";

import type { Tables } from "@/lib/db/types";
import {
  upsertCategorySchema,
  uuidSchema,
  type UpsertCategoryInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type CategoryRow = Tables<"categories">;

export async function listActiveCategories(
  client: AppSupabaseClient,
  department?: string,
): Promise<CategoryRow[]> {
  let query = client
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (department) {
    query = query.eq("department", department);
  }

  const { data, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listActiveCategories");
  }
  return data ?? [];
}

export async function listAllCategoriesAdmin(
  client: AppSupabaseClient,
): Promise<CategoryRow[]> {
  const { data, error } = await client
    .from("categories")
    .select("*")
    .order("department", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listAllCategoriesAdmin");
  }
  return data ?? [];
}

export async function getCategoryBySlug(
  client: AppSupabaseClient,
  slug: string,
): Promise<CategoryRow | null> {
  const { data, error } = await client
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getCategoryBySlug");
  }
  return data;
}

export async function getCategoryById(
  client: AppSupabaseClient,
  categoryId: string,
): Promise<CategoryRow | null> {
  const validId = parseWithSchema(uuidSchema, categoryId);
  const { data, error } = await client
    .from("categories")
    .select("*")
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getCategoryById");
  }
  return data;
}

export async function upsertCategory(
  client: AppSupabaseClient,
  rawInput: UpsertCategoryInput,
): Promise<CategoryRow> {
  const input = parseWithSchema(
    upsertCategorySchema,
    rawInput,
    "Invalid category payload.",
  );

  const payload = {
    parent_id: input.parentId ?? null,
    slug: input.slug,
    name: input.name,
    department: input.department,
    description: input.description ?? null,
    icon_name: input.iconName ?? null,
    artwork_storage_bucket: input.artworkStorageBucket ?? null,
    artwork_storage_path: input.artworkStoragePath ?? null,
    sort_order: input.sortOrder,
    is_active: input.isActive,
  };

  if (input.id) {
    const { data, error } = await client
      .from("categories")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertCategory:update");
  }

  const { data, error } = await client
    .from("categories")
    .upsert(payload, { onConflict: "slug" })
    .select("*")
    .single();

  return unwrapData(data, error, "upsertCategory");
}

export async function deleteCategory(
  client: AppSupabaseClient,
  categoryId: string,
): Promise<void> {
  const validId = parseWithSchema(uuidSchema, categoryId);
  const { error } = await client.from("categories").delete().eq("id", validId);
  if (error) {
    throw mapDatabaseError(error, "deleteCategory");
  }
}
