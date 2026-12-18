import "server-only";

import { z } from "zod";
import { getRuntimeSupabasePublicConfig } from "@/config/env.server";
import {
  STARTER_EDITORIAL_CATEGORIES,
  STARTER_EDITORIAL_GUIDES,
  type EditorialArticleView,
  type EditorialCategoryItem,
} from "@/features/editorial/data/starter-guides";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/db/supabase-server";
import {
  upsertArticleSchema,
  upsertEditorialCategorySchema,
  uuidSchema,
} from "@/lib/validation/database.schema";
import { parseWithSchema } from "@/lib/validation/parse";
import {
  adminRepository,
  editorialRepository,
  productRepository,
} from "@/repositories";
import type { AppSupabaseClient } from "@/repositories/repository-utils";
import type { StorefrontDepartment } from "@/types/domain";
import { NotFoundError, ValidationError } from "@/utils/errors";

export async function getPublicGuidesHubData(options?: {
  categorySlug?: string;
  department?: StorefrontDepartment;
}): Promise<{
  dataMode: "database" | "fixture";
  categories: readonly EditorialCategoryItem[];
  articles: readonly EditorialArticleView[];
}> {
  const cleanCategory = options?.categorySlug?.trim().toLowerCase() || undefined;

  if (!isSupabaseAuthConfigured()) {
    const filtered = STARTER_EDITORIAL_GUIDES.filter(
      (guide) => !cleanCategory || guide.categorySlug === cleanCategory,
    ).filter(
      (guide) => !options?.department || guide.relatedDepartment === options.department,
    );
    return {
      dataMode: "fixture",
      categories: STARTER_EDITORIAL_CATEGORIES,
      articles: filtered,
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const [categories, articles] = await Promise.all([
    editorialRepository.listArticleCategoriesDb(client),
    editorialRepository.listPublishedArticlesDb(
      client,
      { categorySlug: cleanCategory, department: options?.department },
      config?.supabaseUrl,
    ),
  ]);

  return {
    dataMode: "database",
    categories,
    articles,
  };
}

export async function getPublicGuideDetailBySlug(rawSlug: string): Promise<{
  dataMode: "database" | "fixture";
  article: EditorialArticleView | null;
  relatedGuides: readonly EditorialArticleView[];
}> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug) {
    return {
      dataMode: isSupabaseAuthConfigured() ? "database" : "fixture",
      article: null,
      relatedGuides: [],
    };
  }

  if (!isSupabaseAuthConfigured()) {
    const found =
      STARTER_EDITORIAL_GUIDES.find((g) => g.slug.toLowerCase() === cleanSlug) ?? null;
    const related = found
      ? STARTER_EDITORIAL_GUIDES.filter((g) => g.slug !== found.slug).slice(0, 3)
      : [];
    return {
      dataMode: "fixture",
      article: found,
      relatedGuides: related,
    };
  }

  const client = await createSupabaseServerClient();
  const config = getRuntimeSupabasePublicConfig();
  const [article, allGuides] = await Promise.all([
    editorialRepository.getPublishedArticleBySlugDb(
      client,
      cleanSlug,
      config?.supabaseUrl,
    ),
    editorialRepository.listPublishedArticlesDb(
      client,
      { limit: 12 },
      config?.supabaseUrl,
    ),
  ]);

  const relatedGuides = article
    ? allGuides
        .filter((candidate) => candidate.slug !== article.slug)
        .sort((a, b) => {
          const sameCatA = a.categorySlug === article.categorySlug ? 0 : 1;
          const sameCatB = b.categorySlug === article.categorySlug ? 0 : 1;
          return sameCatA - sameCatB;
        })
        .slice(0, 3)
    : [];

  return {
    dataMode: "database",
    article,
    relatedGuides,
  };
}

export async function getAdminEditorialWorkspaceData(client: AppSupabaseClient) {
  const [articles, categories, productsPage] = await Promise.all([
    editorialRepository.listAdminArticlesDb(client),
    editorialRepository.listArticleCategoriesDb(client),
    productRepository.listAdminProducts(client, {
      productType: "ALL",
      publishingStatus: "ALL",
      featuredStatus: "ALL",
      page: 1,
      limit: 50,
    }),
  ]);

  return {
    articles,
    categories,
    availableProducts: productsPage.items.map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      publishingStatus: item.publishing_status,
    })),
    serverNowMs: Date.now(),
  };
}

export async function saveAdminArticleWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}) {
  const input = parseWithSchema(
    upsertArticleSchema,
    params.rawInput,
    "Invalid editorial article payload.",
  );

  // Check duplicate slug cleanly before write
  const existing = await editorialRepository.listAdminArticlesDb(params.client);
  const slugConflict = existing.find(
    (row) => row.slug === input.slug && row.id !== input.id,
  );
  if (slugConflict) {
    throw new ValidationError(
      `An editorial article with slug "${input.slug}" already exists.`,
      [{ field: "slug", message: "Duplicate article slug" }],
    );
  }

  const saved = await editorialRepository.upsertArticleDb(
    params.client,
    params.actorUserId,
    input,
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: input.id ? "EDITORIAL_ARTICLE_UPDATED" : "EDITORIAL_ARTICLE_CREATED",
    entityType: "articles",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      slug: saved.slug,
      publishingStatus: saved.publishing_status,
      scheduledFor: saved.scheduled_for,
      relatedProductCount: saved.relatedProducts.length,
    },
  });

  return saved;
}

export async function saveAdminEditorialCategoryWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  rawInput: unknown;
}) {
  const input = parseWithSchema(
    upsertEditorialCategorySchema,
    params.rawInput,
    "Invalid editorial category payload.",
  );

  const saved = await editorialRepository.upsertArticleCategoryDb(params.client, input);

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "EDITORIAL_CATEGORY_SAVED",
    entityType: "article_categories",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: { slug: saved.slug, name: saved.name },
  });

  return saved;
}

const quickArticlePatchSchema = z.object({
  publishingStatus: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  scheduledFor: z.string().datetime().nullable().optional(),
});

export async function quickUpdateAdminArticleStatusWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  articleId: string;
  rawInput: unknown;
}) {
  const validId = parseWithSchema(uuidSchema, params.articleId);
  const input = parseWithSchema(
    quickArticlePatchSchema,
    params.rawInput,
    "Invalid editorial article status transition.",
  );

  const existing = await editorialRepository.getAdminArticleByIdDb(
    params.client,
    validId,
  );
  if (!existing) {
    throw new NotFoundError("Editorial article not found.");
  }

  const saved = await editorialRepository.upsertArticleDb(
    params.client,
    params.actorUserId,
    {
      id: existing.id,
      slug: existing.slug,
      title: existing.title,
      excerpt: existing.excerpt,
      bodyMarkdown: existing.body_markdown,
      articleCategoryId: existing.article_category_id,
      coverStorageBucket:
        existing.cover_storage_bucket === "editorial-media" ? "editorial-media" : null,
      coverStoragePath: existing.cover_storage_path,
      coverImageAlt: existing.cover_image_alt,
      externalCoverUrl: existing.external_cover_url,
      authorName: existing.author_name,
      authorRole: existing.author_role,
      authorBio: existing.author_bio,
      seoTitle: existing.seo_title,
      seoDescription: existing.seo_description,
      canonicalUrl: existing.canonical_url,
      readingTimeMinutes: existing.reading_time_minutes,
      relatedDepartment:
        existing.related_department === "clothing" ||
        existing.related_department === "shoes" ||
        existing.related_department === "accessories" ||
        existing.related_department === "grooming"
          ? existing.related_department
          : null,
      isFeatured: existing.is_featured,
      isSponsored: existing.is_sponsored,
      sponsorName: existing.sponsor_name,
      sponsorshipDisclosure: existing.sponsorship_disclosure,
      publishingStatus: input.publishingStatus,
      publishedAt:
        input.publishingStatus === "PUBLISHED"
          ? (input.scheduledFor ?? existing.published_at ?? new Date().toISOString())
          : existing.published_at,
      scheduledFor:
        input.scheduledFor !== undefined ? input.scheduledFor : existing.scheduled_for,
      relatedProducts: existing.relatedProducts.map((r) => ({
        productId: r.productId,
        sortOrder: r.sortOrder,
        editorNote: r.editorNote,
      })),
    },
  );

  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "EDITORIAL_ARTICLE_STATUS_CHANGED",
    entityType: "articles",
    entityId: saved.id,
    status: "SUCCEEDED",
    payload: {
      beforeStatus: existing.publishing_status,
      afterStatus: saved.publishing_status,
      scheduledFor: saved.scheduled_for,
    },
  });

  return saved;
}

export async function deleteAdminArticleWithAudit(params: {
  client: AppSupabaseClient;
  actorUserId: string;
  articleId: string;
}) {
  const validId = parseWithSchema(uuidSchema, params.articleId);
  const existing = await editorialRepository.getAdminArticleByIdDb(
    params.client,
    validId,
  );
  if (!existing) {
    throw new NotFoundError("Editorial article not found.");
  }

  await editorialRepository.deleteArticleDb(params.client, validId);
  await adminRepository.recordAdminAuditLog(params.client, {
    actorUserId: params.actorUserId,
    action: "EDITORIAL_ARTICLE_DELETED",
    entityType: "articles",
    entityId: validId,
    status: "SUCCEEDED",
    payload: { slug: existing.slug, title: existing.title },
  });
}
