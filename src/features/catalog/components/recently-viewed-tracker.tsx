"use client";

import { useEffect, useRef } from "react";

const RECENT_VIEWED_KEY = "dapper-drop:recently-viewed:v1";
export const RECENT_VIEWED_EVENT = "dapper-drop:recently-viewed-updated";

export function readLocalRecentlyViewedIds(): readonly string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(RECENT_VIEWED_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

function appendLocalRecentlyViewed(slugOrId: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const current = readLocalRecentlyViewedIds().filter((id) => id !== slugOrId);
    const updated = [slugOrId, ...current].slice(0, 12);
    window.localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(RECENT_VIEWED_EVENT));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

interface RecentlyViewedTrackerProps {
  productId: string;
  slug: string;
}

export function RecentlyViewedTracker({ productId, slug }: RecentlyViewedTrackerProps) {
  const sentRef = useRef<string | null>(null);

  useEffect(() => {
    appendLocalRecentlyViewed(slug);

    if (sentRef.current === productId) {
      return;
    }
    sentRef.current = productId;

    void fetch("/api/catalog/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        referrerPath: typeof window !== "undefined" ? window.location.pathname : null,
      }),
    }).catch(() => undefined);
  }, [productId, slug]);

  return null;
}
