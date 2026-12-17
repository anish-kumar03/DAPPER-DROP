"use client";

import { useState } from "react";
import { Expand } from "lucide-react";
import { cn } from "cn";
import { Modal } from "@/components/ui/modal";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import type { StorefrontDepartment } from "@/types/domain";

interface ProductGalleryProps {
  title: string;
  department: StorefrontDepartment;
  subcategoryLabel: string;
}

const GALLERY_VIEWS = [
  { id: "front", label: "DEV FIXTURE • PRIMARY" },
  { id: "detail", label: "DEV FIXTURE • MATERIAL SPEC" },
  { id: "fit", label: "DEV FIXTURE • FIT GUIDE" },
  { id: "pack", label: "DEV FIXTURE • VERIFICATION" },
] as const;

export function ProductGallery({
  title,
  department,
  subcategoryLabel,
}: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const activeView = GALLERY_VIEWS[selectedIndex] ?? GALLERY_VIEWS[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-card p-4">
        <FixtureProductArtwork
          department={department}
          subcategoryLabel={subcategoryLabel}
          viewLabel={activeView.label}
        />

        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label={`Inspect ${title} fixture view in modal`}
          className="absolute right-6 bottom-6 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-[#EAF5FF]"
        >
          <Expand className="size-3.5" aria-hidden="true" />
          <span>Inspect view</span>
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {GALLERY_VIEWS.map((view, index) => {
          const active = index === selectedIndex;
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`Select view ${index + 1}`}
              aria-pressed={active}
              className={cn(
                "aspect-square overflow-hidden rounded-xl border p-1 transition-all",
                active
                  ? "border-[#66B3ED] ring-2 ring-[#8FC9F4]/50"
                  : "border-border opacity-80 hover:opacity-100",
              )}
            >
              <FixtureProductArtwork
                department={department}
                subcategoryLabel={subcategoryLabel}
                viewLabel={`0${index + 1}`}
              />
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Placeholder architectural schematic for Phase 02 UI verification. Real partner
        product photographs populate once marketplace API sync activates.
      </p>

      <Modal
        open={zoomOpen}
        onOpenChange={setZoomOpen}
        title={title}
        description={activeView.label}
      >
        <div className="aspect-square w-full">
          <FixtureProductArtwork
            department={department}
            subcategoryLabel={subcategoryLabel}
            viewLabel={activeView.label}
          />
        </div>
      </Modal>
    </div>
  );
}
