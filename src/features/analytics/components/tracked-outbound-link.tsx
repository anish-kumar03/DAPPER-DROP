"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { buildTrackedOutboundHref } from "@/lib/analytics/attribution";
import { readStoredAttributionSnapshot } from "@/lib/analytics/client-store";
import { trackOutboundAffiliateClick } from "@/lib/analytics/tracker";

interface TrackedOutboundLinkProps {
  baseHref: string;
  offerId: string;
  productId: string;
  productName: string;
  marketplace: string;
  category?: string;
  currency?: "INR" | "USD" | "EUR" | "GBP";
  valueDecimal?: number;
  isFixture?: boolean;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

export function TrackedOutboundLink({
  baseHref,
  offerId,
  productId,
  productName,
  marketplace,
  category,
  currency = "INR",
  valueDecimal,
  isFixture = false,
  ariaLabel,
  className,
  children,
}: TrackedOutboundLinkProps) {
  const pathname = usePathname();
  const attribution = readStoredAttributionSnapshot();

  const resolvedHref = isFixture
    ? baseHref
    : buildTrackedOutboundHref({
        baseGoHref: baseHref,
        sourcePage: pathname,
        attribution,
      });

  return (
    <a
      href={resolvedHref}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={ariaLabel}
      className={className}
      onClick={() => {
        const latestAttr = readStoredAttributionSnapshot();
        trackOutboundAffiliateClick({
          offerId,
          productId,
          productName,
          marketplace,
          category,
          sourcePage: pathname,
          campaign: latestAttr?.utmCampaign ?? undefined,
          acquisitionChannel: latestAttr?.acquisitionChannel,
          currency,
          value: valueDecimal,
        });
      }}
    >
      {children}
    </a>
  );
}
