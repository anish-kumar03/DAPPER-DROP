import "server-only";

import {
  adminProductFilterSchema,
  type AdminProductFilterInput,
  type ProductImageInput,
  type ProductVariantInput,
} from "@/features/admin/schemas";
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

export interface AdminProductDetailed extends ProductRow {
  brand: { id: string; slug: string; name: string } | null;
  category: { id: string; slug: string; name: string; department: string } | null;
  offers: Tables<"product_offers">[];
  variants: Tables<"product_variants">[];
  images: Tables<"product_images">[];
  tags: Tables<"product_tags">[];
}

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
    .eq("is_demo", false)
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

  const nowIso = new Date().toISOString();
  const payload = {
    slug: input.slug,
    title: input.title,
    description: input.description ?? null,
    brand_id: input.brandId,
    category_id: input.categoryId,
    product_type: input.productType,
    publishing_status: input.publishingStatus,
    featured_status: input.featuredStatus,
    ownership_owner:
      input.productType === "OWNED" ? (input.ownershipOwner ?? null) : null,
    internal_sku: input.productType === "OWNED" ? (input.internalSku ?? null) : null,
    owned_inventory_quantity:
      input.productType === "OWNED" ? (input.ownedInventoryQuantity ?? null) : null,
    ...(input.editorialLabels !== undefined
      ? { editorial_labels: input.editorialLabels }
      : {}),
    is_demo: input.isDemo,
    ...(input.publishingStatus === "PUBLISHED"
      ? { published_at: nowIso, archived_at: null }
      : {}),
    ...(input.publishingStatus === "ARCHIVED" ? { archived_at: nowIso } : {}),
  };

  if (input.id) {
    const { data, error } = await client
      .from("products")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertProduct:update");
  }

  const { data, error } = await client
    .from("products")
    .upsert(payload, { onConflict: "slug" })
    .select("*")
    .single();

  return unwrapData(data, error, "upsertProduct");
}

export async function listAdminProducts(
  client: AppSupabaseClient,
  rawFilter: Partial<AdminProductFilterInput>,
): Promise<{ items: AdminProductDetailed[]; total: number }> {
  const filter = parseWithSchema(adminProductFilterSchema, rawFilter);
  const offset = (filter.page - 1) * filter.limit;

  let query = client
    .from("products")
    .select(
      `
      *,
      brand:brands(id, slug, name),
      category:categories!products_category_id_fkey(id, slug, name, department),
      offers:product_offers(*),
      variants:product_variants(*),
      images:product_images(*),
      tags:product_tags(*)
    `,
      { count: "exact" },
    )
    .order("updated_at", { ascending: false })
    .range(offset, offset + filter.limit - 1);

  if (filter.q) {
    const sanitizedTerm = filter.q.replace(/[%_]/g, "");
    if (sanitizedTerm.length > 0) {
      query = query.or(
        `title.ilike.%${sanitizedTerm}%,slug.ilike.%${sanitizedTerm}%,internal_sku.ilike.%${sanitizedTerm}%`,
      );
    }
  }

  if (filter.productType !== "ALL") {
    query = query.eq("product_type", filter.productType);
  }
  if (filter.publishingStatus !== "ALL") {
    query = query.eq("publishing_status", filter.publishingStatus);
  }
  if (filter.featuredStatus !== "ALL") {
    query = query.eq("featured_status", filter.featuredStatus);
  }

  const { data, count, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "listAdminProducts");
  }

  return {
    items: data ?? [],
    total: count ?? 0,
  };
}

export async function getAdminProductById(
  client: AppSupabaseClient,
  productId: string,
): Promise<AdminProductDetailed | null> {
  const validId = parseWithSchema(uuidSchema, productId);
  const { data, error } = await client
    .from("products")
    .select(
      `
      *,
      brand:brands(id, slug, name),
      category:categories!products_category_id_fkey(id, slug, name, department),
      offers:product_offers(*),
      variants:product_variants(*),
      images:product_images(*),
      tags:product_tags(*)
    `,
    )
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getAdminProductById");
  }
  return data;
}

export async function findDuplicateProductConflicts(
  client: AppSupabaseClient,
  params: {
    slug: string;
    internalSku?: string | null;
    marketplaceId?: string | null;
    externalProductId?: string | null;
    excludeProductId?: string;
  },
): Promise<{ field: string; message: string }[]> {
  const conflicts: { field: string; message: string }[] = [];

  let slugQuery = client.from("products").select("id").eq("slug", params.slug);
  if (params.excludeProductId) {
    slugQuery = slugQuery.neq("id", params.excludeProductId);
  }
  const slugRes = await slugQuery.maybeSingle();
  if (slugRes.data) {
    conflicts.push({
      field: "slug",
      message: `Another product already uses slug "${params.slug}".`,
    });
  }

  if (params.internalSku) {
    let skuQuery = client
      .from("products")
      .select("id")
      .eq("internal_sku", params.internalSku);
    if (params.excludeProductId) {
      skuQuery = skuQuery.neq("id", params.excludeProductId);
    }
    const skuRes = await skuQuery.maybeSingle();
    if (skuRes.data) {
      conflicts.push({
        field: "internalSku",
        message: `Internal SKU "${params.internalSku}" is already assigned to another product.`,
      });
    }
  }

  if (params.marketplaceId && params.externalProductId) {
    let offerQuery = client
      .from("product_offers")
      .select("id, product_id")
      .eq("marketplace_id", params.marketplaceId)
      .eq("external_product_id", params.externalProductId);
    if (params.excludeProductId) {
      offerQuery = offerQuery.neq("product_id", params.excludeProductId);
    }
    const offerRes = await offerQuery.maybeSingle();
    if (offerRes.data) {
      conflicts.push({
        field: "offer.externalProductId",
        message: `External product ID "${params.externalProductId}" already exists for that retailer.`,
      });
    }
  }

  return conflicts;
}

export async function replaceProductChildRecords(
  client: AppSupabaseClient,
  productId: string,
  params: {
    categoryId: string;
    tags: readonly string[];
    variants: readonly ProductVariantInput[];
    images: readonly ProductImageInput[];
  },
): Promise<void> {
  const validId = parseWithSchema(uuidSchema, productId);
  const validCategoryId = parseWithSchema(uuidSchema, params.categoryId);

  // Sync primary category mapping cleanly
  const catErr = (
    await client.from("product_categories").upsert(
      {
        product_id: validId,
        category_id: validCategoryId,
        is_primary: true,
      },
      { onConflict: "product_id,category_id" },
    )
  ).error;
  if (catErr) {
    throw mapDatabaseError(catErr, "replaceProductChildRecords:categories");
  }

  // Replace tags cleanly
  const delTags = await client.from("product_tags").delete().eq("product_id", validId);
  if (delTags.error) {
    throw mapDatabaseError(delTags.error, "replaceProductChildRecords:deleteTags");
  }
  const uniqueTags = Array.from(new Set(params.tags));
  if (uniqueTags.length > 0) {
    const insTags = await client.from("product_tags").insert(
      uniqueTags.map((tag) => ({
        product_id: validId,
        tag,
      })),
    );
    if (insTags.error) {
      throw mapDatabaseError(insTags.error, "replaceProductChildRecords:insertTags");
    }
  }

  // Replace variants cleanly
  const delVars = await client
    .from("product_variants")
    .delete()
    .eq("product_id", validId);
  if (delVars.error) {
    throw mapDatabaseError(delVars.error, "replaceProductChildRecords:deleteVariants");
  }
  if (params.variants.length > 0) {
    const insVars = await client.from("product_variants").insert(
      params.variants.map((variant) => ({
        product_id: validId,
        sku: variant.sku,
        variant_label: variant.variantLabel,
        size_code: variant.sizeCode ?? null,
        color_name: variant.colorName ?? null,
        color_hex: variant.colorHex ?? null,
        inventory_quantity: variant.inventoryQuantity ?? null,
      })),
    );
    if (insVars.error) {
      throw mapDatabaseError(
        insVars.error,
        "replaceProductChildRecords:insertVariants",
      );
    }
  }

  // Replace images cleanly
  const delImgs = await client
    .from("product_images")
    .delete()
    .eq("product_id", validId);
  if (delImgs.error) {
    throw mapDatabaseError(delImgs.error, "replaceProductChildRecords:deleteImages");
  }
  if (params.images.length > 0) {
    const insImgs = await client.from("product_images").insert(
      params.images.map((image, idx) => ({
        product_id: validId,
        storage_bucket: image.storageBucket ?? null,
        storage_path: image.storagePath ?? null,
        external_url: image.externalUrl ?? null,
        alt_text: image.altText,
        sort_order: image.sortOrder ?? idx,
        is_primary: idx === 0 ? true : image.isPrimary,
        image_source: image.imageSource,
      })),
    );
    if (insImgs.error) {
      throw mapDatabaseError(insImgs.error, "replaceProductChildRecords:insertImages");
    }
  }
}

export async function deleteProduct(
  client: AppSupabaseClient,
  productId: string,
): Promise<void> {
  const validId = parseWithSchema(uuidSchema, productId);
  const { error } = await client.from("products").delete().eq("id", validId);
  if (error) {
    throw mapDatabaseError(error, "deleteProduct");
  }
}
