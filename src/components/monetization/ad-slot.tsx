"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useConsentPreferences } from "@/lib/analytics/client-store";
import {
  shouldRenderAdSlot,
  type AdPlacementSurface,
} from "@/lib/monetization/adsense-policy";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  surface: AdPlacementSurface;
  settingsEnabled: boolean;
  slotEnabled: boolean;
  publisherId: string | null;
  adsenseSlotId: string | null;
  adFormat?: "auto" | "rectangle" | "horizontal" | "fluid";
  minHeightPx?: number;
  slotLabel?: string;
  insideModal?: boolean;
}

export function AdSlot({
  surface,
  settingsEnabled,
  slotEnabled,
  publisherId,
  adsenseSlotId,
  adFormat = "auto",
  minHeightPx = 100,
  slotLabel = "Sponsored Advertisement",
  insideModal = false,
}: AdSlotProps) {
  const pathname = usePathname();
  const consent = useConsentPreferences();
  const pushedRef = useRef(false);

  const canRender = shouldRenderAdSlot({
    settingsEnabled,
    slotEnabled,
    publisherId,
    adsenseSlotId,
    advertisingConsentGranted: consent.advertising,
    insideModal,
    pathname,
    surface,
  });

  useEffect(() => {
    if (!canRender || !publisherId || typeof window === "undefined") {
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-dd-adsense="${publisherId}"]`,
    );
    if (!existing) {
      const script = document.createElement("script");
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        publisherId,
      )}`;
      script.dataset.ddAdsense = publisherId;
      document.head.appendChild(script);
    }

    if (!pushedRef.current) {
      pushedRef.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle ?? [];
        window.adsbygoogle.push({});
      } catch {
        // Ad blocker or unapproved AdSense domain degrades silently
      }
    }
  }, [canRender, publisherId]);

  if (!canRender || !publisherId || !adsenseSlotId) {
    return null;
  }

  return (
    <aside
      aria-label={slotLabel}
      className="rounded-2xl border border-border bg-white p-3 text-center"
      style={{ minHeight: `${minHeightPx}px` }}
    >
      <p className="mb-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        Advertisement
      </p>
      <ins
        className="adsbygoogle block w-full"
        style={{ display: "block", minHeight: `${Math.max(60, minHeightPx - 36)}px` }}
        data-ad-client={publisherId}
        data-ad-slot={adsenseSlotId}
        data-ad-format={adFormat}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
