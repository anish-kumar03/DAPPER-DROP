"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FileEdit,
  Loader2,
  PlusSquare,
  Sparkles,
  Tag,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { AdminMediaUploader } from "@/features/admin/components/media-uploader";
import {
  extractErrorMessage,
  resolveStoragePublicUrl,
  slugifyValue,
} from "@/features/admin/utils/formatters";
import type { BrandRow } from "@/repositories/brand.repository";

interface BrandsManagerProps {
  brands: BrandRow[];
  supabaseUrl: string;
}

export function BrandsManager({ brands, supabaseUrl }: BrandsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoStoragePath, setLogoStoragePath] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function openCreateModal() {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setWebsiteUrl("");
    setLogoStoragePath("");
    setIsFeatured(false);
    setIsActive(true);
    setErrorMessage(null);
    setModalOpen(true);
  }

  function openEditModal(brand: BrandRow) {
    setEditingId(brand.id);
    setName(brand.name);
    setSlug(brand.slug);
    setDescription(brand.description ?? "");
    setWebsiteUrl(brand.website_url ?? "");
    setLogoStoragePath(brand.logo_storage_path ?? "");
    setIsFeatured(brand.is_featured);
    setIsActive(brand.is_active);
    setErrorMessage(null);
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          websiteUrl: websiteUrl.trim() || null,
          logoStoragePath: logoStoragePath.trim() || null,
          isFeatured,
          isActive,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, "Failed to save brand."));
        return;
      }

      showToast({
        tone: "success",
        title: editingId ? "Brand updated" : "Brand created",
        description: name.trim(),
      });
      setModalOpen(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving brand.");
    } finally {
      setIsSaving(false);
    }
  }

  const logoPreviewUrl = resolveStoragePublicUrl(
    supabaseUrl,
    "brand-assets",
    logoStoragePath || null,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Brand Directory CMS
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage partner labels, verified logos (`brand-assets`), websites, and
              featured spotlight flags ({brands.length} brands).
            </p>
          </div>
          <Button
            type="button"
            onClick={openCreateModal}
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            <PlusSquare className="size-4" aria-hidden="true" />
            Add Brand
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Brand</th>
                <th className="py-2 pr-3 font-semibold">Website</th>
                <th className="py-2 pr-3 font-semibold">Featured</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {brands.map((brand) => {
                const logoUrl = resolveStoragePublicUrl(
                  supabaseUrl,
                  "brand-assets",
                  brand.logo_storage_path,
                );
                return (
                  <tr key={brand.id}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[#F7FAFD]">
                          {logoUrl ? (
                            <Image
                              src={logoUrl}
                              alt={`${brand.name} logo`}
                              fill
                              unoptimized
                              className="object-contain p-1"
                            />
                          ) : (
                            <Tag className="size-4 text-[#2C6B9E]" aria-hidden="true" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{brand.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            /{brand.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      {brand.website_url ? (
                        <a
                          href={brand.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#2C6B9E] hover:underline"
                        >
                          <span>Website</span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      {brand.is_featured ? (
                        <Badge variant="default">
                          <Sparkles className="size-3" aria-hidden="true" />
                          Featured
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">Standard</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge variant={brand.is_active ? "outline" : "secondary"}>
                        {brand.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => openEditModal(brand)}
                      >
                        <FileEdit className="size-3" aria-hidden="true" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setModalOpen(false);
          }
        }}
        title={editingId ? "Edit Brand" : "Add Brand"}
        description="Configure brand details, featured spotlight placement, and verified logo upload."
        className="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errorMessage ? (
            <p
              role="alert"
              className="rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] px-3 py-2 text-xs text-[#7D1D1D]"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="brand-name" className="text-xs font-semibold">
                Brand Name *
              </label>
              <Input
                id="brand-name"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingId) {
                    setSlug(slugifyValue(val));
                  }
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="brand-slug" className="text-xs font-semibold">
                Brand Slug *
              </label>
              <Input
                id="brand-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-url" className="text-xs font-semibold">
              Brand Website (HTTPS)
            </label>
            <Input
              id="brand-url"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-desc" className="text-xs font-semibold">
              Description
            </label>
            <textarea
              id="brand-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <AdminMediaUploader
            bucket="brand-assets"
            entitySlug={slug || name || "brand"}
            label="Brand Logo (brand-assets)"
            accept="image/svg+xml,image/png,image/webp"
            helperText="Sanitized SVG, PNG, or WebP up to 2 MB. Scripts inside SVGs are rejected."
            onUploaded={(asset) => setLogoStoragePath(asset.path)}
          />

          {logoPreviewUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-[#F7FAFD] p-2.5 text-xs">
              <div className="relative size-12 overflow-hidden rounded-lg border border-border bg-white">
                <Image
                  src={logoPreviewUrl}
                  alt={name || "Brand logo"}
                  fill
                  unoptimized
                  className="object-contain p-1"
                />
              </div>
              <p className="truncate font-mono text-[11px] text-[#2C6B9E]">
                brand-assets/{logoStoragePath}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-5 text-xs font-semibold">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              Featured brand spotlight
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              Brand active on site
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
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
                "Save Brand"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
