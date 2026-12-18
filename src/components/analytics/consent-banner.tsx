"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Check, Cookie, Settings2, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useConsentPreferences,
  writeClientConsentPreferences,
} from "@/lib/analytics/client-store";
import { syncGtagConsentMode } from "@/lib/analytics/tracker";

interface CookieConsentControlsProps {
  compact?: boolean;
  onSaved?: () => void;
}

export function CookieConsentPreferencesCard({
  compact = false,
  onSaved,
}: CookieConsentControlsProps) {
  const current = useConsentPreferences();
  const [analyticsEnabled, setAnalyticsEnabled] = useState(current.analytics);
  const [advertisingEnabled, setAdvertisingEnabled] = useState(current.advertising);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function commitConsent(next: { analytics: boolean; advertising: boolean }) {
    const updated = writeClientConsentPreferences(next);
    syncGtagConsentMode(updated);
    setAnalyticsEnabled(updated.analytics);
    setAdvertisingEnabled(updated.advertising);
    setSavedNotice("Consent preferences saved.");
    onSaved?.();
  }

  return (
    <div
      className={
        compact
          ? "space-y-3"
          : "space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs"
      }
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3">
          <div>
            <p className="text-xs font-semibold text-foreground">
              Essential Storage &amp; Security
            </p>
            <p className="text-[11px] text-muted-foreground">
              Required for authentication sessions, consent state, and saved deal
              continuity.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F6EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#16865B]">
            <Check className="size-3" aria-hidden="true" />
            Always Active
          </span>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-white p-3">
          <div>
            <span className="block text-xs font-semibold text-foreground">
              Analytics Telemetry (GA4 &amp; First-Party Visits)
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Helps measure deal discovery funnels, popular categories, and search
              quality without collecting emails or phone numbers.
            </span>
          </div>
          <input
            type="checkbox"
            checked={analyticsEnabled}
            onChange={(e) => setAnalyticsEnabled(e.target.checked)}
            className="mt-0.5 size-4 accent-[#2C6B9E]"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-white p-3">
          <div>
            <span className="block text-xs font-semibold text-foreground">
              Advertising &amp; AdSense Personalization
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Allows Google AdSense slots (when admin-enabled) and campaign conversion
              attribution tags to load after explicit opt-in.
            </span>
          </div>
          <input
            type="checkbox"
            checked={advertisingEnabled}
            onChange={(e) => setAdvertisingEnabled(e.target.checked)}
            className="mt-0.5 size-4 accent-[#2C6B9E]"
          />
        </label>
      </div>

      {savedNotice ? (
        <p className="text-xs font-medium text-[#16865B]" role="status">
          {savedNotice}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          onClick={() =>
            commitConsent({
              analytics: analyticsEnabled,
              advertising: advertisingEnabled,
            })
          }
        >
          Save Preferences
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => commitConsent({ analytics: true, advertising: true })}
        >
          Accept All
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => commitConsent({ analytics: false, advertising: false })}
        >
          Essential Only
        </Button>
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function ConsentBanner() {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const consent = useConsentPreferences();
  const [manageOpen, setManageOpen] = useState(false);

  if (!isHydrated || consent.decided) {
    return null;
  }

  function handleQuickDecision(analytics: boolean, advertising: boolean) {
    const updated = writeClientConsentPreferences({ analytics, advertising });
    syncGtagConsentMode(updated);
    setManageOpen(false);
  }

  return (
    <aside
      aria-label="Privacy and cookie consent"
      className="pointer-events-auto fixed right-3 bottom-18 left-3 z-30 rounded-2xl border border-[#8FC9F4]/60 bg-white p-4 shadow-lg sm:right-5 sm:bottom-5 sm:left-auto sm:max-w-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cookie className="size-4 shrink-0 text-[#2C6B9E]" aria-hidden="true" />
          <h2 className="text-xs font-bold text-[#172B40]">
            Privacy &amp; Analytics Preferences
          </h2>
        </div>
        <button
          type="button"
          aria-label="Dismiss with essential cookies only"
          onClick={() => handleQuickDecision(false, false)}
          className="rounded-md p-1 text-muted-foreground hover:bg-[#EAF5FF] hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
        Dapper Drop loads optional Google Analytics 4 and advertising tags only after
        you consent. Read our{" "}
        <Link href="/privacy" className="font-medium text-[#172B40] underline">
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/cookies" className="font-medium text-[#172B40] underline">
          Cookie Notice
        </Link>
        .
      </p>

      {manageOpen ? (
        <div className="mt-3 border-t border-border pt-3">
          <CookieConsentPreferencesCard compact onSaved={() => setManageOpen(false)} />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="h-8 bg-[#8FC9F4] px-3 text-xs font-semibold text-[#172B40] hover:bg-[#66B3ED]"
            onClick={() => handleQuickDecision(true, true)}
          >
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Accept All
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 px-3 text-xs"
            onClick={() => handleQuickDecision(false, false)}
          >
            Essential Only
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setManageOpen(true)}
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            Manage
          </Button>
        </div>
      )}
    </aside>
  );
}
