import { Megaphone } from "lucide-react";
import { formatSponsoredMetadata } from "@/lib/monetization/adsense-policy";

interface SponsoredBadgeProps {
  isSponsored?: boolean | null;
  sponsorName?: string | null;
  sponsorshipDisclosure?: string | null;
  showDisclosure?: boolean;
}

export function SponsoredBadge({
  isSponsored,
  sponsorName,
  sponsorshipDisclosure,
  showDisclosure = false,
}: SponsoredBadgeProps) {
  const meta = formatSponsoredMetadata({
    isSponsored,
    sponsorName,
    sponsorshipDisclosure,
  });

  if (!meta) {
    return null;
  }

  return (
    <div className="space-y-1">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
        <Megaphone className="size-3" aria-hidden="true" />
        {meta.label}
      </span>
      {showDisclosure ? (
        <p className="text-[11px] text-amber-900/90">{meta.disclosureText}</p>
      ) : null}
    </div>
  );
}
