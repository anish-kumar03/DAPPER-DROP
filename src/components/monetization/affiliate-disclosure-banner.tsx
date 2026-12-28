import Link from "next/link";
import { Info } from "lucide-react";

interface AffiliateDisclosureBannerProps {
  compact?: boolean;
}

export function AffiliateDisclosureBanner({
  compact = false,
}: AffiliateDisclosureBannerProps) {
  return (
    <aside
      aria-label="Affiliate disclosure"
      className={
        compact
          ? "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 px-3.5 py-2 text-[11px] text-[#4E6075]"
          : "flex flex-wrap items-start gap-2.5 rounded-xl border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 p-3.5 text-xs text-[#4E6075]"
      }
    >
      <Info className="mt-0.5 size-3.5 shrink-0 text-[#2C6B9E]" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <strong className="text-[#172B40]">Affiliate Disclosure:</strong> Dapper Drop
        participates in approved marketplace affiliate programs and may earn a
        qualifying commission from retailer clicks at zero extra cost to you.{" "}
        <Link
          href="/affiliate-disclosure"
          className="font-semibold text-[#172B40] underline"
        >
          Learn how attribution works
        </Link>
        .
      </p>
    </aside>
  );
}
