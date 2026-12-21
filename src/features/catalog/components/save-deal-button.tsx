"use client";

import { Heart } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { useSavedDeals } from "@/features/saved/saved-deals-context";
import type { AnalyticsProductItem } from "@/lib/analytics/events";
import { trackWishlistToggle } from "@/lib/analytics/tracker";
import { cn } from "cn";

interface SaveDealButtonProps {
  productId: string;
  productTitle: string;
  offerId?: string | null;
  analyticsItem?: AnalyticsProductItem;
  valueDecimal?: number;
  size?: "sm" | "md";
  className?: string;
}

export function SaveDealButton({
  productId,
  productTitle,
  offerId,
  analyticsItem,
  valueDecimal,
  size = "sm",
  className,
}: SaveDealButtonProps) {
  const { isSaved, toggleSaved, hydrated, storageMode } = useSavedDeals();
  const { showToast } = useToast();

  const saved = hydrated ? isSaved(productId) : false;

  function handleToggle() {
    const added = toggleSaved(productId, offerId);
    trackWishlistToggle({
      action: added ? "add" : "remove",
      currency: analyticsItem?.currency ?? "INR",
      value: valueDecimal ?? analyticsItem?.price,
      item: analyticsItem ?? {
        item_id: productId,
        item_name: productTitle,
        currency: "INR",
        quantity: 1,
      },
    });
    showToast({
      title: added ? "Saved to Saved Deals" : "Removed from Saved Deals",
      description: added
        ? `${productTitle} ${
            storageMode === "account"
              ? "synced to your Dapper Drop account."
              : "stored locally in this browser."
          }`
        : `${productTitle} was removed from your saved list.`,
      tone: added ? "success" : "info",
    });
  }

  return (
    <Button
      type="button"
      variant={saved ? "default" : "outline"}
      size={size === "sm" ? "sm" : "default"}
      onClick={handleToggle}
      aria-pressed={saved}
      aria-label={
        saved ? `Remove ${productTitle} from saved deals` : `Save Deal: ${productTitle}`
      }
      className={cn(
        "gap-1.5",
        saved && "border-[#66B3ED] bg-[#EAF5FF] text-[#172B40] hover:bg-[#8FC9F4]/40",
        className,
      )}
    >
      <Heart
        className={cn(
          "size-4",
          saved ? "fill-[#E65C5C] text-[#E65C5C]" : "text-current",
        )}
        aria-hidden="true"
      />
      <span>{saved ? "Saved" : "Save Deal"}</span>
    </Button>
  );
}
