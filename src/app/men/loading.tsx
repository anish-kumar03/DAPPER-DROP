import { CategoryGridSkeleton } from "@/components/common/skeletons";

export default function MenHubLoading() {
  return (
    <div className="dd-container py-8">
      <CategoryGridSkeleton count={4} />
    </div>
  );
}
