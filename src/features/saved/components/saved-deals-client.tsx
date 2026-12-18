"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ProductGridSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { useSavedDeals } from "@/features/saved/saved-deals-context";
import type { DiscoveryCatalogItem } from "@/providers/search/search-provider";

export function SavedDealsClient() {
  const { savedIds, hydrated, storageMode, clearAllSaved } = useSavedDeals();
  const [resolvedItems, setResolvedItems] = useState<readonly DiscoveryCatalogItem[]>(
    [],
  );
  const [dataMode, setDataMode] = useState<"database" | "fixture" | null>(null);
  const [loading, setLoading] = useState(false);

  const joinedIds = savedIds.join(",");

  useEffect(() => {
    if (!hydrated || !joinedIds) {
      return;
    }

    const controller = new AbortController();
    void (async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/catalog/items?ids=${encodeURIComponent(joinedIds)}`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          return;
        }
        const json = (await res.json()) as {
          dataMode?: "database" | "fixture";
          items?: readonly DiscoveryCatalogItem[];
        };
        if (!controller.signal.aborted) {
          setDataMode(json.dataMode ?? null);
          setResolvedItems(json.items ?? []);
        }
      } catch {
        // Ignore abort / transient offline failure
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [hydrated, joinedIds]);

  if (!hydrated) {
    return <ProductGridSkeleton count={4} />;
  }

  if (savedIds.length === 0) {
    return (
      <EmptyState
        title="No saved deals yet"
        description={
          storageMode === "account"
            ? "Click Save Deal on any verified product card to sync deals into your Dapper Drop account."
            : "Click Save Deal on any product card to bookmark items here. Sign in anytime to sync saved deals to your account."
        }
        actionLabel="Explore Active Deals"
        actionHref="/deals"
      />
    );
  }

  const displayItems =
    joinedIds.length > 0
      ? resolvedItems.filter(
          (item) => savedIds.includes(item.id) || savedIds.includes(item.slug),
        )
      : [];

  const isFixtureCount =
    dataMode === "fixture" ||
    savedIds.some((id) => id.startsWith("dd-fix-")) ||
    displayItems.some((item) => item.isFixture);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-foreground">
            You have {savedIds.length} saved{" "}
            {isFixtureCount
              ? savedIds.length === 1
                ? "fixture drop"
                : "fixture drops"
              : savedIds.length === 1
                ? "verified deal"
                : "verified deals"}
            .
          </p>
          <p className="text-xs text-muted-foreground">
            {storageMode === "account" ? (
              "Synchronized with your signed-in Dapper Drop account."
            ) : (
              <>
                Stored locally in this browser.{" "}
                <Link href="/login?next=/saved" className="font-semibold underline">
                  Sign in to sync across devices
                </Link>
                .
              </>
            )}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={clearAllSaved}
          className="gap-1.5 text-[#B92D2D] hover:border-[#E65C5C]/50 hover:bg-[#FDEEEE]"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          Clear Saved List
        </Button>
      </div>

      {loading && displayItems.length === 0 ? (
        <ProductGridSkeleton count={Math.min(4, savedIds.length)} />
      ) : (
        <ProductGrid
          products={displayItems}
          columns={4}
          emptyTitle="Saved items could not be resolved"
          emptyDescription="Some bookmarked deals may have been removed or unpublished."
          emptyActionLabel="Browse Deals"
          emptyActionHref="/deals"
        />
      )}
    </div>
  );
}
