"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AdminMediaUploader,
  type UploadedMediaAsset,
} from "@/features/admin/components/media-uploader";
import {
  extractErrorMessage,
  formatAdminTimestamp,
  fromDatetimeLocalValue,
  slugifyValue,
  toDatetimeLocalValue,
} from "@/features/admin/utils/formatters";
import type { EditorialCategoryItem } from "@/features/editorial/data/starter-guides";
import type { AdminArticleDetailed } from "@/repositories/editorial.repository";
import type { StorefrontDepartment } from "@/types/domain";

interface RelatedProductDraft {
  productId: string;
  title: string;
  slug: string;
  editorNote: string;
}

interface AvailableProductOption {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly publishingStatus: string;
}

interface EditorialManagerProps {
  initialArticles: AdminArticleDetailed[];
  initialCategories: EditorialCategoryItem[];
  availableProducts: AvailableProductOption[];
  serverNowMs: number;
}

export function EditorialManager({
  initialArticles,
  initialCategories,
  availableProducts,
  serverNowMs,
}: EditorialManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState(
    "## Comparison Overview\n\nSummarise construction, fabric specs, and practical fit differences here.\n\n- Key check 1\n- Key check 2",
  );
  const [articleCategoryId, setArticleCategoryId] = useState(
    initialCategories[0]?.id ?? "",
  );
  const [relatedDepartment, setRelatedDepartment] = useState<"" | StorefrontDepartment>(
    "clothing",
  );
  const [authorName, setAuthorName] = useState("Dapper Drop Editorial Desk");
  const [authorRole, setAuthorRole] = useState("Menswear Research Editor");
  const [authorBio, setAuthorBio] = useState("");
  const [readingTimeMinutes, setReadingTimeMinutes] = useState("5");
  const [coverStorageBucket, setCoverStorageBucket] = useState<
    "editorial-media" | null
  >(null);
  const [coverStoragePath, setCoverStoragePath] = useState("");
  const [externalCoverUrl, setExternalCoverUrl] = useState("");
  const [coverImageAlt, setCoverImageAlt] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [publishingStatus, setPublishingStatus] = useState<
    "DRAFT" | "PUBLISHED" | "ARCHIVED"
  >("DRAFT");
  const [scheduledFor, setScheduledFor] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSponsored, setIsSponsored] = useState(false);
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorshipDisclosure, setSponsorshipDisclosure] = useState("");
  const [relatedProducts, setRelatedProducts] = useState<RelatedProductDraft[]>([]);
  const [selectedProductId, setSelectedProductId] = useState(
    availableProducts[0]?.id ?? "",
  );

  // Quick category creator state
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setSlug("");
    setSlugTouched(false);
    setExcerpt("");
    setBodyMarkdown(
      "## Comparison Overview\n\nSummarise construction, fabric specs, and practical fit differences here.\n\n- Key check 1\n- Key check 2",
    );
    setArticleCategoryId(initialCategories[0]?.id ?? "");
    setRelatedDepartment("clothing");
    setAuthorName("Dapper Drop Editorial Desk");
    setAuthorRole("Menswear Research Editor");
    setAuthorBio("");
    setReadingTimeMinutes("5");
    setCoverStorageBucket(null);
    setCoverStoragePath("");
    setExternalCoverUrl("");
    setCoverImageAlt("");
    setSeoTitle("");
    setSeoDescription("");
    setCanonicalUrl("");
    setPublishingStatus("DRAFT");
    setScheduledFor("");
    setIsFeatured(false);
    setIsSponsored(false);
    setSponsorName("");
    setSponsorshipDisclosure("");
    setRelatedProducts([]);
    setFormError(null);
  }

  function loadArticleIntoEditor(article: AdminArticleDetailed) {
    setEditingId(article.id);
    setTitle(article.title);
    setSlug(article.slug);
    setSlugTouched(true);
    setExcerpt(article.excerpt ?? "");
    setBodyMarkdown(article.body_markdown);
    setArticleCategoryId(article.article_category_id ?? "");
    setRelatedDepartment(
      article.related_department === "clothing" ||
        article.related_department === "shoes" ||
        article.related_department === "accessories" ||
        article.related_department === "grooming"
        ? article.related_department
        : "",
    );
    setAuthorName(article.author_name);
    setAuthorRole(article.author_role ?? "");
    setAuthorBio(article.author_bio ?? "");
    setReadingTimeMinutes(String(article.reading_time_minutes));
    setCoverStorageBucket(
      article.cover_storage_bucket === "editorial-media" ? "editorial-media" : null,
    );
    setCoverStoragePath(article.cover_storage_path ?? "");
    setExternalCoverUrl(article.external_cover_url ?? "");
    setCoverImageAlt(article.cover_image_alt ?? "");
    setSeoTitle(article.seo_title ?? "");
    setSeoDescription(article.seo_description ?? "");
    setCanonicalUrl(article.canonical_url ?? "");
    setPublishingStatus(article.publishing_status);
    setScheduledFor(toDatetimeLocalValue(article.scheduled_for));
    setIsFeatured(article.is_featured);
    setIsSponsored(article.is_sponsored);
    setSponsorName(article.sponsor_name ?? "");
    setSponsorshipDisclosure(article.sponsorship_disclosure ?? "");
    setRelatedProducts(
      article.relatedProducts.map((r) => ({
        productId: r.productId,
        title: r.title,
        slug: r.slug,
        editorNote: r.editorNote ?? "",
      })),
    );
    setFormError(null);
  }

  function handleCoverUploaded(asset: UploadedMediaAsset) {
    if (asset.bucket !== "editorial-media") {
      return;
    }
    setCoverStorageBucket("editorial-media");
    setCoverStoragePath(asset.path);
    setExternalCoverUrl("");
  }

  function handleAddRelatedProduct() {
    if (!selectedProductId) return;
    if (relatedProducts.some((r) => r.productId === selectedProductId)) {
      return;
    }
    const found = availableProducts.find((p) => p.id === selectedProductId);
    if (!found) return;
    setRelatedProducts((prev) => [
      ...prev,
      {
        productId: found.id,
        title: found.title,
        slug: found.slug,
        editorNote: "",
      },
    ]);
  }

  async function handleSaveArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const response = await fetch("/api/admin/editorial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          slug: slug.trim(),
          title: title.trim(),
          excerpt: excerpt.trim() || null,
          bodyMarkdown: bodyMarkdown.trim(),
          articleCategoryId: articleCategoryId || null,
          coverStorageBucket: coverStoragePath.trim() ? coverStorageBucket : null,
          coverStoragePath: coverStoragePath.trim() || null,
          coverImageAlt: coverImageAlt.trim() || null,
          externalCoverUrl: externalCoverUrl.trim() || null,
          authorName: authorName.trim(),
          authorRole: authorRole.trim() || null,
          authorBio: authorBio.trim() || null,
          seoTitle: seoTitle.trim() || null,
          seoDescription: seoDescription.trim() || null,
          canonicalUrl: canonicalUrl.trim() || null,
          readingTimeMinutes: Number(readingTimeMinutes) || 5,
          relatedDepartment: relatedDepartment || null,
          isFeatured,
          isSponsored,
          sponsorName: sponsorName.trim() || null,
          sponsorshipDisclosure: sponsorshipDisclosure.trim() || null,
          publishingStatus,
          scheduledFor: fromDatetimeLocalValue(scheduledFor),
          relatedProducts: relatedProducts.map((rp, idx) => ({
            productId: rp.productId,
            sortOrder: idx,
            editorNote: rp.editorNote.trim() || null,
          })),
        }),
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        setFormError(extractErrorMessage(payload, "Failed to save editorial article."));
        return;
      }

      showToast({
        tone: "success",
        title: editingId ? "Guide updated" : "Guide saved",
        description: title.trim(),
      });
      resetForm();
      router.refresh();
    } catch {
      setFormError("Network error while saving article.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingCat(true);
    try {
      const response = await fetch("/api/admin/editorial", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: (catSlug.trim() || slugifyValue(catName)).toLowerCase(),
          name: catName.trim(),
          description: catDesc.trim() || null,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          tone: "info",
          title: "Category validation issue",
          description: extractErrorMessage(payload, "Could not save category."),
        });
        return;
      }
      showToast({
        tone: "success",
        title: "Editorial category saved",
        description: catName.trim(),
      });
      setCatName("");
      setCatSlug("");
      setCatDesc("");
      router.refresh();
    } finally {
      setSavingCat(false);
    }
  }

  async function handleQuickStatus(
    articleId: string,
    nextStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED",
  ) {
    const response = await fetch(`/api/admin/editorial/${articleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publishingStatus: nextStatus }),
    });
    if (response.ok) {
      showToast({
        tone: "success",
        title: "Article status updated",
        description: nextStatus,
      });
      router.refresh();
    }
  }

  async function handleDeleteArticle(articleId: string, articleTitle: string) {
    if (!window.confirm(`Delete editorial guide "${articleTitle}"?`)) {
      return;
    }
    const response = await fetch(`/api/admin/editorial/${articleId}`, {
      method: "DELETE",
    });
    if (response.ok) {
      showToast({
        tone: "info",
        title: "Article deleted",
        description: articleTitle,
      });
      if (editingId === articleId) {
        resetForm();
      }
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
              <BookOpen className="size-3.5" aria-hidden="true" />
              Editorial Publishing &amp; SEO CMS
            </span>
            <h1 className="dd-text-page-heading text-foreground">
              Buying Guides &amp; Content Articles
            </h1>
            <p className="max-w-3xl text-xs text-muted-foreground">
              Publish original, research-backed menswear, sneaker, grooming, skincare,
              and comparison guides with explicit SEO titles, descriptions, scheduling,
              and linked catalog recommendations. Avoid thin or auto-generated duplicate
              pages.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/guides" target="_blank">
              Preview Public Guides
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Article Editor */}
      <form
        onSubmit={handleSaveArticle}
        className="space-y-5 rounded-2xl border border-border bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h2 className="text-base font-bold text-foreground">
            {editingId ? "Edit Editorial Article" : "Create New Buying Guide"}
          </h2>
          {editingId ? (
            <Button type="button" variant="outline" size="sm" onClick={resetForm}>
              Cancel Edit / New Article
            </Button>
          ) : null}
        </div>

        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] px-4 py-3 text-xs font-medium text-[#7D1D1D]"
          >
            {formError}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="art-title" className="text-xs font-semibold">
              Article Title *
            </label>
            <Input
              id="art-title"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) {
                  setSlug(slugifyValue(e.target.value));
                }
              }}
              placeholder="Oxford vs Poplin: Best Budget Men's Shirts"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="art-slug" className="text-xs font-semibold">
              Clean URL Slug (`/guides/&lt;slug&gt;`) *
            </label>
            <Input
              id="art-slug"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="oxford-vs-poplin-budget-shirt-guide"
              className="font-mono"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="art-category" className="text-xs font-semibold">
              Editorial Category
            </label>
            <select
              id="art-category"
              value={articleCategoryId}
              onChange={(e) => setArticleCategoryId(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
            >
              <option value="">Uncategorized</option>
              {initialCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="art-department" className="text-xs font-semibold">
              Linked Men&apos;s Department
            </label>
            <select
              id="art-department"
              value={relatedDepartment}
              onChange={(e) =>
                setRelatedDepartment(e.target.value as "" | StorefrontDepartment)
              }
              className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
            >
              <option value="">All Departments</option>
              <option value="clothing">Clothing</option>
              <option value="shoes">Shoes</option>
              <option value="accessories">Accessories</option>
              <option value="grooming">Grooming</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="art-author-name" className="text-xs font-semibold">
              Author Name *
            </label>
            <Input
              id="art-author-name"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="art-author-role" className="text-xs font-semibold">
                Author Role
              </label>
              <Input
                id="art-author-role"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Menswear Analyst"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="art-read-mins" className="text-xs font-semibold">
                Read Time (min)
              </label>
              <Input
                id="art-read-mins"
                type="number"
                min={1}
                max={60}
                value={readingTimeMinutes}
                onChange={(e) => setReadingTimeMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1 md:col-span-2">
            <label htmlFor="art-excerpt" className="text-xs font-semibold">
              Editorial Summary / Excerpt
            </label>
            <Input
              id="art-excerpt"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Concise summary describing the research value and takeaways."
            />
          </div>

          <div className="space-y-1 md:col-span-2">
            <label htmlFor="art-body" className="text-xs font-semibold">
              Article Markdown (`## Section Heading`, `- bullet points`, body
              paragraphs) *
            </label>
            <textarea
              id="art-body"
              required
              rows={8}
              value={bodyMarkdown}
              onChange={(e) => setBodyMarkdown(e.target.value)}
              className="w-full rounded-lg border border-input bg-white px-3 py-2 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </div>

        {/* Cover Image & Publishing Schedule */}
        <div className="grid gap-4 rounded-xl border border-border bg-[#F7FAFD] p-4 md:grid-cols-2">
          <div className="space-y-3">
            <AdminMediaUploader
              bucket="editorial-media"
              entitySlug={slug || "guide"}
              label="Upload Cover Image (editorial-media)"
              helperText="JPEG/PNG/WebP cover artwork up to 5 MB."
              onUploaded={handleCoverUploaded}
            />
            {coverStoragePath ? (
              <p className="font-mono text-[11px] text-[#16865B]">
                Uploaded: {coverStoragePath}
              </p>
            ) : null}
            <div className="space-y-1">
              <label htmlFor="art-ext-cover" className="text-xs font-semibold">
                Or Approved Cover URL (HTTPS)
              </label>
              <Input
                id="art-ext-cover"
                value={externalCoverUrl}
                onChange={(e) => setExternalCoverUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="art-cover-alt" className="text-xs font-semibold">
                Cover Image Alt Text
              </label>
              <Input
                id="art-cover-alt"
                value={coverImageAlt}
                onChange={(e) => setCoverImageAlt(e.target.value)}
                placeholder="Editorial comparison photograph description"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="art-status" className="text-xs font-semibold">
                  Publishing Status
                </label>
                <select
                  id="art-status"
                  value={publishingStatus}
                  onChange={(e) =>
                    setPublishingStatus(
                      e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                    )
                  }
                  className="h-9 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="art-schedule" className="text-xs font-semibold">
                  Scheduled Publication
                </label>
                <Input
                  id="art-schedule"
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="size-4 accent-[#172B40]"
              />
              <span>Feature prominently at top of Editorial Guides Hub</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-950">
              <input
                type="checkbox"
                checked={isSponsored}
                onChange={(e) => setIsSponsored(e.target.checked)}
                className="size-4 accent-[#172B40]"
              />
              <span>Sponsored Editorial Partnership (displays Sponsored badge)</span>
            </label>

            {isSponsored ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="art-sponsor" className="text-xs font-semibold">
                    Sponsor Name
                  </label>
                  <Input
                    id="art-sponsor"
                    value={sponsorName}
                    onChange={(e) => setSponsorName(e.target.value)}
                    placeholder="Brand Partner Name"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="art-sponsor-disc" className="text-xs font-semibold">
                    Sponsorship Disclosure
                  </label>
                  <Input
                    id="art-sponsor-disc"
                    value={sponsorshipDisclosure}
                    onChange={(e) => setSponsorshipDisclosure(e.target.value)}
                    placeholder="Created in partnership with..."
                  />
                </div>
              </div>
            ) : null}

            <div className="space-y-1">
              <label htmlFor="art-seo-title" className="text-xs font-semibold">
                SEO Title Override (optional, ~50–65 chars)
              </label>
              <Input
                id="art-seo-title"
                maxLength={120}
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Oxford vs Poplin Men's Shirt Buying Guide"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="art-seo-desc" className="text-xs font-semibold">
                SEO Meta Description (optional, ~120–160 chars)
              </label>
              <Input
                id="art-seo-desc"
                maxLength={260}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Compare weave weight, seam durability, and breathability before buying men's shirts."
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="art-canonical" className="text-xs font-semibold">
                Custom Canonical URL (leave blank for `/guides/&lt;slug&gt;`)
              </label>
              <Input
                id="art-canonical"
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="https://dapperdrop.online/guides/..."
              />
            </div>
          </div>
        </div>

        {/* Related Products Picker */}
        <div className="space-y-3 rounded-xl border border-border bg-[#F7FAFD] p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-foreground">
                Related Product Links (Internal Linking &amp; Comparisons)
              </p>
              <p className="text-[11px] text-muted-foreground">
                Only published, non-demo catalog items are displayed publicly alongside
                the guide.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Choose product to link"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="h-8 max-w-xs rounded-lg border border-input bg-white px-2 text-xs"
              >
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.publishingStatus})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRelatedProduct}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add Product
              </Button>
            </div>
          </div>

          {relatedProducts.length > 0 ? (
            <ul className="space-y-2">
              {relatedProducts.map((rp) => (
                <li
                  key={rp.productId}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-white p-2.5 text-xs"
                >
                  <span className="min-w-[180px] flex-1 font-semibold text-foreground">
                    {rp.title}
                  </span>
                  <Input
                    value={rp.editorNote}
                    onChange={(e) =>
                      setRelatedProducts((prev) =>
                        prev.map((row) =>
                          row.productId === rp.productId
                            ? { ...row, editorNote: e.target.value }
                            : row,
                        ),
                      )
                    }
                    placeholder="Editorial note (e.g. Best everyday weight)"
                    className="h-8 max-w-xs text-xs"
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="destructive"
                    aria-label={`Remove linked product ${rp.title}`}
                    onClick={() =>
                      setRelatedProducts((prev) =>
                        prev.filter((row) => row.productId !== rp.productId),
                      )
                    }
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={saving}
          className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
        >
          <Save className="size-4" aria-hidden="true" />
          {saving ? "Saving..." : editingId ? "Update Editorial Guide" : "Save Guide"}
        </Button>
      </form>

      {/* Articles Inventory */}
      <section className="space-y-3 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-base font-bold text-foreground">
          Editorial Articles ({initialArticles.length})
        </h2>

        {initialArticles.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No editorial articles saved yet. Create a guide above to get started.
          </p>
        ) : (
          <div className="space-y-2.5">
            {initialArticles.map((article) => {
              const isScheduledFuture =
                article.publishing_status === "PUBLISHED" &&
                article.scheduled_for &&
                Date.parse(article.scheduled_for) > serverNowMs;
              return (
                <div
                  key={article.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-foreground">{article.title}</span>
                      <Badge variant="outline">{article.publishing_status}</Badge>
                      {isScheduledFuture ? (
                        <Badge variant="secondary" className="gap-1">
                          <CalendarClock className="size-3" aria-hidden="true" />
                          Scheduled {formatAdminTimestamp(article.scheduled_for)}
                        </Badge>
                      ) : null}
                      {article.category ? (
                        <Badge variant="outline">{article.category.name}</Badge>
                      ) : null}
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      /guides/{article.slug} • {article.author_name} •{" "}
                      {article.relatedProducts.length} linked products
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => loadArticleIntoEditor(article)}
                    >
                      <FileEdit className="size-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    {article.publishing_status !== "PUBLISHED" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleQuickStatus(article.id, "PUBLISHED")}
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Publish
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleQuickStatus(article.id, "DRAFT")}
                      >
                        Unpublish
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="destructive"
                      aria-label={`Delete ${article.title}`}
                      onClick={() =>
                        void handleDeleteArticle(article.id, article.title)
                      }
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Editorial Categories */}
      <form
        onSubmit={handleSaveCategory}
        className="space-y-3 rounded-2xl border border-border bg-white p-5"
      >
        <h2 className="text-base font-bold text-foreground">
          Editorial Topic Categories ({initialCategories.length})
        </h2>
        <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="space-y-1">
            <label htmlFor="ed-cat-name" className="text-xs font-semibold">
              Topic Name *
            </label>
            <Input
              id="ed-cat-name"
              required
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                setCatSlug(slugifyValue(e.target.value));
              }}
              placeholder="Seasonal Lookbooks"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ed-cat-slug" className="text-xs font-semibold">
              Slug *
            </label>
            <Input
              id="ed-cat-slug"
              required
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="seasonal-lookbooks"
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ed-cat-desc" className="text-xs font-semibold">
              Description
            </label>
            <Input
              id="ed-cat-desc"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Seasonal fabric edits"
            />
          </div>
          <Button type="submit" disabled={savingCat} variant="outline">
            {savingCat ? "Saving..." : "Add Topic Category"}
          </Button>
        </div>
      </form>
    </div>
  );
}
