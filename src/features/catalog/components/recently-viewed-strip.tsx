"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import {
  RECENT_VIEWED_EVENT,
  readLocalRecentlyViewedIds,
} from "@/features/catalog/components/recently-viewed-tracker";
import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";

const EMPTY_IDS: readonly string[] = [];
let cachedRawIds = "";
let cachedIdsSnapshot: readonly string[] = EMPTY_IDS;

function getClientSnapshot(): readonly string[] {
  if (typeof window === "undefined") {
    return EMPTY_IDS;
  }
  const list = readLocalRecentlyViewedIds();
  const serialized = list.join("|");
  if (serialized === cachedRawIds) {
    return cachedIdsSnapshot;
  }
  cachedRawIds = serialized;
  cachedIdsSnapshot = list;
  return cachedIdsSnapshot;
}

function subscribeRecentIds(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", callback);
  window.addEventListener(RECENT_VIEWED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(RECENT_VIEWED_EVENT, callback);
  };
}

interface RecentlyViewedStripProps {
  excludeSlug?: string;
  limit?: number;
  title?: string;
}

export function RecentlyViewedStrip({
  excludeSlug,
  limit = 4,
  title = "Recently Viewed",
}: RecentlyViewedStripProps) {
  const recentSlugs = useSyncExternalStore(
    subscribeRecentIds,
    getClientSnapshot,
    () => EMPTY_IDS,
  );
  const [items, setItems] = useState<readonly DiscoveryCatalogItem[]>([]);

  const targetSlugs = recentSlugs
    .filter((slug) => slug !== excludeSlug)
    .slice(0, limit);
  const joinedTargets = targetSlugs.join(",");

  useEffect(() => {
    if (!joinedTargets) {
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(
          `/api/catalog/items?ids=${encodeURIComponent(joinedTargets)}`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          items?: readonly DiscoveryCatalogItem[];
        };
        if (!controller.signal.aborted && Array.isArray(data.items)) {
          setItems(data.items);
        }
      } catch {
        // Ignore network errors cleanly
      }
    })();

    return () => controller.abort();
  }, [joinedTargets]);

  if (!joinedTargets || items.length === 0) {
    return null;
  }

  return (
    <section aria-label={title} className="space-y-4">
      <h2 className="dd-text-section-heading text-foreground">{title}</h2>
      <ProductGrid products={items} columns={4} />
    </section>
  );
}
