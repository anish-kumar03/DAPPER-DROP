"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const STORAGE_KEY = "dapper-drop:saved-deals:v1";
const SAVED_EVENT = "dapper-drop:saved-deals-updated";
const EMPTY_SAVED: readonly string[] = [];
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let cachedRawSnapshot = "";
let cachedParsedSnapshot: readonly string[] = EMPTY_SAVED;

interface SavedDealsContextValue {
  readonly savedIds: readonly string[];
  readonly hydrated: boolean;
  readonly storageMode: "local" | "account";
  readonly isSaved: (productId: string) => boolean;
  readonly toggleSaved: (productId: string, offerId?: string | null) => boolean;
  readonly clearAllSaved: () => void;
}

const SavedDealsContext = createContext<SavedDealsContextValue | null>(null);

function readLocalSavedIdsSnapshot(): readonly string[] {
  if (typeof window === "undefined") {
    return EMPTY_SAVED;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
    if (raw === cachedRawSnapshot) {
      return cachedParsedSnapshot;
    }

    cachedRawSnapshot = raw;
    if (!raw) {
      cachedParsedSnapshot = EMPTY_SAVED;
      return cachedParsedSnapshot;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedParsedSnapshot = EMPTY_SAVED;
      return cachedParsedSnapshot;
    }

    cachedParsedSnapshot = Array.from(
      new Set(parsed.filter((entry): entry is string => typeof entry === "string")),
    );
    return cachedParsedSnapshot;
  } catch {
    return EMPTY_SAVED;
  }
}

function writeLocalSavedIds(ids: readonly string[]) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const unique = Array.from(new Set(ids));
    const raw = JSON.stringify(unique);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRawSnapshot = raw;
    cachedParsedSnapshot = unique;
    window.dispatchEvent(new Event(SAVED_EVENT));
  } catch {
    // Ignore browser quota or private-mode persistence errors
  }
}

function subscribeLocalSavedIds(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", callback);
  window.addEventListener(SAVED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SAVED_EVENT, callback);
  };
}

function subscribeNoop() {
  return () => {};
}

export function SavedDealsProvider({ children }: { children: ReactNode }) {
  const localIds = useSyncExternalStore(
    subscribeLocalSavedIds,
    readLocalSavedIdsSnapshot,
    () => EMPTY_SAVED,
  );

  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accountSavedIds, setAccountSavedIds] = useState<readonly string[] | null>(
    null,
  );

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const controller = new AbortController();

    void (async () => {
      try {
        const sessionRes = await fetch("/api/auth/session", {
          signal: controller.signal,
        });
        if (!sessionRes.ok) {
          return;
        }
        const sessionJson = (await sessionRes.json()) as {
          authenticated?: boolean;
        };
        if (!sessionJson.authenticated) {
          return;
        }

        const savedRes = await fetch("/api/account/saved", {
          signal: controller.signal,
        });
        if (!savedRes.ok) {
          return;
        }
        const savedJson = (await savedRes.json()) as {
          savedProducts?: readonly { product_id: string }[];
        };

        const serverIds = Array.from(
          new Set((savedJson.savedProducts ?? []).map((row) => row.product_id)),
        );

        // Migrate any anonymous UUID saves safely into PostgreSQL on login
        const pendingLocalUuids = readLocalSavedIdsSnapshot().filter(
          (id) => UUID_REGEX.test(id) && !serverIds.includes(id),
        );

        if (pendingLocalUuids.length > 0) {
          for (const uuid of pendingLocalUuids) {
            await fetch("/api/account/saved", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: uuid }),
              signal: controller.signal,
            }).catch(() => undefined);
          }
          const refreshed = await fetch("/api/account/saved", {
            signal: controller.signal,
          }).catch(() => null);
          if (refreshed && refreshed.ok) {
            const refreshedJson = (await refreshed.json()) as {
              savedProducts?: readonly { product_id: string }[];
            };
            const merged = Array.from(
              new Set((refreshedJson.savedProducts ?? []).map((row) => row.product_id)),
            );
            if (!controller.signal.aborted) {
              setIsAuthenticated(true);
              setAccountSavedIds(merged);
            }
            return;
          }
        }

        if (!controller.signal.aborted) {
          setIsAuthenticated(true);
          setAccountSavedIds(serverIds);
        }
      } catch {
        // Offline or unconfigured database stays cleanly in local persistence
      }
    })();

    return () => controller.abort();
  }, [hydrated]);

  const savedIds = useMemo(
    () => (isAuthenticated && accountSavedIds !== null ? accountSavedIds : localIds),
    [isAuthenticated, accountSavedIds, localIds],
  );

  const isSaved = useCallback(
    (productId: string) => savedIds.includes(productId),
    [savedIds],
  );

  const toggleSaved = useCallback(
    (productId: string, offerId?: string | null): boolean => {
      const current =
        isAuthenticated && accountSavedIds !== null
          ? accountSavedIds
          : readLocalSavedIdsSnapshot();
      const exists = current.includes(productId);
      const nextIds = exists
        ? current.filter((id) => id !== productId)
        : [productId, ...current];

      if (isAuthenticated && UUID_REGEX.test(productId)) {
        setAccountSavedIds(nextIds);
        void fetch("/api/account/saved", {
          method: exists ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            exists ? { productId } : { productId, offerId: offerId ?? null },
          ),
        }).catch(() => undefined);
        return !exists;
      }

      writeLocalSavedIds(nextIds);
      return !exists;
    },
    [isAuthenticated, accountSavedIds],
  );

  const clearAllSaved = useCallback(() => {
    if (isAuthenticated && accountSavedIds !== null) {
      const snapshot = [...accountSavedIds];
      setAccountSavedIds(EMPTY_SAVED);
      for (const productId of snapshot) {
        if (UUID_REGEX.test(productId)) {
          void fetch("/api/account/saved", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId }),
          }).catch(() => undefined);
        }
      }
      return;
    }

    writeLocalSavedIds(EMPTY_SAVED);
  }, [isAuthenticated, accountSavedIds]);

  const value = useMemo<SavedDealsContextValue>(
    () => ({
      savedIds,
      hydrated,
      storageMode: isAuthenticated ? "account" : "local",
      isSaved,
      toggleSaved,
      clearAllSaved,
    }),
    [savedIds, hydrated, isAuthenticated, isSaved, toggleSaved, clearAllSaved],
  );

  return (
    <SavedDealsContext.Provider value={value}>{children}</SavedDealsContext.Provider>
  );
}

export function useSavedDeals(): SavedDealsContextValue {
  const ctx = useContext(SavedDealsContext);
  if (!ctx) {
    throw new Error("useSavedDeals must be used inside SavedDealsProvider");
  }
  return ctx;
}
