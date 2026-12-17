import "server-only";

import type { Enums, Tables } from "@/lib/db/types";
import {
  upsertProductSchema,
  uuidSchema,
  type UpsertProductInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";

export type ProductRow = Tables<"products">;
export type PublishingStatus = Enums<"publishing_status">;

export async function listPublishedProducts(
  client: AppSupabaseClient,
  options?: {
    categoryId?: string;
    brandId?: string;
    limit?: number;
    offset?: number;
  },
): Promise<ProductRow[]> {
  const limit = Math.min(Math.max(options?.limit ?? 24, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);

  let query = client
    .from("products")
    .select("*")
    .eq("publishing_status", "PUBLISHED")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options?.categoryId) {
    const categoryId = parseWithSchema(uuidSchema, options.categoryId);
    query = query.eq("category_id", categoryId);
  }
  if (options?.brandId) {
    const brandId = parseWithSchema(uuidSchema, options.brandId);
    query = query.eq("brand_id", brandId);
  }

  const { data, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listPublishedProducts");
  }
  return data ?? [];
}

export async function getProductBySlug(
  client: AppSupabaseClient,
  slug: string,
): Promise<ProductRow | null> {
  const { data, error } = await client
    .from("products")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getProductBySlug");
  }
  return data;
}

export async function searchPublishedProducts(
  client: AppSupabaseClient,
  params: {
    queryText: string;
    departmentSlug?: string;
    categorySlug?: string;
    maxPrice?: number;
    minDiscount?: number;
    limit?: number;
    offset?: number;
  },
) {
  const { data, error } = await client.rpc("search_published_products", {
    search_query: params.queryText,
    department_slug: params.departmentSlug,
    category_slug: params.categorySlug,
    max_price: params.maxPrice,
    min_discount: params.minDiscount,
    result_limit: params.limit ?? 24,
    result_offset: params.offset ?? 0,
  });

  if (error) {
    throw mapDatabaseError(error, "searchPublishedProducts");
  }
  return data ?? [];
}

export async function upsertProduct(
  client: AppSupabaseClient,
  rawInput: UpsertProductInput,
): Promise<ProductRow> {
  const input = parseWithSchema(
    upsertProductSchema,
    rawInput,
    "Invalid product write payload.",
  );

  const { data, error } = await client
    .from("products")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
        slug: input.slug,
        title: input.title,
        description: input.description ?? null,
        brand_id: input.brandId,
        category_id: input.categoryId,
        product_type: input.productType,
        publishing_status: input.publishingStatus,
        featured_status: input.featuredStatus,
      },
      { onConflict: "slug" },
    )
    .select("*")
    .single();

  return unwrapData(data, error, "upsertProduct");
}
