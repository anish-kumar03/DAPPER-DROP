"use client";

import { useSyncExternalStore } from "react";
import {
  attributionSnapshotSchema,
  type AttributionSnapshot,
} from "@/lib/analytics/attribution";
import {
  DD_ATTRIBUTION_STORAGE_KEY,
  DD_CONSENT_COOKIE_NAME,
  DD_CONSENT_EVENT,
  DD_CONSENT_STORAGE_KEY,
  DD_VISITOR_TOKEN_KEY,
  DEFAULT_CONSENT_PREFERENCES,
  parseConsentPreferences,
  serializeConsentPreferences,
  type ConsentPreferences,
} from "@/lib/analytics/consent";

let cachedConsentRaw: string | null | undefined;
let cachedConsentParsed: ConsentPreferences = DEFAULT_CONSENT_PREFERENCES;

function readCookieValue(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const rawEntry of cookies) {
    const trimmed = rawEntry.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return trimmed.slice(name.length + 1);
    }
  }
  return null;
}

export function readClientConsentSnapshot(): ConsentPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_CONSENT_PREFERENCES;
  }

  try {
    const localRaw = window.localStorage.getItem(DD_CONSENT_STORAGE_KEY);
    const cookieRaw = readCookieValue(DD_CONSENT_COOKIE_NAME);
    const effectiveRaw = localRaw ?? cookieRaw ?? "";

    if (effectiveRaw === cachedConsentRaw) {
      return cachedConsentParsed;
    }

    cachedConsentRaw = effectiveRaw;
    cachedConsentParsed = parseConsentPreferences(effectiveRaw);
    return cachedConsentParsed;
  } catch {
    return DEFAULT_CONSENT_PREFERENCES;
  }
}

export function writeClientConsentPreferences(next: {
  analytics: boolean;
  advertising: boolean;
}): ConsentPreferences {
  const payload: ConsentPreferences = {
    version: 1,
    essential: true,
    analytics: next.analytics,
    advertising: next.advertising,
    decided: true,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window === "undefined") {
    return payload;
  }

  const serialized = serializeConsentPreferences(payload);
  try {
    window.localStorage.setItem(DD_CONSENT_STORAGE_KEY, serialized);
    document.cookie = `${DD_CONSENT_COOKIE_NAME}=${encodeURIComponent(
      serialized,
    )}; Path=/; Max-Age=15552000; SameSite=Lax`;

    if (!next.analytics) {
      window.localStorage.removeItem(DD_VISITOR_TOKEN_KEY);
    }

    cachedConsentRaw = serialized;
    cachedConsentParsed = payload;
    window.dispatchEvent(new Event(DD_CONSENT_EVENT));
  } catch {
    // Ignore storage errors in restricted contexts
  }

  return payload;
}

function subscribeConsent(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", callback);
  window.addEventListener(DD_CONSENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DD_CONSENT_EVENT, callback);
  };
}

export function useConsentPreferences(): ConsentPreferences {
  return useSyncExternalStore(
    subscribeConsent,
    readClientConsentSnapshot,
    () => DEFAULT_CONSENT_PREFERENCES,
  );
}

export function readStoredAttributionSnapshot(): AttributionSnapshot | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(DD_ATTRIBUTION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const validated = attributionSnapshotSchema.safeParse(parsedJson);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

export function writeStoredAttributionSnapshot(snapshot: AttributionSnapshot): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(DD_ATTRIBUTION_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore sessionStorage restrictions
  }
}

/**
 * Generates and persists a first-party ephemeral anonymous visitor token ONLY when
 * analytics consent has been granted by the user.
 */
export function getOrCreateConsentedVisitorToken(consentGranted: boolean): {
  token: string;
  isReturning: boolean;
} | null {
  if (typeof window === "undefined" || !consentGranted) {
    return null;
  }
  try {
    const existing = window.localStorage.getItem(DD_VISITOR_TOKEN_KEY);
    if (existing && existing.length >= 8) {
      return { token: existing, isReturning: true };
    }
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(DD_VISITOR_TOKEN_KEY, created);
    return { token: created, isReturning: false };
  } catch {
    return null;
  }
}
