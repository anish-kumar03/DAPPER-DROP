"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  toAnalyticsProductItem,
  type CatalogItemSummaryInput,
} from "@/lib/analytics/events";
import { trackViewItemList } from "@/lib/analytics/tracker";

export type { CatalogItemSummaryInput };

interface CatalogListAnalyticsProps {
  products: readonly CatalogItemSummaryInput[];
  listId?: string;
  listName?: string;
}

export function CatalogListAnalytics({
  products,
  listId,
  listName,
}: CatalogListAnalyticsProps) {
  const pathname = usePathname();
  const resolvedListId = listId ?? (pathname || "/");
  const resolvedListName =
    listName ??
    (pathname === "/" ? "Homepage Curated Drops" : `Catalog Listing (${pathname})`);

  useEffect(() => {
    if (products.length === 0) {
      return;
    }

    const items = products
      .slice(0, 20)
      .map((product, index) =>
        toAnalyticsProductItem(product, index, resolvedListId, resolvedListName),
      );

    trackViewItemList({
      listId: resolvedListId,
      listName: resolvedListName,
      items,
    });
  }, [products, resolvedListId, resolvedListName]);

  return null;
}
