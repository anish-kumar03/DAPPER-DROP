"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";

export interface SavedDealItemView {
  id: string;
  productId: string;
  targetPrice: number | null;
  notes: string | null;
  createdAt: string;
  productSlug: string | null;
  productTitle: string;
}

export function SavedDealsAccountPanel({
  items,
}: {
  items: readonly SavedDealItemView[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function handleRemove(productId: string) {
    setRemovingId(productId);
    try {
      const response = await fetch("/api/account/saved", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (response.ok) {
        showToast({
          title: "Removed saved deal",
          description: "Item removed from your watchlist.",
          tone: "info",
        });
        router.refresh();
      }
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Saved Deals</h2>
          <p className="text-xs text-muted-foreground">
            Account-synced watchlist stored in PostgreSQL under Row-Level Security.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/deals">Browse Deals</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-8 text-center">
          <Bookmark
            className="mx-auto mb-2 size-6 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-foreground">
            Your synced watchlist is empty
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Save deals to monitor target prices and revisit verified partner offers.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4"
            >
              <div className="space-y-1">
                {item.productSlug ? (
                  <Link
                    href={`/product/${item.productSlug}`}
                    className="text-sm font-bold text-foreground hover:underline"
                  >
                    {item.productTitle}
                  </Link>
                ) : (
                  <p className="text-sm font-bold text-foreground">
                    {item.productTitle}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Saved {new Date(item.createdAt).toLocaleDateString("en-IN")}
                  {item.targetPrice ? ` • Target ₹${item.targetPrice}` : ""}
                </p>
                {item.notes ? (
                  <p className="text-xs text-foreground">{item.notes}</p>
                ) : null}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={removingId === item.productId}
                onClick={() => void handleRemove(item.productId)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>{removingId === item.productId ? "Removing..." : "Remove"}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
