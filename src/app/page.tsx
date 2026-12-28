import { Suspense } from "react";
import { BannerSkeleton, ProductGridSkeleton } from "@/components/common/skeletons";
import { HomepageRenderer } from "@/features/home/components/homepage-renderer";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="dd-container space-y-12 py-8">
          <BannerSkeleton />
          <ProductGridSkeleton count={4} />
        </div>
      }
    >
      <HomepageRenderer />
    </Suspense>
  );
}
