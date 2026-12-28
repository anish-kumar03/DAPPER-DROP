import { CategoryGridSkeleton } from "@/components/common/skeletons";

export default function BrandsLoading() {
  return (
    <div className="dd-container py-8">
      <CategoryGridSkeleton count={6} />
    </div>
  );
}
