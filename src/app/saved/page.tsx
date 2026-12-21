import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { SavedDealsClient } from "@/features/saved/components/saved-deals-client";
import { NOINDEX_FOLLOW_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Saved Deals",
  description:
    "Review saved men's fashion, footwear, and grooming deals on Dapper Drop.",
  robots: NOINDEX_FOLLOW_ROBOTS,
};

export default function SavedPage() {
  return (
    <div className="dd-container space-y-6 py-6 sm:py-10">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Saved Deals" }]} />

      <div className="space-y-2 rounded-2xl border border-border bg-white p-6">
        <span className="inline-flex rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
          Saved Watchlist • No Checkout Cart
        </span>
        <h1 className="dd-text-page-heading text-foreground">Saved Deals</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Bookmark drops here to monitor price drops and visit partner retailers when
          ready. Selections persist locally for guests and sync to your account when
          signed in.
        </p>
      </div>

      <SavedDealsClient />
    </div>
  );
}
