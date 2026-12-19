"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FileEdit, FolderTree, Loader2, PlusSquare, Trash2 } from "lucide-react";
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
import type { CategoryRow } from "@/repositories/category.repository";

interface CategoriesManagerProps {
  categories: CategoryRow[];
  supabaseUrl: string;
}

type DepartmentValue = "clothing" | "shoes" | "accessories" | "grooming";

export function CategoriesManager({ categories, supabaseUrl }: CategoriesManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [department, setDepartment] = useState<DepartmentValue>("clothing");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [iconName, setIconName] = useState("");
  const [artworkBucket, setArtworkBucket] = useState<string | null>(null);
  const [artworkPath, setArtworkPath] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  function openCreateModal() {
    setEditingId(null);
    setName("");
    setSlug("");
    setDepartment("clothing");
    setParentId("");
    setDescription("");
    setIconName("");
    setArtworkBucket(null);
    setArtworkPath("");
    setSortOrder("0");
    setIsActive(true);
    setErrorMessage(null);
    setModalOpen(true);
  }

  function openEditModal(category: CategoryRow) {
    setEditingId(category.id);
    setName(category.name);
    setSlug(category.slug);
    setDepartment(
      category.department === "shoes" ||
        category.department === "accessories" ||
        category.department === "grooming"
        ? category.department
        : "clothing",
    );
    setParentId(category.parent_id ?? "");
    setDescription(category.description ?? "");
    setIconName(category.icon_name ?? "");
    setArtworkBucket(category.artwork_storage_bucket);
    setArtworkPath(category.artwork_storage_path ?? "");
    setSortOrder(String(category.sort_order));
    setIsActive(category.is_active);
    setErrorMessage(null);
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          parentId: parentId || null,
          slug: slug.trim(),
          name: name.trim(),
          department,
          description: description.trim() || null,
          iconName: iconName.trim() || null,
          artworkStorageBucket: artworkPath.trim()
            ? (artworkBucket ?? "category-artwork")
            : null,
          artworkStoragePath: artworkPath.trim() || null,
          sortOrder: Number(sortOrder) || 0,
          isActive,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, "Failed to save category."));
        return;
      }

      showToast({
        tone: "success",
        title: editingId ? "Category updated" : "Category created",
        description: name.trim(),
      });
      setModalOpen(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving category.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(category: CategoryRow) {
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: category.id,
          parentId: category.parent_id,
          slug: category.slug,
          name: category.name,
          department: category.department,
          description: category.description,
          iconName: category.icon_name,
          artworkStorageBucket: category.artwork_storage_bucket,
          artworkStoragePath: category.artwork_storage_path,
          sortOrder: category.sort_order,
          isActive: !category.is_active,
        }),
      });
      if (!response.ok) {
        showToast({ title: "Unable to toggle category status" });
        return;
      }
      showToast({
        tone: "success",
        title: category.is_active ? "Category disabled" : "Category enabled",
        description: category.name,
      });
      router.refresh();
    } catch {
      showToast({ title: "Network error while updating category" });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: deleteTarget.id }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          title: "Cannot delete category",
          description: extractErrorMessage(
            payload,
            "Ensure no products or subcategories still reference this category.",
          ),
        });
        return;
      }

      showToast({
        tone: "success",
        title: "Category deleted",
        description: deleteTarget.name,
      });
      setDeleteTarget(null);
      router.refresh();
    } catch {
      showToast({ title: "Network error while deleting category" });
    } finally {
      setIsSaving(false);
    }
  }

  const previewArtworkUrl = resolveStoragePublicUrl(
    supabaseUrl,
    artworkBucket ?? "category-artwork",
    artworkPath || null,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Category Management
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure parent hierarchies, ordering, visibility toggles, and uploaded
              category artwork ({categories.length} categories).
            </p>
          </div>
          <Button
            type="button"
            onClick={openCreateModal}
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            <PlusSquare className="size-4" aria-hidden="true" />
            New Category
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Category</th>
                <th className="py-2 pr-3 font-semibold">Department</th>
                <th className="py-2 pr-3 font-semibold">Parent</th>
                <th className="py-2 pr-3 font-semibold">Order</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {categories.map((cat) => {
                const parent = cat.parent_id ? categoryById.get(cat.parent_id) : null;
                const artUrl = resolveStoragePublicUrl(
                  supabaseUrl,
                  cat.artwork_storage_bucket,
                  cat.artwork_storage_path,
                );
                return (
                  <tr key={cat.id}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[#F7FAFD]">
                          {artUrl ? (
                            <Image
                              src={artUrl}
                              alt={cat.name}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <FolderTree
                              className="size-4 text-[#2C6B9E]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{cat.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            /{cat.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 capitalize">{cat.department}</td>
                    <td className="py-3 pr-3 text-muted-foreground">
                      {parent ? parent.name : "Root"}
                    </td>
                    <td className="py-3 pr-3 font-mono">{cat.sort_order}</td>
                    <td className="py-3 pr-3">
                      <Badge variant={cat.is_active ? "outline" : "secondary"}>
                        {cat.is_active ? "Enabled" : "Disabled"}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => openEditModal(cat)}
                        >
                          <FileEdit className="size-3" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => handleToggleActive(cat)}
                        >
                          {cat.is_active ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          onClick={() => setDeleteTarget(cat)}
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
      </div>

      <Modal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setModalOpen(false);
          }
        }}
        title={editingId ? "Edit Category" : "Create Category"}
        description="Assign hierarchy placement, sort order, visibility, and optional campaign artwork."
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
              <label htmlFor="cat-name" className="text-xs font-semibold">
                Name *
              </label>
              <Input
                id="cat-name"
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
              <label htmlFor="cat-slug" className="text-xs font-semibold">
                Slug *
              </label>
              <Input
                id="cat-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="cat-dept" className="text-xs font-semibold">
                Department *
              </label>
              <select
                id="cat-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as DepartmentValue)}
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
              >
                <option value="clothing">clothing</option>
                <option value="shoes">shoes</option>
                <option value="accessories">accessories</option>
                <option value="grooming">grooming</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="cat-parent" className="text-xs font-semibold">
                Parent Category
              </label>
              <select
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
              >
                <option value="">Root (Top-level)</option>
                {categories
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.department} — {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="cat-order" className="text-xs font-semibold">
                Sort Order
              </label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="cat-icon" className="text-xs font-semibold">
                Lucide Icon Name
              </label>
              <Input
                id="cat-icon"
                value={iconName}
                onChange={(e) => setIconName(e.target.value)}
                placeholder="Shirt"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="cat-desc" className="text-xs font-semibold">
              Description
            </label>
            <Input
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <AdminMediaUploader
            bucket="category-artwork"
            entitySlug={slug || name || "category"}
            label="Category Artwork (Supabase Storage)"
            helperText="Upload JPEG, PNG, WebP, or AVIF up to 5 MB."
            onUploaded={(asset) => {
              setArtworkBucket(asset.bucket);
              setArtworkPath(asset.path);
            }}
          />

          {previewArtworkUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-[#F7FAFD] p-2.5 text-xs">
              <div className="relative size-12 overflow-hidden rounded-lg border border-border bg-white">
                <Image
                  src={previewArtworkUrl}
                  alt={name || "Category artwork"}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <p className="truncate font-mono text-[11px] text-[#2C6B9E]">
                {artworkBucket}/{artworkPath}
              </p>
            </div>
          ) : null}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 accent-[#2C6B9E]"
            />
            Category enabled on storefront
          </label>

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
                "Save Category"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setDeleteTarget(null);
          }
        }}
        title="Delete Category"
        description="Categories linked to active products cannot be deleted directly."
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-foreground">
              Delete <strong>{deleteTarget.name}</strong> (
              <code>/{deleteTarget.slug}</code>)?
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSaving}
                onClick={handleConfirmDelete}
              >
                Delete Category
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
