"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { extractAttributionFromSearchParams } from "@/lib/analytics/attribution";
import {
  buildGtagConsentState,
  DEFAULT_CONSENT_PREFERENCES,
} from "@/lib/analytics/consent";
import {
  getOrCreateConsentedVisitorToken,
  readStoredAttributionSnapshot,
  useConsentPreferences,
  writeStoredAttributionSnapshot,
} from "@/lib/analytics/client-store";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import { syncGtagConsentMode, trackPageView } from "@/lib/analytics/tracker";

interface AnalyticsProviderProps {
  ga4MeasurementId?: string;
}

export function AnalyticsProvider({ ga4MeasurementId }: AnalyticsProviderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const consent = useConsentPreferences();
  const scriptLoadedRef = useRef<string | null>(null);
  const lastVisitedPathRef = useRef<string | null>(null);

  // Capture session UTM & channel attribution locally without sending PII
  useEffect(() => {
    const hasAttributionSignals =
      searchParams.has("utm_source") ||
      searchParams.has("utm_medium") ||
      searchParams.has("utm_campaign") ||
      searchParams.has("gclid") ||
      searchParams.has("fbclid") ||
      searchParams.has("ref");

    const existing = readStoredAttributionSnapshot();
    if (hasAttributionSignals || !existing) {
      const snapshot = extractAttributionFromSearchParams({
        searchParams,
        referrerUrl: typeof document !== "undefined" ? document.referrer : null,
        landingPath: pathname,
        siteHostname: typeof window !== "undefined" ? window.location.hostname : null,
      });
      writeStoredAttributionSnapshot(snapshot);
    }
  }, [pathname, searchParams]);

  // Load Google Analytics 4 script ONLY when configured AND user granted analytics consent
  useEffect(() => {
    if (!ga4MeasurementId || !consent.analytics || typeof window === "undefined") {
      syncGtagConsentMode(consent);
      return;
    }

    if (scriptLoadedRef.current === ga4MeasurementId) {
      syncGtagConsentMode(consent);
      return;
    }

    window.dataLayer = window.dataLayer ?? [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtagProxy(command, targetOrName, params) {
        window.dataLayer?.push([command, targetOrName, params]);
      };
    }

    window.gtag(
      "consent",
      "default",
      buildGtagConsentState(DEFAULT_CONSENT_PREFERENCES) as unknown as Record<
        string,
        unknown
      >,
    );
    window.gtag(
      "consent",
      "update",
      buildGtagConsentState(consent) as unknown as Record<string, unknown>,
    );
    window.gtag("js", new Date());
    window.gtag("config", ga4MeasurementId, {
      send_page_view: false,
      anonymize_ip: true,
    });

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[data-dd-ga4="${ga4MeasurementId}"]`,
    );
    if (!existingScript) {
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
        ga4MeasurementId,
      )}`;
      script.dataset.ddGa4 = ga4MeasurementId;
      document.head.appendChild(script);
    }

    scriptLoadedRef.current = ga4MeasurementId;
  }, [consent, ga4MeasurementId]);

  // Emit deduplicated page_view + consented first-party visit telemetry on route navigation
  useEffect(() => {
    if (!consent.analytics || typeof window === "undefined") {
      return;
    }
    if (pathname.startsWith("/admin")) {
      return;
    }

    const attribution = readStoredAttributionSnapshot();
    const visitKey = `${pathname}|${consent.updatedAt}`;
    if (lastVisitedPathRef.current === visitKey) {
      return;
    }
    lastVisitedPathRef.current = visitKey;

    trackPageView({
      pagePath: pathname,
      pageLocation: `${window.location.origin}${pathname}`,
      pageTitle: typeof document !== "undefined" ? document.title : undefined,
      acquisitionChannel: attribution?.acquisitionChannel,
      utmCampaign: attribution?.utmCampaign ?? undefined,
    });

    const visitor = getOrCreateConsentedVisitorToken(consent.analytics);
    if (!visitor) {
      return;
    }

    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorTokenHash: visitor.token,
        pagePath: pathname,
        utmSource: attribution?.utmSource ?? null,
        utmMedium: attribution?.utmMedium ?? null,
        utmCampaign: attribution?.utmCampaign ?? null,
        acquisitionChannel: attribution?.acquisitionChannel ?? "direct",
        isReturning: visitor.isReturning,
        consentGranted: true,
      }),
    }).catch(() => undefined);
  }, [consent.analytics, consent.updatedAt, pathname]);

  return <ConsentBanner />;
}
