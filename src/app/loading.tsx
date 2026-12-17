import {
  BannerSkeleton,
  CategoryGridSkeleton,
  ProductGridSkeleton,
} from "@/components/common/skeletons";

export default function RootLoading() {
  return (
    <div className="dd-container flex flex-col gap-10 py-8">
      <BannerSkeleton />
      <CategoryGridSkeleton count={4} />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
