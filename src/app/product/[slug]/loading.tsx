import { ProductDetailSkeleton } from "@/components/common/skeletons";

export default function ProductDetailLoading() {
  return (
    <div className="dd-container py-8">
      <ProductDetailSkeleton />
    </div>
  );
}
