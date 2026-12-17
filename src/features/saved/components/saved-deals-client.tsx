"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import { useSavedDeals } from "@/features/saved/saved-deals-context";

export function SavedDealsClient() {
  const { savedIds, hydrated, clearAll } = useSavedDeals();
  const { showToast } = useToast();

  if (!hydrated) {
    return (
      <div className="rounded-2xl border border-border bg-white p-8 text-sm text-muted-foreground">
        Loading saved deals from browser storage...
      </div>
    );
  }

  const savedProducts = DEMO_FIXTURE_PRODUCTS.filter((item) =>
    savedIds.includes(item.id),
  );

  if (savedProducts.length === 0) {
    return (
      <EmptyState
        title="No saved deals yet"
        description="Tap Save Deal on any product card to bookmark drops here instead of adding items to a shopping cart."
        actionLabel="Browse Today's Deals"
        actionHref="/deals"
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3">
        <p className="text-sm font-medium text-foreground">
          You have <strong>{savedProducts.length}</strong> saved fixture drop
          {savedProducts.length === 1 ? "" : "s"}.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/compare">Compare Saved</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              clearAll();
              showToast({
                title: "Cleared saved deals",
                description: "Your local saved list is now empty.",
              });
            }}
            className="gap-1.5 text-[#B92D2D]"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Clear all
          </Button>
        </div>
      </div>

      <ProductGrid products={savedProducts} />
    </div>
  );
}
