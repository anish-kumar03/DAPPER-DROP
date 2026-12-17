"use client";

import { Bookmark } from "lucide-react";
import { cn } from "cn";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { useSavedDeals } from "@/features/saved/saved-deals-context";

interface SaveDealButtonProps {
  productId: string;
  productTitle: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}

export function SaveDealButton({
  productId,
  productTitle,
  size = "sm",
  className,
}: SaveDealButtonProps) {
  const { isSaved, toggleSaved, hydrated } = useSavedDeals();
  const { showToast } = useToast();
  const saved = hydrated && isSaved(productId);

  function handleToggle() {
    const nowSaved = toggleSaved(productId);
    showToast({
      title: nowSaved ? "Deal saved" : "Removed from Saved Deals",
      description: productTitle,
      tone: nowSaved ? "success" : "info",
    });
  }

  return (
    <Button
      type="button"
      size={size}
      variant={saved ? "secondary" : "outline"}
      aria-pressed={saved}
      onClick={handleToggle}
      className={cn(
        "gap-1.5 font-semibold",
        saved && "border-[#66B3ED] bg-[#EAF5FF] text-[#172B40]",
        className,
      )}
    >
      <Bookmark
        className={cn("size-3.5", saved && "fill-[#172B40] text-[#172B40]")}
        aria-hidden="true"
      />
      <span>{saved ? "Saved" : "Save Deal"}</span>
    </Button>
  );
}
