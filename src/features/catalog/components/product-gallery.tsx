"use client";

import Image from "next/image";
import { useState, type MouseEvent } from "react";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Rotate3d,
  ZoomIn,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { FixtureProductArtwork } from "@/features/catalog/components/fixture-product-artwork";
import type { DiscoveryProductMedia } from "@/providers/search/search-provider";
import type { StorefrontDepartment } from "@/types/domain";

interface ProductGalleryProps {
  title: string;
  department: StorefrontDepartment;
  subcategoryLabel: string;
  isFixture?: boolean;
  images?: readonly DiscoveryProductMedia[];
  model3dUrl?: string | null;
  model3dFormat?: "GLB" | "GLTF" | null;
}

const FIXTURE_VIEWS = [
  "Front Architecture Preview",
  "Fabric / Sole Detail Schematic",
  "Fit & Proportion Guide",
  "Retailer Hand-off Placeholder",
] as const;

export function ProductGallery({
  title,
  department,
  subcategoryLabel,
  isFixture = true,
  images = [],
  model3dUrl = null,
  model3dFormat = null,
}: ProductGalleryProps) {
  const standardImages = images.filter((img) => img.mediaKind !== "ORBIT_360");
  const orbitFrames = [...images.filter((img) => img.mediaKind === "ORBIT_360")].sort(
    (a, b) => (a.viewAngle ?? 0) - (b.viewAngle ?? 0),
  );
  const hasRealPhotos = standardImages.length > 0;
  const hasGenuine360 = orbitFrames.length >= 2;
  const hasGenuine3dModel = Boolean(model3dUrl && model3dFormat);

  const [mode, setMode] = useState<"photos" | "orbit360" | "model3d">("photos");
  const [activeIndex, setActiveIndex] = useState(0);
  const [orbitIndex, setOrbitIndex] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [zoomModalOpen, setZoomModalOpen] = useState(false);

  const slideCount = hasRealPhotos ? standardImages.length : FIXTURE_VIEWS.length;
  const safeIndex = activeIndex % Math.max(1, slideCount);
  const activePhoto = hasRealPhotos ? standardImages[safeIndex] : null;
  const activeOrbitFrame = hasGenuine360
    ? orbitFrames[orbitIndex % orbitFrames.length]
    : null;

  function handlePointerMove(event: MouseEvent<HTMLDivElement>) {
    if (!zoomActive) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = Math.max(
      0,
      Math.min(100, ((event.clientX - rect.left) / rect.width) * 100),
    );
    const y = Math.max(
      0,
      Math.min(100, ((event.clientY - rect.top) / rect.height) * 100),
    );
    setZoomOrigin({ x, y });
  }

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % slideCount);
  }

  return (
    <div className="space-y-3">
      {(hasGenuine360 || hasGenuine3dModel) && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode("photos")}
            className={
              mode === "photos"
                ? "rounded-lg border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40]"
                : "rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
            }
          >
            Gallery ({Math.max(1, standardImages.length)})
          </button>

          {hasGenuine360 ? (
            <button
              type="button"
              onClick={() => setMode("orbit360")}
              className={
                mode === "orbit360"
                  ? "inline-flex items-center gap-1.5 rounded-lg border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40]"
                  : "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
              }
            >
              <Rotate3d className="size-3.5" aria-hidden="true" />
              360° Frame Spin ({orbitFrames.length})
            </button>
          ) : null}

          {hasGenuine3dModel && model3dFormat ? (
            <button
              type="button"
              onClick={() => setMode("model3d")}
              className={
                mode === "model3d"
                  ? "inline-flex items-center gap-1.5 rounded-lg border border-[#8FC9F4] bg-[#EAF5FF] px-3 py-1.5 text-xs font-semibold text-[#172B40]"
                  : "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
              }
            >
              <Box className="size-3.5" aria-hidden="true" />
              Verified 3D Asset ({model3dFormat})
            </button>
          ) : null}
        </div>
      )}

      {mode === "model3d" && hasGenuine3dModel && model3dUrl ? (
        <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border border-border bg-[#F7FAFD] p-6 text-center">
          <span className="mb-3 inline-flex size-14 items-center justify-center rounded-2xl border border-[#8FC9F4] bg-[#EAF5FF] text-[#172B40]">
            <Box className="size-7" aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold text-foreground">
            Authentic {model3dFormat} 3D Asset Available
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            This item includes an official manufacturer-verified {model3dFormat} mesh
            file (hosted separately from product photographs).
          </p>
          <a
            href={model3dUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#8FC9F4] bg-white px-4 py-2 text-xs font-semibold text-[#172B40] transition-colors hover:bg-[#EAF5FF]"
          >
            Inspect {model3dFormat} File
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : mode === "orbit360" && activeOrbitFrame ? (
        <div className="space-y-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-white p-2">
            <Image
              src={activeOrbitFrame.url}
              alt={activeOrbitFrame.altText || `${title} 360 frame`}
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain"
            />
            <span className="absolute top-3 left-3 rounded-full border border-border bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#172B40]">
              {activeOrbitFrame.viewAngle !== null
                ? `${activeOrbitFrame.viewAngle}°`
                : `Frame ${orbitIndex + 1}/${orbitFrames.length}`}
            </span>
          </div>
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <label
              htmlFor="orbit-360-range"
              className="mb-1.5 flex items-center justify-between text-xs font-medium text-foreground"
            >
              <span>Drag to rotate genuine 360° sequence</span>
              <span className="text-muted-foreground">
                Frame {orbitIndex + 1} of {orbitFrames.length}
              </span>
            </label>
            <input
              id="orbit-360-range"
              type="range"
              min={0}
              max={orbitFrames.length - 1}
              value={orbitIndex}
              onChange={(e) => setOrbitIndex(Number(e.target.value))}
              className="w-full accent-[#172B40]"
            />
          </div>
        </div>
      ) : (
        <div
          onMouseEnter={() => {
            if (activePhoto) {
              setZoomActive(true);
            }
          }}
          onMouseLeave={() => setZoomActive(false)}
          onMouseMove={handlePointerMove}
          className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-white p-2"
        >
          {activePhoto ? (
            <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#F7FAFD]">
              <Image
                src={activePhoto.url}
                alt={activePhoto.altText || title}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 50vw"
                style={
                  zoomActive
                    ? {
                        transform: "scale(1.8)",
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      }
                    : undefined
                }
                className="object-contain transition-transform duration-150 ease-out"
              />
            </div>
          ) : (
            <FixtureProductArtwork
              department={department}
              subcategoryLabel={subcategoryLabel}
              viewLabel={
                isFixture
                  ? (FIXTURE_VIEWS[safeIndex] ?? "DEV FIXTURE")
                  : "IMAGE PENDING LIVE SYNC"
              }
            />
          )}

          {slideCount > 1 ? (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous product image"
                className="absolute top-1/2 left-4 z-10 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-white/95 text-foreground shadow-xs transition-colors hover:bg-[#EAF5FF] focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next product image"
                className="absolute top-1/2 right-4 z-10 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-white/95 text-foreground shadow-xs transition-colors hover:bg-[#EAF5FF] focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => setZoomModalOpen(true)}
            aria-label={`Inspect enlarged gallery for ${title}`}
            className="absolute right-4 bottom-4 z-10 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-[#EAF5FF] focus-visible:outline-2 focus-visible:outline-ring"
          >
            {activePhoto ? (
              <ZoomIn className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
            {activePhoto ? "Zoom" : "Inspect"}
          </button>
        </div>
      )}

      {mode === "photos" && (
        <div
          className="grid grid-cols-4 gap-2.5 sm:grid-cols-5"
          role="group"
          aria-label="Gallery thumbnails"
        >
          {hasRealPhotos
            ? standardImages.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View photo ${idx + 1} of ${standardImages.length}`}
                  aria-pressed={safeIndex === idx}
                  className={
                    safeIndex === idx
                      ? "relative aspect-square overflow-hidden rounded-xl border-2 border-[#66B3ED] bg-[#EAF5FF] p-1 focus-visible:outline-2 focus-visible:outline-ring"
                      : "relative aspect-square overflow-hidden rounded-xl border border-border bg-white p-1 opacity-85 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
                  }
                >
                  <Image
                    src={img.url}
                    alt={img.altText || `${title} view ${idx + 1}`}
                    fill
                    unoptimized
                    sizes="96px"
                    className="object-cover"
                  />
                </button>
              ))
            : FIXTURE_VIEWS.map((viewLabel, index) => (
                <button
                  key={viewLabel}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View ${viewLabel}`}
                  aria-pressed={safeIndex === index}
                  className={
                    safeIndex === index
                      ? "aspect-square overflow-hidden rounded-xl border-2 border-[#66B3ED] bg-[#EAF5FF] p-1 focus-visible:outline-2 focus-visible:outline-ring"
                      : "aspect-square overflow-hidden rounded-xl border border-border bg-white p-1 opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
                  }
                >
                  <FixtureProductArtwork
                    department={department}
                    subcategoryLabel={subcategoryLabel}
                    viewLabel={`#${index + 1}`}
                    className="p-1.5"
                  />
                </button>
              ))}
        </div>
      )}

      <Modal
        open={zoomModalOpen}
        onOpenChange={setZoomModalOpen}
        title={title}
        description={
          activePhoto
            ? `Image ${safeIndex + 1} of ${standardImages.length} — high-resolution view.`
            : isFixture
              ? "Development UI fixture preview."
              : "Catalog image preview."
        }
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-[#F7FAFD]">
          {activePhoto ? (
            <Image
              src={activePhoto.url}
              alt={activePhoto.altText || title}
              fill
              unoptimized
              sizes="90vw"
              className="object-contain p-2"
            />
          ) : (
            <FixtureProductArtwork
              department={department}
              subcategoryLabel={subcategoryLabel}
              viewLabel={
                isFixture
                  ? (FIXTURE_VIEWS[safeIndex] ?? "DEV FIXTURE")
                  : "IMAGE PENDING LIVE SYNC"
              }
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
