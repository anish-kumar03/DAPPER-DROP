import { cn } from "cn";

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-[#EAF5FF]", className)}
    />
  );
}

export function BannerSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading campaign banner"
      className="overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-10"
    >
      <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
        <div className="space-y-4">
          <SkeletonBlock className="h-6 w-40 rounded-full" />
          <SkeletonBlock className="h-12 w-full max-w-md" />
          <SkeletonBlock className="h-16 w-full max-w-lg" />
          <div className="flex gap-3 pt-2">
            <SkeletonBlock className="h-10 w-40" />
            <SkeletonBlock className="h-10 w-32" />
          </div>
        </div>
        <SkeletonBlock className="aspect-video w-full" />
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading categories"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-2xl border border-border bg-card p-5"
        >
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-5 w-32" />
          <SkeletonBlock className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <SkeletonBlock className="aspect-[4/3] w-full" />
      <SkeletonBlock className="h-4 w-24" />
      <SkeletonBlock className="h-5 w-full" />
      <SkeletonBlock className="h-6 w-32" />
      <div className="flex gap-2 pt-2">
        <SkeletonBlock className="h-9 flex-1" />
        <SkeletonBlock className="h-9 flex-1" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading products"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function SearchPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading search results" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SkeletonBlock className="h-8 w-64" />
        <SkeletonBlock className="h-9 w-44" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-4 rounded-2xl border border-border bg-card p-4 lg:block">
          <SkeletonBlock className="h-6 w-28" />
          <SkeletonBlock className="h-32 w-full" />
          <SkeletonBlock className="h-32 w-full" />
        </div>
        <ProductGridSkeleton count={6} />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product details"
      className="grid gap-8 lg:grid-cols-2"
    >
      <div className="space-y-3">
        <SkeletonBlock className="aspect-square w-full" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonBlock key={index} className="aspect-square w-full" />
          ))}
        </div>
      </div>
      <div className="space-y-5">
        <SkeletonBlock className="h-5 w-36" />
        <SkeletonBlock className="h-10 w-full" />
        <SkeletonBlock className="h-8 w-48" />
        <SkeletonBlock className="h-24 w-full" />
        <div className="flex gap-3">
          <SkeletonBlock className="h-11 flex-1" />
          <SkeletonBlock className="h-11 flex-1" />
        </div>
      </div>
    </div>
  );
}

export function AccountSectionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading account view" className="space-y-6">
      <SkeletonBlock className="h-24 w-full" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-36 w-full" />
        ))}
      </div>
    </div>
  );
}
