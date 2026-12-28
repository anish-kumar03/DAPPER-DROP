import "server-only";

import { resolveStoragePublicUrl } from "@/features/admin/utils/formatters";
import type {
  EditorialArticleView,
  EditorialCategoryItem,
  EditorialRelatedProductCard,
} from "@/features/editorial/data/starter-guides";
import type { Tables } from "@/lib/db/types";
import {
  upsertArticleSchema,
  upsertEditorialCategorySchema,
  uuidSchema,
  type UpsertArticleInput,
  type UpsertEditorialCategoryInput,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  mapDatabaseError,
  unwrapData,
  type AppSupabaseClient,
} from "@/repositories/repository-utils";
import type { StorefrontDepartment } from "@/types/domain";
import { NotFoundError } from "@/utils/errors";

export type ArticleRow = Tables<"articles">;
export type ArticleCategoryRow = Tables<"article_categories">;

export interface AdminArticleDetailed extends ArticleRow {
  category: ArticleCategoryRow | null;
  relatedProducts: {
    productId: string;
    slug: string;
    title: string;
    sortOrder: number;
    editorNote: string | null;
  }[];
}

function normalizeDept(val: string | null): StorefrontDepartment | null {
  if (
    val === "clothing" ||
    val === "shoes" ||
    val === "accessories" ||
    val === "grooming"
  ) {
    return val;
  }
  return null;
}

function resolveCoverUrl(
  row: Pick<
    ArticleRow,
    "external_cover_url" | "cover_storage_bucket" | "cover_storage_path"
  >,
  supabaseUrl?: string,
): string | null {
  if (row.external_cover_url) {
    return row.external_cover_url;
  }
  return resolveStoragePublicUrl(
    supabaseUrl,
    row.cover_storage_bucket,
    row.cover_storage_path,
  );
}

export async function listArticleCategoriesDb(
  client: AppSupabaseClient,
): Promise<EditorialCategoryItem[]> {
  const { data, error } = await client
    .from("article_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw mapDatabaseError(error, "listArticleCategoriesDb");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: row.sort_order,
  }));
}

export async function upsertArticleCategoryDb(
  client: AppSupabaseClient,
  rawInput: UpsertEditorialCategoryInput,
): Promise<ArticleCategoryRow> {
  const input = parseWithSchema(
    upsertEditorialCategorySchema,
    rawInput,
    "Invalid editorial category payload.",
  );

  if (input.id) {
    const { data, error } = await client
      .from("article_categories")
      .update({
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
        sort_order: input.sortOrder,
      })
      .eq("id", input.id)
      .select("*")
      .single();
    return unwrapData(data, error, "upsertArticleCategoryDb:update");
  }

  const { data, error } = await client
    .from("article_categories")
    .upsert(
      {
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
        sort_order: input.sortOrder,
      },
      { onConflict: "slug" },
    )
    .select("*")
    .single();
  return unwrapData(data, error, "upsertArticleCategoryDb:upsert");
}

function isArticleCurrentlyLive(
  row: Pick<ArticleRow, "publishing_status" | "published_at" | "scheduled_for">,
  nowMs: number,
): boolean {
  if (row.publishing_status !== "PUBLISHED") {
    return false;
  }
  if (row.published_at) {
    const pubMs = Date.parse(row.published_at);
    if (Number.isFinite(pubMs) && pubMs > nowMs) {
      return false;
    }
  }
  if (row.scheduled_for) {
    const schedMs = Date.parse(row.scheduled_for);
    if (Number.isFinite(schedMs) && schedMs > nowMs) {
      return false;
    }
  }
  return true;
}

export async function listPublishedArticlesDb(
  client: AppSupabaseClient,
  options?: {
    categorySlug?: string;
    department?: StorefrontDepartment;
    limit?: number;
  },
  supabaseUrl?: string,
): Promise<EditorialArticleView[]> {
  const limit = Math.min(Math.max(options?.limit ?? 40, 1), 100);
  const { data, error } = await client
    .from("articles")
    .select(
      `
      *,
      category:article_categories ( id, slug, name )
    `,
    )
    .eq("publishing_status", "PUBLISHED")
    .order("is_featured", { ascending: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw mapDatabaseError(error, "listPublishedArticlesDb");
  }

  const nowMs = Date.now();
  return (data ?? [])
    .filter((row) => isArticleCurrentlyLive(row, nowMs))
    .filter(
      (row) => !options?.categorySlug || row.category?.slug === options.categorySlug,
    )
    .filter(
      (row) => !options?.department || row.related_department === options.department,
    )
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      bodyMarkdown: row.body_markdown,
      categorySlug: row.category?.slug ?? null,
      categoryName: row.category?.name ?? null,
      coverImageUrl: resolveCoverUrl(row, supabaseUrl),
      coverImageAlt: row.cover_image_alt ?? row.title,
      authorName: row.author_name,
      authorRole: row.author_role,
      authorBio: row.author_bio,
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
      canonicalUrl: row.canonical_url,
      readingTimeMinutes: row.reading_time_minutes,
      relatedDepartment: normalizeDept(row.related_department),
      isFeatured: row.is_featured,
      isSponsored: row.is_sponsored,
      sponsorName: row.sponsor_name,
      sponsorshipDisclosure: row.sponsorship_disclosure,
      publishedAt: row.published_at ?? row.created_at,
      updatedAt: row.updated_at,
      relatedProducts: [],
      isPreviewStarter: false,
    }));
}

export async function getPublishedArticleBySlugDb(
  client: AppSupabaseClient,
  rawSlug: string,
  supabaseUrl?: string,
): Promise<EditorialArticleView | null> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug) {
    return null;
  }

  const { data: article, error } = await client
    .from("articles")
    .select(
      `
      *,
      category:article_categories ( id, slug, name )
    `,
    )
    .eq("slug", cleanSlug)
    .eq("publishing_status", "PUBLISHED")
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "getPublishedArticleBySlugDb");
  }
  if (!article || !isArticleCurrentlyLive(article, Date.now())) {
    return null;
  }

  const { data: relatedRows, error: relatedError } = await client
    .from("article_related_products")
    .select(
      `
      sort_order,
      editor_note,
      product:products!inner (
        id,
        slug,
        title,
        publishing_status,
        is_demo,
        brand:brands!products_brand_id_fkey ( name ),
        category:categories!products_category_id_fkey ( name, department )
      )
    `,
    )
    .eq("article_id", article.id)
    .eq("product.publishing_status", "PUBLISHED")
    .eq("product.is_demo", false)
    .order("sort_order", { ascending: true });

  if (relatedError) {
    throw mapDatabaseError(relatedError, "getPublishedArticleBySlugDb.relatedProducts");
  }

  const productIds = (relatedRows ?? []).map((r) => r.product.id);
  const [imagesRes, offersRes] =
    productIds.length > 0
      ? await Promise.all([
          client
            .from("product_images")
            .select("product_id, external_url, storage_bucket, storage_path")
            .in("product_id", productIds)
            .order("is_primary", { ascending: false })
            .order("sort_order", { ascending: true }),
          client
            .from("product_offers")
            .select(
              `
              id,
              product_id,
              selling_price,
              mrp,
              discount_percent,
              deal_status,
              is_active,
              marketplace:marketplaces ( name )
            `,
            )
            .in("product_id", productIds)
            .eq("is_active", true)
            .eq("is_demo", false)
            .in("deal_status", ["ACTIVE", "NEEDS_VERIFICATION"])
            .order("selling_price", { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }];

  const relatedProducts: EditorialRelatedProductCard[] = (relatedRows ?? []).map(
    (row) => {
      const prod = row.product;
      const img = (imagesRes.data ?? []).find((i) => i.product_id === prod.id);
      const offer = (offersRes.data ?? []).find((o) => o.product_id === prod.id);
      const imageUrl =
        img?.external_url ??
        resolveStoragePublicUrl(supabaseUrl, img?.storage_bucket, img?.storage_path);
      const dept = normalizeDept(prod.category?.department ?? null) ?? "clothing";

      return {
        productId: prod.id,
        slug: prod.slug,
        title: prod.title,
        brand: prod.brand?.name ?? "Verified Brand",
        categoryName: prod.category?.name ?? "Catalog",
        department: dept,
        editorNote: row.editor_note,
        imageUrl,
        primaryOfferId: offer?.id ?? null,
        salePriceMinor: offer ? Math.round(offer.selling_price * 100) : null,
        originalPriceMinor: offer?.mrp ? Math.round(offer.mrp * 100) : null,
        discountPercent: offer?.discount_percent ?? null,
        marketplaceName: offer?.marketplace?.name ?? null,
      };
    },
  );

  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    bodyMarkdown: article.body_markdown,
    categorySlug: article.category?.slug ?? null,
    categoryName: article.category?.name ?? null,
    coverImageUrl: resolveCoverUrl(article, supabaseUrl),
    coverImageAlt: article.cover_image_alt ?? article.title,
    authorName: article.author_name,
    authorRole: article.author_role,
    authorBio: article.author_bio,
    seoTitle: article.seo_title,
    seoDescription: article.seo_description,
    canonicalUrl: article.canonical_url,
    readingTimeMinutes: article.reading_time_minutes,
    relatedDepartment: normalizeDept(article.related_department),
    isFeatured: article.is_featured,
    isSponsored: article.is_sponsored,
    sponsorName: article.sponsor_name,
    sponsorshipDisclosure: article.sponsorship_disclosure,
    publishedAt: article.published_at ?? article.created_at,
    updatedAt: article.updated_at,
    relatedProducts,
    isPreviewStarter: false,
  };
}

export async function listAdminArticlesDb(
  client: AppSupabaseClient,
): Promise<AdminArticleDetailed[]> {
  const { data, error } = await client
    .from("articles")
    .select(
      `
      *,
      category:article_categories ( * )
    `,
    )
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) {
    throw mapDatabaseError(error, "listAdminArticlesDb");
  }

  const articles = data ?? [];
  const ids = articles.map((a) => a.id);
  const relatedRes =
    ids.length > 0
      ? await client
          .from("article_related_products")
          .select(
            `
            article_id,
            product_id,
            sort_order,
            editor_note,
            product:products!article_related_products_product_id_fkey ( id, slug, title )
          `,
          )
          .in("article_id", ids)
          .order("sort_order", { ascending: true })
      : { data: [], error: null };

  if (relatedRes.error) {
    throw mapDatabaseError(relatedRes.error, "listAdminArticlesDb.relatedProducts");
  }

  return articles.map((article) => ({
    ...article,
    category: article.category ?? null,
    relatedProducts: (relatedRes.data ?? [])
      .filter((r) => r.article_id === article.id && r.product)
      .map((r) => ({
        productId: r.product_id,
        slug: r.product!.slug,
        title: r.product!.title,
        sortOrder: r.sort_order,
        editorNote: r.editor_note,
      })),
  }));
}

export async function getAdminArticleByIdDb(
  client: AppSupabaseClient,
  articleId: string,
): Promise<AdminArticleDetailed | null> {
  const validId = parseWithSchema(uuidSchema, articleId);
  const list = await listAdminArticlesDb(client);
  return list.find((a) => a.id === validId) ?? null;
}

export async function upsertArticleDb(
  client: AppSupabaseClient,
  actorUserId: string,
  rawInput: UpsertArticleInput,
): Promise<AdminArticleDetailed> {
  const input = parseWithSchema(
    upsertArticleSchema,
    rawInput,
    "Invalid editorial article payload.",
  );
  const validActorId = parseWithSchema(uuidSchema, actorUserId);

  const nowIso = new Date().toISOString();
  const effectivePublishedAt =
    input.publishingStatus === "PUBLISHED"
      ? (input.publishedAt ?? input.scheduledFor ?? nowIso)
      : (input.publishedAt ?? null);

  const payload = {
    slug: input.slug,
    title: input.title,
    excerpt: input.excerpt ?? null,
    body_markdown: input.bodyMarkdown,
    article_category_id: input.articleCategoryId ?? null,
    cover_storage_bucket: input.coverStorageBucket ?? null,
    cover_storage_path: input.coverStoragePath ?? null,
    cover_image_alt: input.coverImageAlt ?? null,
    external_cover_url: input.externalCoverUrl ?? null,
    author_id: validActorId,
    author_name: input.authorName,
    author_role: input.authorRole ?? null,
    author_bio: input.authorBio ?? null,
    seo_title: input.seoTitle ?? null,
    seo_description: input.seoDescription ?? null,
    canonical_url: input.canonicalUrl ?? null,
    reading_time_minutes: input.readingTimeMinutes,
    related_department: input.relatedDepartment ?? null,
    is_featured: input.isFeatured,
    is_sponsored: input.isSponsored,
    sponsor_name: input.sponsorName ?? null,
    sponsorship_disclosure: input.sponsorshipDisclosure ?? null,
    publishing_status: input.publishingStatus,
    published_at: effectivePublishedAt,
    scheduled_for: input.scheduledFor ?? null,
  };

  let articleId: string;
  if (input.id) {
    const { data, error } = await client
      .from("articles")
      .update(payload)
      .eq("id", input.id)
      .select("id")
      .single();
    articleId = unwrapData(data, error, "upsertArticleDb:update").id;
  } else {
    const { data, error } = await client
      .from("articles")
      .insert(payload)
      .select("id")
      .single();
    articleId = unwrapData(data, error, "upsertArticleDb:insert").id;
  }

  await client.from("article_related_products").delete().eq("article_id", articleId);

  if (input.relatedProducts.length > 0) {
    const deduped = new Map<string, { sortOrder: number; editorNote: string | null }>();
    input.relatedProducts.forEach((item, index) => {
      if (!deduped.has(item.productId)) {
        deduped.set(item.productId, {
          sortOrder: item.sortOrder ?? index,
          editorNote: item.editorNote ?? null,
        });
      }
    });

    const rows = Array.from(deduped.entries()).map(([productId, meta]) => ({
      article_id: articleId,
      product_id: productId,
      sort_order: meta.sortOrder,
      editor_note: meta.editorNote,
    }));

    const { error: relErr } = await client
      .from("article_related_products")
      .insert(rows);
    if (relErr) {
      throw mapDatabaseError(relErr, "upsertArticleDb:relatedProducts");
    }
  }

  const reloaded = await getAdminArticleByIdDb(client, articleId);
  if (!reloaded) {
    throw new NotFoundError("Saved editorial article could not be loaded.");
  }
  return reloaded;
}

export async function deleteArticleDb(
  client: AppSupabaseClient,
  articleId: string,
): Promise<void> {
  const validId = parseWithSchema(uuidSchema, articleId);
  const { error } = await client.from("articles").delete().eq("id", validId);
  if (error) {
    throw mapDatabaseError(error, "deleteArticleDb");
  }
}
