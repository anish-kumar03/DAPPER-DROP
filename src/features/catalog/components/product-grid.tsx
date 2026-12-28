import { EmptyState } from "@/components/common/empty-state";
import { CatalogListAnalytics } from "@/features/analytics/components/catalog-list-analytics";
import {
  ProductCard,
  type StorefrontProductCardModel,
} from "@/features/catalog/components/product-card";
import { cn } from "cn";

interface ProductGridProps {
  products: readonly StorefrontProductCardModel[];
  columns?: 3 | 4;
  listId?: string;
  listName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
  className?: string;
}

export function ProductGrid({
  products,
  columns = 4,
  listId,
  listName,
  emptyTitle = "No matching products found",
  emptyDescription = "Adjust your search terms, price ceiling, discount range, or availability filters to discover more deals.",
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
    <>
      <CatalogListAnalytics
        products={products.map((product) => ({
          id: product.id,
          title: product.title,
          brand: product.brand,
          categoryName:
            "categoryName" in product ? product.categoryName : product.subcategory,
          salePriceMinor: product.salePriceMinor,
          originalPriceMinor: product.originalPriceMinor,
          currency: product.currency,
        }))}
        listId={listId}
        listName={listName}
      />
      <div
        className={cn(
          "grid gap-4 sm:grid-cols-2",
          columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4",
          className,
        )}
      >
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            listId={listId}
            listName={listName}
          />
        ))}
      </div>
    </>
  );
}
