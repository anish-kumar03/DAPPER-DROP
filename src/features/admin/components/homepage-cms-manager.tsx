"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  FileEdit,
  LayoutTemplate,
  Loader2,
  PlusSquare,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { AdminMediaUploader } from "@/features/admin/components/media-uploader";
import {
  extractErrorMessage,
  formatAdminTimestamp,
  fromDatetimeLocalValue,
  parseHomepageSectionConfig,
  resolveStoragePublicUrl,
  slugifyValue,
  toDatetimeLocalValue,
} from "@/features/admin/utils/formatters";
import type { BannerRow, HomepageSectionRow } from "@/repositories/admin.repository";
import type { BrandRow } from "@/repositories/brand.repository";
import type { AdminProductDetailed } from "@/repositories/product.repository";

interface HomepageCmsManagerProps {
  sections: HomepageSectionRow[];
  banners: BannerRow[];
  brands: BrandRow[];
  products: AdminProductDetailed[];
  supabaseUrl: string;
}

export function HomepageCmsManager({
  sections,
  banners,
  brands,
  products,
  supabaseUrl,
}: HomepageCmsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Banner modal state
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [bannerId, setBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerSlug, setBannerSlug] = useState("");
  const [bannerSubtitle, setBannerSubtitle] = useState("");
  const [bannerCtaLabel, setBannerCtaLabel] = useState("Explore Drops");
  const [bannerCtaHref, setBannerCtaHref] = useState("/deals");
  const [bannerStorageBucket, setBannerStorageBucket] = useState<string | null>(null);
  const [bannerStoragePath, setBannerStoragePath] = useState("");
  const [bannerPlacement, setBannerPlacement] = useState<
    "HERO" | "DEPARTMENT" | "PROMO"
  >("HERO");
  const [bannerStatus, setBannerStatus] = useState<"DRAFT" | "PUBLISHED" | "ARCHIVED">(
    "DRAFT",
  );
  const [bannerSortOrder, setBannerSortOrder] = useState("0");
  const [bannerStartsAt, setBannerStartsAt] = useState("");
  const [bannerEndsAt, setBannerEndsAt] = useState("");
  const [bannerIsSponsored, setBannerIsSponsored] = useState(false);
  const [bannerSponsorName, setBannerSponsorName] = useState("");
  const [bannerSponsorDisclosure, setBannerSponsorDisclosure] = useState("");
  const [bannerCampaignCode, setBannerCampaignCode] = useState("");
  const [deleteBannerTarget, setDeleteBannerTarget] = useState<BannerRow | null>(null);

  // Section modal state
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [sectionKey, setSectionKey] = useState("featured-deals");
  const [sectionIsNew, setSectionIsNew] = useState(false);
  const [sectionOrder, setSectionOrder] = useState("1");
  const [sectionEnabled, setSectionEnabled] = useState(true);
  const [sectionEyebrow, setSectionEyebrow] = useState("");
  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionSubtitle, setSectionSubtitle] = useState("");
  const [sectionCtaLabel, setSectionCtaLabel] = useState("");
  const [sectionCtaHref, setSectionCtaHref] = useState("");
  const [sectionMaxItems, setSectionMaxItems] = useState("4");
  const [sectionStartsAt, setSectionStartsAt] = useState("");
  const [sectionEndsAt, setSectionEndsAt] = useState("");
  const [heroBannerSlug, setHeroBannerSlug] = useState("");
  const [pinnedProductIds, setPinnedProductIds] = useState<string[]>([]);
  const [spotlightBrandIds, setSpotlightBrandIds] = useState<string[]>([]);
  const [collectionSlugsText, setCollectionSlugsText] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function openNewBanner() {
    setBannerId(null);
    setBannerTitle("");
    setBannerSlug("");
    setBannerSubtitle("");
    setBannerCtaLabel("Explore Drops");
    setBannerCtaHref("/deals");
    setBannerStorageBucket("promotional-banners");
    setBannerStoragePath("");
    setBannerPlacement("HERO");
    setBannerStatus("DRAFT");
    setBannerSortOrder(String(banners.length + 1));
    setBannerStartsAt("");
    setBannerEndsAt("");
    setBannerIsSponsored(false);
    setBannerSponsorName("");
    setBannerSponsorDisclosure("");
    setBannerCampaignCode("");
    setErrorMessage(null);
    setBannerModalOpen(true);
  }

  function openEditBanner(banner: BannerRow) {
    setBannerId(banner.id);
    setBannerTitle(banner.title);
    setBannerSlug(banner.slug);
    setBannerSubtitle(banner.subtitle ?? "");
    setBannerCtaLabel(banner.cta_label ?? "");
    setBannerCtaHref(banner.cta_href ?? "");
    setBannerStorageBucket(banner.storage_bucket ?? "promotional-banners");
    setBannerStoragePath(banner.storage_path ?? "");
    setBannerPlacement(
      banner.placement === "DEPARTMENT" || banner.placement === "PROMO"
        ? banner.placement
        : "HERO",
    );
    setBannerStatus(banner.publishing_status);
    setBannerSortOrder(String(banner.sort_order));
    setBannerStartsAt(toDatetimeLocalValue(banner.starts_at));
    setBannerEndsAt(toDatetimeLocalValue(banner.ends_at));
    setBannerIsSponsored(banner.is_sponsored);
    setBannerSponsorName(banner.sponsor_name ?? "");
    setBannerSponsorDisclosure(banner.sponsorship_disclosure ?? "");
    setBannerCampaignCode(banner.campaign_code ?? "");
    setErrorMessage(null);
    setBannerModalOpen(true);
  }

  function openNewSection() {
    setSectionIsNew(true);
    setSectionKey("brand-spotlight");
    setSectionOrder(String(sections.length + 1));
    setSectionEnabled(true);
    setSectionEyebrow("");
    setSectionTitle("");
    setSectionSubtitle("");
    setSectionCtaLabel("Browse All");
    setSectionCtaHref("/deals");
    setSectionMaxItems("6");
    setSectionStartsAt("");
    setSectionEndsAt("");
    setHeroBannerSlug("");
    setPinnedProductIds([]);
    setSpotlightBrandIds([]);
    setCollectionSlugsText("");
    setErrorMessage(null);
    setSectionModalOpen(true);
  }

  function openEditSection(section: HomepageSectionRow) {
    const parsedConfig = parseHomepageSectionConfig(section.config);
    setSectionIsNew(false);
    setSectionKey(section.section_key);
    setSectionOrder(String(section.display_order));
    setSectionEnabled(section.is_enabled);
    setSectionEyebrow(section.eyebrow ?? "");
    setSectionTitle(section.title);
    setSectionSubtitle(section.subtitle ?? "");
    setSectionCtaLabel(section.cta_label ?? "");
    setSectionCtaHref(section.cta_href ?? "");
    setSectionMaxItems(String(section.max_items));
    setSectionStartsAt(toDatetimeLocalValue(section.starts_at));
    setSectionEndsAt(toDatetimeLocalValue(section.ends_at));
    setHeroBannerSlug(parsedConfig.heroBannerSlug);
    setPinnedProductIds(parsedConfig.pinnedProductIds);
    setSpotlightBrandIds(parsedConfig.spotlightBrandIds);
    setCollectionSlugsText(parsedConfig.pinnedCollectionSlugs.join(", "));
    setErrorMessage(null);
    setSectionModalOpen(true);
  }

  async function handleSaveBanner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/homepage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(bannerId ? { id: bannerId } : {}),
          slug: bannerSlug.trim(),
          title: bannerTitle.trim(),
          subtitle: bannerSubtitle.trim() || null,
          ctaLabel: bannerCtaLabel.trim() || null,
          ctaHref: bannerCtaHref.trim() || null,
          storageBucket: bannerStoragePath.trim()
            ? (bannerStorageBucket ?? "promotional-banners")
            : null,
          storagePath: bannerStoragePath.trim() || null,
          placement: bannerPlacement,
          publishingStatus: bannerStatus,
          sortOrder: Number(bannerSortOrder) || 0,
          startsAt: fromDatetimeLocalValue(bannerStartsAt),
          endsAt: fromDatetimeLocalValue(bannerEndsAt),
          isSponsored: bannerIsSponsored,
          sponsorName: bannerSponsorName.trim() || null,
          sponsorshipDisclosure: bannerSponsorDisclosure.trim() || null,
          campaignCode: bannerCampaignCode.trim() || null,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, "Failed to save banner."));
        return;
      }

      showToast({
        tone: "success",
        title: bannerId ? "Banner updated" : "Banner created",
        description: bannerTitle.trim(),
      });
      setBannerModalOpen(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving banner.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDeleteBanner() {
    if (!deleteBannerTarget) {
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/homepage", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bannerId: deleteBannerTarget.id }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          title: "Banner delete failed",
          description: extractErrorMessage(payload, "Could not delete banner."),
        });
        return;
      }
      showToast({
        tone: "success",
        title: "Banner deleted",
        description: deleteBannerTarget.title,
      });
      setDeleteBannerTarget(null);
      router.refresh();
    } catch {
      showToast({ title: "Network error while deleting banner" });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    const pinnedCollectionSlugs = collectionSlugsText
      .split(",")
      .map((s) => slugifyValue(s))
      .filter((s) => s.length > 0);

    try {
      const response = await fetch("/api/admin/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionKey: sectionKey.trim(),
          displayOrder: Number(sectionOrder) || 0,
          isEnabled: sectionEnabled,
          eyebrow: sectionEyebrow.trim() || null,
          title: sectionTitle.trim(),
          subtitle: sectionSubtitle.trim() || null,
          ctaLabel: sectionCtaLabel.trim() || null,
          ctaHref: sectionCtaHref.trim() || null,
          maxItems: Number(sectionMaxItems) || 4,
          startsAt: fromDatetimeLocalValue(sectionStartsAt),
          endsAt: fromDatetimeLocalValue(sectionEndsAt),
          config: {
            ...(heroBannerSlug.trim() ? { heroBannerSlug: heroBannerSlug.trim() } : {}),
            pinnedProductIds,
            spotlightBrandIds,
            pinnedCollectionSlugs,
          },
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, "Failed to update section."));
        return;
      }

      showToast({
        tone: "success",
        title: "Homepage section saved",
        description: `${sectionTitle.trim()} (${sectionKey.trim()})`,
      });
      setSectionModalOpen(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving homepage section.");
    } finally {
      setIsSaving(false);
    }
  }

  function toggleSelection(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
  }

  const bannerPreviewUrl = resolveStoragePublicUrl(
    supabaseUrl,
    bannerStorageBucket ?? "promotional-banners",
    bannerStoragePath || null,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Homepage Merchandising CMS
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Control banner ordering, hero campaigns, featured deals, trending
              collections, brand spotlight placements, visibility, and publishing
              schedules.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={openNewSection}>
              <LayoutTemplate className="size-4" aria-hidden="true" />
              Configure Section
            </Button>
            <Button
              type="button"
              onClick={openNewBanner}
              className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
            >
              <PlusSquare className="size-4" aria-hidden="true" />
              New Banner
            </Button>
          </div>
        </div>
      </div>

      {/* Banners Table */}
      <section className="space-y-3 rounded-2xl border border-border bg-white p-5">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Promotional &amp; Hero Banners ({banners.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            Promotional campaign artwork stored in `promotional-banners` stays isolated
            from verified retailer product photographs.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Order</th>
                <th className="py-2 pr-3 font-semibold">Banner</th>
                <th className="py-2 pr-3 font-semibold">Placement</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Schedule Window</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {banners.map((banner) => {
                const thumbUrl = resolveStoragePublicUrl(
                  supabaseUrl,
                  banner.storage_bucket,
                  banner.storage_path,
                );
                return (
                  <tr key={banner.id}>
                    <td className="py-3 pr-3 font-mono">{banner.sort_order}</td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="relative flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[#F7FAFD]">
                          {thumbUrl ? (
                            <Image
                              src={thumbUrl}
                              alt={banner.title}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <Sparkles
                              className="size-4 text-[#2C6B9E]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {banner.title}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {banner.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge variant="outline">{banner.placement}</Badge>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={
                          banner.publishing_status === "PUBLISHED"
                            ? "font-semibold text-[#16865B]"
                            : "font-semibold text-[#9A6700]"
                        }
                      >
                        {banner.publishing_status}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-[11px] text-muted-foreground">
                      {banner.starts_at || banner.ends_at
                        ? `${formatAdminTimestamp(banner.starts_at)} → ${formatAdminTimestamp(banner.ends_at)}`
                        : "Always active"}
                    </td>
                    <td className="py-3">
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => openEditBanner(banner)}
                        >
                          <FileEdit className="size-3" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          onClick={() => setDeleteBannerTarget(banner)}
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
      </section>

      {/* Sections Table */}
      <section className="space-y-3 rounded-2xl border border-border bg-white p-5">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Homepage Sections &amp; Merchandising Slots ({sections.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            Pin hero banners, spotlight brands, trending collections, and featured
            products with visibility and start/end dates.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Order</th>
                <th className="py-2 pr-3 font-semibold">Section Key</th>
                <th className="py-2 pr-3 font-semibold">
                  Title &amp; Placement Config
                </th>
                <th className="py-2 pr-3 font-semibold">Visibility</th>
                <th className="py-2 pr-3 font-semibold">Schedule</th>
                <th className="py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sections.map((section) => {
                const cfg = parseHomepageSectionConfig(section.config);
                return (
                  <tr key={section.id}>
                    <td className="py-3 pr-3 font-mono">{section.display_order}</td>
                    <td className="py-3 pr-3 font-mono text-[#2C6B9E]">
                      {section.section_key}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-foreground">{section.title}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                        <span>max {section.max_items}</span>
                        {cfg.heroBannerSlug ? (
                          <Badge variant="outline">banner: {cfg.heroBannerSlug}</Badge>
                        ) : null}
                        {cfg.pinnedProductIds.length > 0 ? (
                          <Badge variant="outline">
                            {cfg.pinnedProductIds.length} pinned deals
                          </Badge>
                        ) : null}
                        {cfg.spotlightBrandIds.length > 0 ? (
                          <Badge variant="outline">
                            {cfg.spotlightBrandIds.length} spotlight brands
                          </Badge>
                        ) : null}
                        {cfg.pinnedCollectionSlugs.length > 0 ? (
                          <Badge variant="outline">
                            collections: {cfg.pinnedCollectionSlugs.join(", ")}
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge variant={section.is_enabled ? "outline" : "secondary"}>
                        {section.is_enabled ? "Visible" : "Hidden"}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3 text-[11px] text-muted-foreground">
                      {section.starts_at || section.ends_at
                        ? `${formatAdminTimestamp(section.starts_at)} → ${formatAdminTimestamp(section.ends_at)}`
                        : "Always visible"}
                    </td>
                    <td className="py-3">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => openEditSection(section)}
                      >
                        <FileEdit className="size-3" aria-hidden="true" />
                        Configure
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Banner Editor Modal */}
      <Modal
        open={bannerModalOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setBannerModalOpen(false);
          }
        }}
        title={bannerId ? "Edit Campaign Banner" : "Create Campaign Banner"}
        description="Configure placement, promotional artwork upload, visibility, and publishing window."
        className="max-w-xl"
      >
        <form onSubmit={handleSaveBanner} className="space-y-4">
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
              <label htmlFor="ban-title" className="text-xs font-semibold">
                Title *
              </label>
              <Input
                id="ban-title"
                required
                value={bannerTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setBannerTitle(val);
                  if (!bannerId) {
                    setBannerSlug(slugifyValue(val));
                  }
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-slug" className="text-xs font-semibold">
                Slug *
              </label>
              <Input
                id="ban-slug"
                required
                value={bannerSlug}
                onChange={(e) => setBannerSlug(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-placement" className="text-xs font-semibold">
                Placement
              </label>
              <select
                id="ban-placement"
                value={bannerPlacement}
                onChange={(e) =>
                  setBannerPlacement(e.target.value as "HERO" | "DEPARTMENT" | "PROMO")
                }
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
              >
                <option value="HERO">HERO</option>
                <option value="DEPARTMENT">DEPARTMENT</option>
                <option value="PROMO">PROMO</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="ban-status" className="text-xs font-semibold">
                  Status
                </label>
                <select
                  id="ban-status"
                  value={bannerStatus}
                  onChange={(e) =>
                    setBannerStatus(
                      e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                    )
                  }
                  className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ban-order" className="text-xs font-semibold">
                  Order
                </label>
                <Input
                  id="ban-order"
                  type="number"
                  min={0}
                  value={bannerSortOrder}
                  onChange={(e) => setBannerSortOrder(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-cta-label" className="text-xs font-semibold">
                CTA Label
              </label>
              <Input
                id="ban-cta-label"
                value={bannerCtaLabel}
                onChange={(e) => setBannerCtaLabel(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-cta-href" className="text-xs font-semibold">
                CTA Link
              </label>
              <Input
                id="ban-cta-href"
                value={bannerCtaHref}
                onChange={(e) => setBannerCtaHref(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-starts" className="text-xs font-semibold">
                Starts At
              </label>
              <Input
                id="ban-starts"
                type="datetime-local"
                value={bannerStartsAt}
                onChange={(e) => setBannerStartsAt(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ban-ends" className="text-xs font-semibold">
                Ends At
              </label>
              <Input
                id="ban-ends"
                type="datetime-local"
                value={bannerEndsAt}
                onChange={(e) => setBannerEndsAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ban-subtitle" className="text-xs font-semibold">
              Subtitle
            </label>
            <Input
              id="ban-subtitle"
              value={bannerSubtitle}
              onChange={(e) => setBannerSubtitle(e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-amber-950">
              <input
                type="checkbox"
                checked={bannerIsSponsored}
                onChange={(e) => setBannerIsSponsored(e.target.checked)}
                className="size-4 accent-[#172B40]"
              />
              <span>
                Mark as Sponsored Brand Banner (renders explicit Sponsored badge)
              </span>
            </label>
            {bannerIsSponsored ? (
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  value={bannerSponsorName}
                  onChange={(e) => setBannerSponsorName(e.target.value)}
                  placeholder="Sponsor brand name"
                />
                <Input
                  value={bannerCampaignCode}
                  onChange={(e) => setBannerCampaignCode(e.target.value)}
                  placeholder="Campaign code"
                />
                <Input
                  value={bannerSponsorDisclosure}
                  onChange={(e) => setBannerSponsorDisclosure(e.target.value)}
                  placeholder="Custom sponsorship note"
                />
              </div>
            ) : null}
          </div>

          <AdminMediaUploader
            bucket="promotional-banners"
            entitySlug={bannerSlug || bannerTitle || "banner"}
            label="Promotional Campaign Graphic (promotional-banners)"
            accept="image/jpeg,image/png,image/webp"
            helperText="Kept strictly separated from product SKU photographs."
            onUploaded={(asset) => {
              setBannerStorageBucket(asset.bucket);
              setBannerStoragePath(asset.path);
            }}
          />

          {bannerPreviewUrl ? (
            <div className="relative h-28 w-full overflow-hidden rounded-xl border border-border bg-[#F7FAFD]">
              <Image
                src={bannerPreviewUrl}
                alt={bannerTitle || "Campaign banner preview"}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setBannerModalOpen(false)}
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
                "Save Banner"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Section Editor Modal */}
      <Modal
        open={sectionModalOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setSectionModalOpen(false);
          }
        }}
        title={
          sectionIsNew
            ? "Configure New Homepage Section"
            : `Configure Section: ${sectionKey}`
        }
        description="Set display ordering, visibility schedule, hero campaign, spotlight brands, and product placements."
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveSection} className="space-y-4">
          {errorMessage ? (
            <p
              role="alert"
              className="rounded-xl border border-[#E65C5C]/40 bg-[#FDEEEE] px-3 py-2 text-xs text-[#7D1D1D]"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="sec-key" className="text-xs font-semibold">
                Section Key *
              </label>
              <Input
                id="sec-key"
                required
                disabled={!sectionIsNew}
                value={sectionKey}
                onChange={(e) => setSectionKey(e.target.value)}
                placeholder="brand-spotlight"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-order" className="text-xs font-semibold">
                Display Order
              </label>
              <Input
                id="sec-order"
                type="number"
                min={0}
                value={sectionOrder}
                onChange={(e) => setSectionOrder(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-max" className="text-xs font-semibold">
                Max Items
              </label>
              <Input
                id="sec-max"
                type="number"
                min={1}
                max={24}
                value={sectionMaxItems}
                onChange={(e) => setSectionMaxItems(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="sec-title" className="text-xs font-semibold">
                Section Heading *
              </label>
              <Input
                id="sec-title"
                required
                value={sectionTitle}
                onChange={(e) => setSectionTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-eyebrow" className="text-xs font-semibold">
                Eyebrow Label
              </label>
              <Input
                id="sec-eyebrow"
                value={sectionEyebrow}
                onChange={(e) => setSectionEyebrow(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-starts" className="text-xs font-semibold">
                Schedule Start
              </label>
              <Input
                id="sec-starts"
                type="datetime-local"
                value={sectionStartsAt}
                onChange={(e) => setSectionStartsAt(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-ends" className="text-xs font-semibold">
                Schedule End
              </label>
              <Input
                id="sec-ends"
                type="datetime-local"
                value={sectionEndsAt}
                onChange={(e) => setSectionEndsAt(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-hero-banner" className="text-xs font-semibold">
                Hero Campaign Banner Link
              </label>
              <select
                id="sec-hero-banner"
                value={heroBannerSlug}
                onChange={(e) => setHeroBannerSlug(e.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm"
              >
                <option value="">None</option>
                {banners.map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.title} ({b.placement})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="sec-collections" className="text-xs font-semibold">
                Trending Collection Slugs
              </label>
              <Input
                id="sec-collections"
                value={collectionSlugsText}
                onChange={(e) => setCollectionSlugsText(e.target.value)}
                placeholder="monsoon-essentials, crisp-linen-edits"
              />
            </div>
          </div>

          {brands.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold">Brand Spotlight Selection</p>
              <div className="grid max-h-28 gap-1.5 overflow-y-auto rounded-xl border border-border bg-[#F7FAFD] p-2.5 sm:grid-cols-3">
                {brands.map((brand) => (
                  <label
                    key={brand.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={spotlightBrandIds.includes(brand.id)}
                      onChange={() =>
                        setSpotlightBrandIds((prev) => toggleSelection(prev, brand.id))
                      }
                      className="size-3.5 accent-[#2C6B9E]"
                    />
                    <span className="truncate">{brand.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {products.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold">
                Pinned Product Placements ({pinnedProductIds.length} selected)
              </p>
              <div className="grid max-h-32 gap-1.5 overflow-y-auto rounded-xl border border-border bg-[#F7FAFD] p-2.5 sm:grid-cols-2">
                {products.map((prod) => (
                  <label
                    key={prod.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={pinnedProductIds.includes(prod.id)}
                      onChange={() =>
                        setPinnedProductIds((prev) => toggleSelection(prev, prod.id))
                      }
                      className="size-3.5 accent-[#2C6B9E]"
                    />
                    <span className="truncate">{prod.title}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={sectionEnabled}
              onChange={(e) => setSectionEnabled(e.target.checked)}
              className="size-4 accent-[#2C6B9E]"
            />
            Section visible on homepage
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setSectionModalOpen(false)}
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
                "Save Section"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteBannerTarget)}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setDeleteBannerTarget(null);
          }
        }}
        title="Delete Banner"
        description="Removes the banner entry cleanly from the homepage CMS."
      >
        {deleteBannerTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-foreground">
              Delete banner <strong>{deleteBannerTarget.title}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setDeleteBannerTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSaving}
                onClick={handleConfirmDeleteBanner}
              >
                Delete Banner
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
