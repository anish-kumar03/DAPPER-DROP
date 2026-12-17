import "server-only";

import type { Tables } from "@/lib/db/types";
import {
  upsertCategorySchema,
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

export async function upsertCategory(
  client: AppSupabaseClient,
  rawInput: UpsertCategoryInput,
): Promise<CategoryRow> {
  const input = parseWithSchema(
    upsertCategorySchema,
    rawInput,
    "Invalid category payload.",
  );

  const { data, error } = await client
    .from("categories")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
        parent_id: input.parentId ?? null,
        slug: input.slug,
        name: input.name,
        department: input.department,
        description: input.description ?? null,
        icon_name: input.iconName ?? null,
        sort_order: input.sortOrder,
        is_active: input.isActive,
      },
      { onConflict: "slug" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertCategory");
}
