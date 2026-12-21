"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Copy,
  FileEdit,
  Filter,
  Loader2,
  PlusSquare,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { Pagination } from "@/components/common/pagination";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  extractErrorMessage,
  formatAdminTimestamp,
  formatInrAmount,
  resolveStoragePublicUrl,
} from "@/features/admin/utils/formatters";
import type { AdminProductDetailed } from "@/repositories/product.repository";

interface ProductsTableManagerProps {
  items: AdminProductDetailed[];
  total: number;
  page: number;
  limit: number;
  supabaseUrl: string;
  filters: {
    q: string;
    productType: string;
    publishingStatus: string;
    featuredStatus: string;
  };
}

export function ProductsTableManager({
  items,
  total,
  page,
  limit,
  supabaseUrl,
  filters,
}: ProductsTableManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [q, setQ] = useState(filters.q);
  const [productType, setProductType] = useState(filters.productType);
  const [publishingStatus, setPublishingStatus] = useState(filters.publishingStatus);
  const [featuredStatus, setFeaturedStatus] = useState(filters.featuredStatus);
  const [pendingProductId, setPendingProductId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProductDetailed | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) {
      params.set("q", q.trim());
    }
    if (productType !== "ALL") {
      params.set("productType", productType);
    }
    if (publishingStatus !== "ALL") {
      params.set("publishingStatus", publishingStatus);
    }
    if (featuredStatus !== "ALL") {
      params.set("featuredStatus", featuredStatus);
    }
    const qs = params.toString();
    router.push(qs ? `/admin/products?${qs}` : "/admin/products");
  }

  async function handleQuickAction(
    product: AdminProductDetailed,
    action: "PUBLISH" | "UNPUBLISH" | "ARCHIVE" | "DUPLICATE",
  ) {
    setPendingProductId(product.id);
    try {
      const response = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, action }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          title: "Product update failed",
          description: extractErrorMessage(payload, "Could not update product."),
        });
        return;
      }

      if (
        action === "DUPLICATE" &&
        payload &&
        typeof payload === "object" &&
        "product" in payload &&
        payload.product &&
        typeof payload.product === "object" &&
        "id" in payload.product &&
        typeof payload.product.id === "string"
      ) {
        showToast({
          tone: "success",
          title: "Product duplicated as DRAFT",
          description: "Opening duplicated product in the editor.",
        });
        router.push(`/admin/products/${payload.product.id}`);
        router.refresh();
        return;
      }

      const labelMap = {
        PUBLISH: "Product published",
        UNPUBLISH: "Moved back to Draft",
        ARCHIVE: "Product archived",
        DUPLICATE: "Product duplicated",
      } as const;

      showToast({
        tone: "success",
        title: labelMap[action],
        description: product.title,
      });
      router.refresh();
    } catch {
      showToast({
        title: "Network error",
        description: "Unable to complete product operation.",
      });
    } finally {
      setPendingProductId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    try {
      const response = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: deleteTarget.id }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          title: "Delete failed",
          description: extractErrorMessage(payload, "Could not delete product."),
        });
        return;
      }

      showToast({
        tone: "success",
        title: "Product deleted",
        description: deleteTarget.title,
      });
      setDeleteTarget(null);
      router.refresh();
    } catch {
      showToast({
        title: "Network error",
        description: "Unable to delete product.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="dd-text-page-heading text-foreground">Product Catalogue</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage affiliate feed products, manual curated finds, and owned
              first-party SKUs ({total} matching entries).
            </p>
          </div>
          <Button asChild className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]">
            <Link href="/admin/products/new">
              <PlusSquare className="size-4" aria-hidden="true" />
              Add Product
            </Link>
          </Button>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        >
          <div className="space-y-1">
            <label htmlFor="prod-search" className="text-xs font-semibold">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="prod-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Title, slug, internal SKU"
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-type" className="text-xs font-semibold">
              Product Type
            </label>
            <select
              id="prod-type"
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="ALL">All types</option>
              <option value="AFFILIATE">AFFILIATE</option>
              <option value="MANUAL">MANUAL</option>
              <option value="OWNED">OWNED</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-status" className="text-xs font-semibold">
              Publishing Status
            </label>
            <select
              id="prod-status"
              value={publishingStatus}
              onChange={(e) => setPublishingStatus(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="prod-featured" className="text-xs font-semibold">
              Placement Tier
            </label>
            <select
              id="prod-featured"
              value={featuredStatus}
              onChange={(e) => setFeaturedStatus(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="ALL">All tiers</option>
              <option value="HERO">HERO</option>
              <option value="FEATURED">FEATURED</option>
              <option value="TRENDING">TRENDING</option>
              <option value="NONE">NONE</option>
            </select>
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
            >
              <Filter className="size-3.5" aria-hidden="true" />
              Apply
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQ("");
                setProductType("ALL");
                setPublishingStatus("ALL");
                setFeaturedStatus("ALL");
                router.push("/admin/products");
              }}
            >
              Clear
            </Button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5">
        {items.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              No products matched your filters.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Create a new manual, affiliate, or owned product entry to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Product</th>
                  <th className="py-2 pr-3 font-semibold">Type &amp; Tier</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Pricing &amp; Stock</th>
                  <th className="py-2 pr-3 font-semibold">Updated</th>
                  <th className="py-2 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((product) => {
                  const primaryImage =
                    product.images.find((img) => img.is_primary) ?? product.images[0];
                  const thumbUrl = primaryImage
                    ? (resolveStoragePublicUrl(
                        supabaseUrl,
                        primaryImage.storage_bucket,
                        primaryImage.storage_path,
                      ) ?? primaryImage.external_url)
                    : null;
                  const offer = product.offers[0] ?? null;
                  const isBusy = pendingProductId === product.id;

                  return (
                    <tr key={product.id}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-[#F7FAFD]">
                            {thumbUrl ? (
                              <Image
                                src={thumbUrl}
                                alt={primaryImage?.alt_text ?? product.title}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-[10px] font-semibold text-muted-foreground">
                                No IMG
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="line-clamp-1 font-semibold text-foreground hover:text-[#2C6B9E] hover:underline"
                            >
                              {product.title}
                            </Link>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              /{product.slug}
                              {product.internal_sku ? ` • ${product.internal_sku}` : ""}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {product.brand?.name ?? "Unbranded"} •{" "}
                              {product.category?.name ?? "Uncategorized"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 pr-3">
                        <div className="flex flex-col gap-1">
                          <Badge variant="outline">{product.product_type}</Badge>
                          {product.featured_status !== "NONE" ? (
                            <Badge variant="secondary">{product.featured_status}</Badge>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3 pr-3">
                        <span
                          className={
                            product.publishing_status === "PUBLISHED"
                              ? "inline-flex items-center gap-1 font-semibold text-[#16865B]"
                              : product.publishing_status === "ARCHIVED"
                                ? "font-medium text-muted-foreground"
                                : "font-semibold text-[#9A6700]"
                          }
                        >
                          {product.publishing_status}
                        </span>
                      </td>

                      <td className="py-3 pr-3">
                        {offer ? (
                          <div className="space-y-0.5">
                            <p className="font-mono font-semibold text-foreground">
                              {formatInrAmount(offer.selling_price)}
                              {offer.mrp && offer.mrp > offer.selling_price ? (
                                <span className="ml-1.5 text-[11px] text-muted-foreground line-through">
                                  {formatInrAmount(offer.mrp)}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {offer.stock_status}
                              {offer.discount_percent
                                ? ` • ${offer.discount_percent}% off`
                                : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No offer</span>
                        )}
                      </td>

                      <td className="py-3 pr-3 whitespace-nowrap text-muted-foreground">
                        {formatAdminTimestamp(product.updated_at)}
                      </td>

                      <td className="py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button asChild size="xs" variant="outline">
                            <Link href={`/admin/products/${product.id}`}>
                              <FileEdit className="size-3" aria-hidden="true" />
                              Edit
                            </Link>
                          </Button>

                          {product.publishing_status !== "PUBLISHED" ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleQuickAction(product, "PUBLISH")}
                            >
                              {isBusy ? (
                                <Loader2
                                  className="size-3 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="size-3 text-[#16865B]"
                                  aria-hidden="true"
                                />
                              )}
                              Publish
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleQuickAction(product, "UNPUBLISH")}
                            >
                              <Undo2 className="size-3" aria-hidden="true" />
                              Unpublish
                            </Button>
                          )}

                          {product.publishing_status !== "ARCHIVED" ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleQuickAction(product, "ARCHIVE")}
                            >
                              <Archive className="size-3" aria-hidden="true" />
                              Archive
                            </Button>
                          ) : null}

                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleQuickAction(product, "DUPLICATE")}
                          >
                            <Copy className="size-3" aria-hidden="true" />
                            Duplicate
                          </Button>

                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(product)}
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          basePath="/admin/products"
          queryParams={{
            q: filters.q || undefined,
            productType:
              filters.productType !== "ALL" ? filters.productType : undefined,
            publishingStatus:
              filters.publishingStatus !== "ALL" ? filters.publishingStatus : undefined,
            featuredStatus:
              filters.featuredStatus !== "ALL" ? filters.featuredStatus : undefined,
          }}
        />
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
        title="Confirm Permanent Product Deletion"
        description="Deleting a product removes its variants, images, tags, and offers. Use Archive instead if you want to preserve historical references."
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE] p-3 text-xs text-[#7D1D1D]">
              <p className="font-semibold">{deleteTarget.title}</p>
              <p className="mt-0.5 font-mono">/{deleteTarget.slug}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Deleting…
                  </>
                ) : (
                  "Delete Permanently"
                )}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
