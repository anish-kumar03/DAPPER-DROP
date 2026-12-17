import { EmptyState } from "@/components/common/empty-state";
import { ProductCard } from "@/features/catalog/components/product-card";
import type { CatalogProductFixture } from "@/types/domain";
import { cn } from "cn";

interface ProductGridProps {
  products: readonly CatalogProductFixture[];
  columns?: 3 | 4;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
  className?: string;
}

export function ProductGrid({
  products,
  columns = 4,
  emptyTitle = "No matching drops found",
  emptyDescription = "Adjust your category, budget, or discount filters to inspect other development fixtures.",
  emptyActionLabel = "Reset filters",
  emptyActionHref = "/deals",
  className,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        actionHref={emptyActionHref}
      />
    );
  }

  return (
    <div
      className={cn(
        "grid gap-4 sm:grid-cols-2",
        columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
