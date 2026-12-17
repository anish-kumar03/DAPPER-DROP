import type { Metadata } from "next";
import Link from "next/link";
import { History, Info, TrendingDown } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { Button } from "@/components/ui/button";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import { calculateDealMetrics } from "@/features/deals/utils/discount";
import { formatMinorUnits } from "@/utils/format";

export const metadata: Metadata = {
  title: "Price History",
  description:
    "Price history timeline architecture and historical markdown inspection shell.",
};

export default function HistoryPage() {
  const highlighted = DEMO_FIXTURE_PRODUCTS.slice(0, 4);

  return (
    <div className="dd-container space-y-8 py-6 sm:py-10">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Price History" }]} />

      <div className="space-y-2 rounded-2xl border border-border bg-white p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
          <History className="size-3.5" aria-hidden="true" />
          Price Intelligence Shell
        </span>
        <h1 className="dd-text-page-heading text-foreground">
          Price History &amp; Drop Tracker
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Transparent historical price snapshots verify genuine markdowns against
          inflated list prices once database ingestion begins.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-[#EAF5FF]/60 p-4 text-xs text-[#172B40]">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Phase 02 UI Shell:</strong> No fabricated historical time-series
          charts are displayed here. Rows below preview how tracked fixture deltas link
          back to product pages.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {highlighted.map((product) => {
          const metrics = calculateDealMetrics(
            product.originalPriceMinor,
            product.salePriceMinor,
          );
          return (
            <div
              key={product.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-white p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {product.brand} • {product.subcategoryLabel}
                  </p>
                  <h2 className="mt-1 text-base font-bold text-foreground">
                    {product.title}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6EF] px-2.5 py-1 text-xs font-semibold text-[#16865B]">
                  <TrendingDown className="size-3.5" aria-hidden="true" />
                  {metrics.discountPercent}% delta
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3 text-xs">
                <div>
                  <span className="block text-muted-foreground">List (Fixture)</span>
                  <span className="dd-text-price text-foreground">
                    {formatMinorUnits(product.originalPriceMinor, product.currency)}
                  </span>
                </div>
                <div>
                  <span className="block text-muted-foreground">Current (Fixture)</span>
                  <span className="dd-text-price text-foreground">
                    {formatMinorUnits(product.salePriceMinor, product.currency)}
                  </span>
                </div>
                <div>
                  <span className="block text-muted-foreground">Live Snapshots</span>
                  <span className="font-semibold text-muted-foreground">
                    Pending sync
                  </span>
                </div>
              </div>

              <Button variant="outline" size="sm" asChild className="w-fit">
                <Link href={`/product/${product.slug}`}>Inspect Product Detail</Link>
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
