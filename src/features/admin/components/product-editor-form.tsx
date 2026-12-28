"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Info,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AdminMediaUploader,
  type UploadedMediaAsset,
} from "@/features/admin/components/media-uploader";
import type {
  AdminProductCmsInput,
  ProductImageInput,
  ProductVariantInput,
} from "@/features/admin/schemas";
import {
  extractErrorMessage,
  fromDatetimeLocalValue,
  previewOfferDiscountPercent,
  resolveStoragePublicUrl,
  slugifyValue,
  toDatetimeLocalValue,
} from "@/features/admin/utils/formatters";
import type { BrandRow } from "@/repositories/brand.repository";
import type { CategoryRow } from "@/repositories/category.repository";
import type { MarketplaceRow } from "@/repositories/marketplace.repository";
import type { AdminProductDetailed } from "@/repositories/product.repository";

type EditorialLabelOption = "BEST_DEAL" | "EDITORS_PICK" | "LIMITED_OFFER";

const ADMIN_EDITORIAL_LABEL_OPTIONS: ReadonlyArray<{
  value: EditorialLabelOption;
  label: string;
  hint: string;
}> = [
  {
    value: "BEST_DEAL",
    label: "Best Deal",
    hint: "Highlight as a verified standout markdown",
  },
  {
    value: "EDITORS_PICK",
    label: "Editor's Pick",
    hint: "Curated merchandising recommendation",
  },
  {
    value: "LIMITED_OFFER",
    label: "Limited Offer",
    hint: "Verified short-window campaign offer",
  },
];

function isEditorialLabelOption(value: string): value is EditorialLabelOption {
  return value === "BEST_DEAL" || value === "EDITORS_PICK" || value === "LIMITED_OFFER";
}

interface ProductEditorFormProps {
  mode: "create" | "edit";
  initialProduct?: AdminProductDetailed | null;
  brands: BrandRow[];
  categories: CategoryRow[];
  marketplaces: MarketplaceRow[];
  supabaseUrl: string;
}

interface VariantDraft {
  sku: string;
  variantLabel: string;
  sizeCode: string;
  colorName: string;
  colorHex: string;
  inventoryQuantity: string;
}

interface ImageDraft {
  storageBucket: "product-uploads" | "editorial-media" | null;
  storagePath: string;
  externalUrl: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
  imageSource: "PARTNER_FEED" | "ADMIN_UPLOAD";
}

function buildInitialVariants(product?: AdminProductDetailed | null): VariantDraft[] {
  if (!product || product.variants.length === 0) {
    return [];
  }
  return product.variants.map((v) => ({
    sku: v.sku,
    variantLabel: v.variant_label,
    sizeCode: v.size_code ?? "",
    colorName: v.color_name ?? "",
    colorHex: v.color_hex ?? "",
    inventoryQuantity:
      v.inventory_quantity !== null && v.inventory_quantity !== undefined
        ? String(v.inventory_quantity)
        : "",
  }));
}

function buildInitialImages(product?: AdminProductDetailed | null): ImageDraft[] {
  if (!product || product.images.length === 0) {
    return [];
  }
  return product.images.map((img) => ({
    storageBucket:
      img.storage_bucket === "product-uploads" ||
      img.storage_bucket === "editorial-media"
        ? img.storage_bucket
        : null,
    storagePath: img.storage_path ?? "",
    externalUrl: img.external_url ?? "",
    altText: img.alt_text,
    sortOrder: img.sort_order,
    isPrimary: img.is_primary,
    imageSource: img.image_source === "PARTNER_FEED" ? "PARTNER_FEED" : "ADMIN_UPLOAD",
  }));
}

export function ProductEditorForm({
  mode,
  initialProduct,
  brands,
  categories,
  marketplaces,
  supabaseUrl,
}: ProductEditorFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const initialOffer = initialProduct?.offers[0] ?? null;

  const [title, setTitle] = useState(initialProduct?.title ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(mode === "edit");
  const [brandId, setBrandId] = useState(
    initialProduct?.brand_id ?? brands[0]?.id ?? "",
  );
  const [categoryId, setCategoryId] = useState(
    initialProduct?.category_id ?? categories[0]?.id ?? "",
  );
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [productType, setProductType] = useState<"AFFILIATE" | "MANUAL" | "OWNED">(
    initialProduct?.product_type ?? "MANUAL",
  );
  const [publishingStatus, setPublishingStatus] = useState<
    "DRAFT" | "PUBLISHED" | "ARCHIVED"
  >(initialProduct?.publishing_status ?? "DRAFT");
  const [featuredStatus, setFeaturedStatus] = useState<
    "NONE" | "FEATURED" | "TRENDING" | "HERO"
  >(initialProduct?.featured_status ?? "NONE");
  const [editorialLabels, setEditorialLabels] = useState<EditorialLabelOption[]>(() =>
    (initialProduct?.editorial_labels ?? []).filter(isEditorialLabelOption),
  );

  const [ownershipOwner, setOwnershipOwner] = useState(
    initialProduct?.ownership_owner ?? "Dapper Drop Studio",
  );
  const [internalSku, setInternalSku] = useState(initialProduct?.internal_sku ?? "");
  const [ownedInventoryQuantity, setOwnedInventoryQuantity] = useState(
    initialProduct?.owned_inventory_quantity !== null &&
      initialProduct?.owned_inventory_quantity !== undefined
      ? String(initialProduct.owned_inventory_quantity)
      : "",
  );

  const [tagsText, setTagsText] = useState(
    initialProduct?.tags.map((t) => t.tag).join(", ") ?? "",
  );

  const [includeOffer, setIncludeOffer] = useState(
    mode === "create" || Boolean(initialOffer),
  );
  const [marketplaceId, setMarketplaceId] = useState(
    initialOffer?.marketplace_id ?? marketplaces[0]?.id ?? "",
  );
  const [externalProductId, setExternalProductId] = useState(
    initialOffer?.external_product_id ?? "",
  );
  const [sourceProductUrl, setSourceProductUrl] = useState(
    initialOffer?.source_product_url ?? "",
  );
  const [affiliateUrl, setAffiliateUrl] = useState(initialOffer?.affiliate_url ?? "");
  const [originalPrice, setOriginalPrice] = useState(
    initialOffer?.mrp !== null && initialOffer?.mrp !== undefined
      ? String(initialOffer.mrp)
      : "",
  );
  const [sellingPrice, setSellingPrice] = useState(
    initialOffer ? String(initialOffer.selling_price) : "",
  );
  const [stockStatus, setStockStatus] = useState<
    "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN"
  >(initialOffer?.stock_status ?? "IN_STOCK");
  const [lastCheckedAt, setLastCheckedAt] = useState(
    toDatetimeLocalValue(initialOffer?.last_checked_at),
  );
  const [offerExpiry, setOfferExpiry] = useState(
    toDatetimeLocalValue(initialOffer?.offer_expiry),
  );

  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    buildInitialVariants(initialProduct),
  );
  const [images, setImages] = useState<ImageDraft[]>(() =>
    buildInitialImages(initialProduct),
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [fieldIssues, setFieldIssues] = useState<{ field: string; message: string }[]>(
    [],
  );

  const liveDiscount = previewOfferDiscountPercent(originalPrice, sellingPrice);

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!slugEdited && mode === "create") {
      setSlug(slugifyValue(nextTitle));
    }
  }

  function handleAddVariant() {
    setVariants((prev) => [
      ...prev,
      {
        sku: "",
        variantLabel: "",
        sizeCode: "",
        colorName: "",
        colorHex: "",
        inventoryQuantity: "",
      },
    ]);
  }

  function handleAddExternalImage() {
    setImages((prev) => [
      ...prev,
      {
        storageBucket: null,
        storagePath: "",
        externalUrl: "",
        altText: title.trim() || "Product photograph",
        sortOrder: prev.length,
        isPrimary: prev.length === 0,
        imageSource: productType === "AFFILIATE" ? "PARTNER_FEED" : "ADMIN_UPLOAD",
      },
    ]);
  }

  function handleStorageUploaded(asset: UploadedMediaAsset) {
    if (asset.bucket !== "product-uploads" && asset.bucket !== "editorial-media") {
      return;
    }
    const bucket = asset.bucket;
    setImages((prev) => [
      ...prev,
      {
        storageBucket: bucket,
        storagePath: asset.path,
        externalUrl: "",
        altText: title.trim() || "Verified product image",
        sortOrder: prev.length,
        isPrimary: prev.length === 0,
        imageSource: "ADMIN_UPLOAD",
      },
    ]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorSummary(null);
    setFieldIssues([]);

    const normalizedTags = tagsText
      .split(",")
      .map((item) => slugifyValue(item))
      .filter((item) => item.length > 0);

    const parsedVariants: ProductVariantInput[] = variants.map((v) => ({
      sku: v.sku.trim(),
      variantLabel: v.variantLabel.trim(),
      sizeCode: v.sizeCode.trim() || null,
      colorName: v.colorName.trim() || null,
      colorHex: v.colorHex.trim() || null,
      inventoryQuantity: v.inventoryQuantity.trim()
        ? Number(v.inventoryQuantity.trim())
        : null,
    }));

    const parsedImages: ProductImageInput[] = images.map((img, idx) => ({
      storageBucket: img.storageBucket,
      storagePath: img.storagePath.trim() || null,
      externalUrl: img.externalUrl.trim() || null,
      altText: img.altText.trim(),
      sortOrder: idx,
      isPrimary: img.isPrimary || idx === 0,
      imageSource: img.imageSource,
    }));

    const payload: AdminProductCmsInput = {
      ...(mode === "edit" && initialProduct ? { id: initialProduct.id } : {}),
      title: title.trim(),
      slug: slug.trim(),
      brandId,
      categoryId,
      description: description.trim() || null,
      productType,
      publishingStatus,
      featuredStatus,
      editorialLabels,
      ownershipOwner: productType === "OWNED" ? ownershipOwner.trim() || null : null,
      internalSku: productType === "OWNED" ? internalSku.trim() || null : null,
      ownedInventoryQuantity:
        productType === "OWNED" && ownedInventoryQuantity.trim()
          ? Number(ownedInventoryQuantity.trim())
          : null,
      tags: normalizedTags,
      variants: parsedVariants,
      images: parsedImages,
      offer: includeOffer
        ? {
            ...(initialOffer ? { id: initialOffer.id } : {}),
            marketplaceId,
            externalProductId: externalProductId.trim(),
            sourceProductUrl: sourceProductUrl.trim(),
            affiliateUrl: affiliateUrl.trim(),
            originalPrice: originalPrice.trim() ? Number(originalPrice.trim()) : null,
            sellingPrice: Number(sellingPrice.trim()),
            currency: "INR",
            stockStatus,
            lastCheckedAt: fromDatetimeLocalValue(lastCheckedAt),
            offerExpiry: fromDatetimeLocalValue(offerExpiry),
          }
        : null,
    };

    try {
      const endpoint =
        mode === "edit" && initialProduct
          ? `/api/admin/products/${initialProduct.id}`
          : "/api/admin/products";
      const method = mode === "edit" ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message = extractErrorMessage(result, "Could not save product.");
        setErrorSummary(message);
        if (
          result &&
          typeof result === "object" &&
          "details" in result &&
          Array.isArray(result.details)
        ) {
          const validDetails = result.details.filter(
            (d): d is { field: string; message: string } =>
              Boolean(d) &&
              typeof d === "object" &&
              typeof (d as Record<string, unknown>).field === "string" &&
              typeof (d as Record<string, unknown>).message === "string",
          );
          setFieldIssues(validDetails);
        }
        return;
      }

      showToast({
        tone: "success",
        title: mode === "create" ? "Product created" : "Product updated",
        description: title.trim(),
      });

      if (
        mode === "create" &&
        result &&
        typeof result === "object" &&
        "product" in result &&
        result.product &&
        typeof result.product === "object" &&
        "id" in result.product &&
        typeof result.product.id === "string"
      ) {
        router.push(`/admin/products/${result.product.id}`);
      }
      router.refresh();
    } catch {
      setErrorSummary("Network error while saving product.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2C6B9E] hover:underline"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to Product Catalogue
            </Link>
            <h1 className="dd-text-page-heading mt-1 text-foreground">
              {mode === "create"
                ? "Add Manual, Affiliate, or Owned Product"
                : `Edit Product: ${initialProduct?.title ?? ""}`}
            </h1>
          </div>

          <Button
            type="submit"
            disabled={isSaving}
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" />
                {mode === "create" ? "Create Product" : "Save Changes"}
              </>
            )}
          </Button>
        </div>

        {errorSummary ? (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] p-3.5 text-xs text-[#7D1D1D]"
          >
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {errorSummary}
            </p>
            {fieldIssues.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-5">
                {fieldIssues.map((issue, idx) => (
                  <li key={`${issue.field}-${idx}`}>
                    <span className="font-mono font-semibold">{issue.field}:</span>{" "}
                    {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Core Metadata */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <h2 className="text-base font-bold text-foreground">Core Catalogue Identity</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="prod-title" className="text-xs font-semibold">
              Product Name *
            </label>
            <Input
              id="prod-title"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Tailored Linen Cuban Collar Shirt"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="prod-slug" className="text-xs font-semibold">
                Product Slug *
              </label>
              <button
                type="button"
                onClick={() => {
                  setSlug(slugifyValue(title));
                  setSlugEdited(true);
                }}
                className="text-[11px] font-semibold text-[#2C6B9E] hover:underline"
              >
                Auto-generate
              </button>
            </div>
            <Input
              id="prod-slug"
              required
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setSlugEdited(true);
              }}
              placeholder="tailored-linen-cuban-collar-shirt"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-brand" className="text-xs font-semibold">
              Brand *
            </label>
            <select
              id="prod-brand"
              required
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-category" className="text-xs font-semibold">
              Category *
            </label>
            <select
              id="prod-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.department} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-type-select" className="text-xs font-semibold">
              Product Type *
            </label>
            <select
              id="prod-type-select"
              value={productType}
              onChange={(e) =>
                setProductType(e.target.value as "AFFILIATE" | "MANUAL" | "OWNED")
              }
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="MANUAL">MANUAL (Curated Deal)</option>
              <option value="AFFILIATE">AFFILIATE (Partner Feed)</option>
              <option value="OWNED">OWNED (First-Party Catalogue)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="prod-pub-status" className="text-xs font-semibold">
                Publishing Status
              </label>
              <select
                id="prod-pub-status"
                value={publishingStatus}
                onChange={(e) =>
                  setPublishingStatus(
                    e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                  )
                }
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="prod-feat-status" className="text-xs font-semibold">
                Featured / Trending
              </label>
              <select
                id="prod-feat-status"
                value={featuredStatus}
                onChange={(e) =>
                  setFeaturedStatus(
                    e.target.value as "NONE" | "FEATURED" | "TRENDING" | "HERO",
                  )
                }
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="NONE">NONE</option>
                <option value="FEATURED">FEATURED</option>
                <option value="TRENDING">TRENDING</option>
                <option value="HERO">HERO</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="prod-description" className="text-xs font-semibold">
            Product Description
          </label>
          <textarea
            id="prod-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe fabric, fit, construction details, or sizing guidance."
            className="w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-foreground">
            Editorial Deal Labels (only apply verified merchandising classifications)
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {ADMIN_EDITORIAL_LABEL_OPTIONS.map((option) => {
              const checked = editorialLabels.includes(option.value);
              return (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-[#F7FAFD] px-3 py-2 text-xs hover:border-[#66B3ED]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      const nextChecked = event.target.checked;
                      setEditorialLabels((prev) =>
                        nextChecked
                          ? prev.includes(option.value)
                            ? prev
                            : [...prev, option.value]
                          : prev.filter((item) => item !== option.value),
                      );
                    }}
                    className="mt-0.5 size-4 rounded border-input accent-[#172B40]"
                  />
                  <span>
                    <span className="block font-semibold text-foreground">
                      {option.label}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {option.hint}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="prod-tags" className="text-xs font-semibold">
            Product Tags (comma-separated slugs)
          </label>
          <Input
            id="prod-tags"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="linen, summer-essentials, under-1999"
          />
        </div>
      </section>

      {/* First-Party OWNED Metadata */}
      {productType === "OWNED" ? (
        <section className="space-y-4 rounded-2xl border border-[#66B3ED] bg-[#F7FAFD] p-6">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Owned First-Party Catalogue Details
            </h2>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5 text-[#2C6B9E]" aria-hidden="true" />
              First-party entries record ownership and internal inventory without
              checkout or payment processing.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="owned-owner" className="text-xs font-semibold">
                Ownership Information *
              </label>
              <Input
                id="owned-owner"
                required
                value={ownershipOwner}
                onChange={(e) => setOwnershipOwner(e.target.value)}
                placeholder="Dapper Drop Studio"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="owned-sku" className="text-xs font-semibold">
                Internal Product Identifier (SKU) *
              </label>
              <Input
                id="owned-sku"
                required
                value={internalSku}
                onChange={(e) => setInternalSku(e.target.value)}
                placeholder="DD-OWN-2026-001"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="owned-qty" className="text-xs font-semibold">
                Optional Inventory Quantity
              </label>
              <Input
                id="owned-qty"
                type="number"
                min={0}
                value={ownedInventoryQuantity}
                onChange={(e) => setOwnedInventoryQuantity(e.target.value)}
                placeholder="e.g. 50"
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* Pricing & External Offer */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Pricing, Stock &amp; Retailer Offer
            </h2>
            <p className="text-xs text-muted-foreground">
              All financial figures are validated numerically in INR and tracked against
              partner URLs.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={includeOffer}
              onChange={(e) => setIncludeOffer(e.target.checked)}
              className="size-4 rounded border-input accent-[#2C6B9E]"
            />
            Attach Retailer / Pricing Offer
          </label>
        </div>

        {includeOffer ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="offer-marketplace" className="text-xs font-semibold">
                External Retailer / Source *
              </label>
              <select
                id="offer-marketplace"
                required
                value={marketplaceId}
                onChange={(e) => setMarketplaceId(e.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {marketplaces.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-ext-id" className="text-xs font-semibold">
                External / Offer ID *
              </label>
              <Input
                id="offer-ext-id"
                required
                value={externalProductId}
                onChange={(e) => setExternalProductId(e.target.value)}
                placeholder="e.g. FK-SHRT-10948"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-stock" className="text-xs font-semibold">
                Stock Status
              </label>
              <select
                id="offer-stock"
                value={stockStatus}
                onChange={(e) =>
                  setStockStatus(
                    e.target.value as "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN",
                  )
                }
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="IN_STOCK">IN_STOCK</option>
                <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
                <option value="UNKNOWN">UNKNOWN</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-mrp" className="text-xs font-semibold">
                Original Price (MRP INR)
              </label>
              <Input
                id="offer-mrp"
                type="number"
                step="0.01"
                min={0}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="2999.00"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-selling" className="text-xs font-semibold">
                Selling Price (INR) *
              </label>
              <Input
                id="offer-selling"
                type="number"
                step="0.01"
                min={1}
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="1499.00"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="rounded-lg border border-border bg-[#EAF5FF] px-3 py-1.5 text-xs">
                <span className="text-muted-foreground">Calculated Discount: </span>
                <strong className="font-mono text-[#172B40]">
                  {liveDiscount !== null ? `${liveDiscount}% OFF` : "—"}
                </strong>
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-3">
              <label htmlFor="offer-source-url" className="text-xs font-semibold">
                External Product URL (HTTPS) *
              </label>
              <Input
                id="offer-source-url"
                type="url"
                required
                value={sourceProductUrl}
                onChange={(e) => setSourceProductUrl(e.target.value)}
                placeholder="https://www.flipkart.com/example-product"
              />
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-3">
              <label htmlFor="offer-affiliate-url" className="text-xs font-semibold">
                Affiliate / Outbound Destination URL (HTTPS) *
              </label>
              <Input
                id="offer-affiliate-url"
                type="url"
                required
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                placeholder="https://dl.flipkart.com/dl/example-product"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-checked-at" className="text-xs font-semibold">
                Availability Verification Time
              </label>
              <Input
                id="offer-checked-at"
                type="datetime-local"
                value={lastCheckedAt}
                onChange={(e) => setLastCheckedAt(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="offer-expiry" className="text-xs font-semibold">
                Deal Expiry
              </label>
              <Input
                id="offer-expiry"
                type="datetime-local"
                value={offerExpiry}
                onChange={(e) => setOfferExpiry(e.target.value)}
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Product Imagery */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">Product Photography</h2>
            <p className="text-xs text-muted-foreground">
              Upload verified product photography (`product-uploads`, max 5 MB) or link
              an approved partner feed URL. Editorial campaign art stays strictly
              separate in Homepage CMS.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddExternalImage}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add Partner URL
          </Button>
        </div>

        <AdminMediaUploader
          bucket="product-uploads"
          entitySlug={slug || title || "product"}
          label="Upload Verified Product Image"
          helperText="Accepted formats: JPEG, PNG, WebP, AVIF up to 5 MB."
          onUploaded={handleStorageUploaded}
        />

        {images.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {images.map((img, idx) => {
              const previewUrl =
                resolveStoragePublicUrl(
                  supabaseUrl,
                  img.storageBucket,
                  img.storagePath,
                ) ?? (img.externalUrl.startsWith("http") ? img.externalUrl : null);

              return (
                <div
                  key={`${img.storagePath || img.externalUrl || "img"}-${idx}`}
                  className="flex gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3"
                >
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
                    {previewUrl ? (
                      <Image
                        src={previewUrl}
                        alt={img.altText || "Product preview"}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-[10px] text-muted-foreground">
                        Preview
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 text-xs">
                    {img.storageBucket ? (
                      <p className="truncate font-mono text-[11px] text-[#2C6B9E]">
                        {img.storageBucket}/{img.storagePath}
                      </p>
                    ) : (
                      <Input
                        type="url"
                        placeholder="https://..."
                        value={img.externalUrl}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? { ...row, externalUrl: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    )}

                    <Input
                      placeholder="Accessible image alt text *"
                      value={img.altText}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, altText: e.target.value } : row,
                          ),
                        )
                      }
                    />

                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name="primaryProductImage"
                          checked={img.isPrimary}
                          onChange={() =>
                            setImages((prev) =>
                              prev.map((row, rIdx) => ({
                                ...row,
                                isPrimary: rIdx === idx,
                              })),
                            )
                          }
                        />
                        Primary
                      </label>

                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                        }
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Size & Colour Variants */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Size &amp; Colour Variants
            </h2>
            <p className="text-xs text-muted-foreground">
              Define SKU, size code, color label, hex swatch, and optional stock count
              per variant.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleAddVariant}>
            <Plus className="size-3.5" aria-hidden="true" />
            Add Variant
          </Button>
        </div>

        {variants.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No variants configured. Add variants if this item comes in multiple sizes or
            colours.
          </p>
        ) : (
          <div className="space-y-3">
            {variants.map((variant, idx) => (
              <div
                key={`variant-${idx}`}
                className="grid gap-2 rounded-xl border border-border bg-[#F7FAFD] p-3 sm:grid-cols-6 sm:items-end"
              >
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold">SKU *</label>
                  <Input
                    value={variant.sku}
                    placeholder="LINEN-NVY-M"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, sku: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold">Label *</label>
                  <Input
                    value={variant.variantLabel}
                    placeholder="Navy / M"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, variantLabel: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold">Size</label>
                  <Input
                    value={variant.sizeCode}
                    placeholder="M / UK 9"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, sizeCode: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold">Colour Name</label>
                  <Input
                    value={variant.colorName}
                    placeholder="Navy Blue"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, colorName: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold">Hex (#RRGGBB)</label>
                  <Input
                    value={variant.colorHex}
                    placeholder="#1E3A5F"
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, colorHex: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <label className="text-[11px] font-semibold">Qty</label>
                    <Input
                      type="number"
                      min={0}
                      value={variant.inventoryQuantity}
                      placeholder="—"
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, inventoryQuantity: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="destructive"
                    aria-label="Remove variant"
                    onClick={() =>
                      setVariants((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                    }
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </form>
  );
}
