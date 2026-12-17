"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const SAVED_STORAGE_KEY = "dapper-drop:saved-deals:v1";
const EMPTY_IDS: readonly string[] = [];

let cachedRaw: string | null = null;
let cachedParsed: readonly string[] = EMPTY_IDS;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readSnapshot(): readonly string[] {
  if (typeof window === "undefined") {
    return EMPTY_IDS;
  }

  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_IDS;
      return cachedParsed;
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.every((item): item is string => typeof item === "string")
    ) {
      cachedParsed = parsed;
      return cachedParsed;
    }
    cachedParsed = EMPTY_IDS;
    return cachedParsed;
  } catch {
    return EMPTY_IDS;
  }
}

function writeSnapshot(nextIds: readonly string[]) {
  try {
    const serialized = JSON.stringify(nextIds);
    window.localStorage.setItem(SAVED_STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = nextIds;
  } catch {
    // Ignore storage access errors in private browsing contexts.
  }
  emitChange();
}

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === SAVED_STORAGE_KEY) {
      cachedRaw = null;
      onStoreChange();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function subscribeHydrated(): () => void {
  return () => undefined;
}

interface SavedDealsContextValue {
  readonly savedIds: readonly string[];
  readonly hydrated: boolean;
  readonly isSaved: (productId: string) => boolean;
  readonly toggleSaved: (productId: string) => boolean;
  readonly removeSaved: (productId: string) => void;
  readonly clearAll: () => void;
}

const SavedDealsContext = createContext<SavedDealsContextValue | undefined>(undefined);

export function SavedDealsProvider({ children }: { children: ReactNode }) {
  const savedIds = useSyncExternalStore(subscribe, readSnapshot, () => EMPTY_IDS);
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );

  const isSaved = useCallback(
    (productId: string) => savedIds.includes(productId),
    [savedIds],
  );

  const toggleSaved = useCallback((productId: string) => {
    const current = readSnapshot();
    const exists = current.includes(productId);
    const next = exists
      ? current.filter((id) => id !== productId)
      : [productId, ...current];
    writeSnapshot(next);
    return !exists;
  }, []);

  const removeSaved = useCallback((productId: string) => {
    const current = readSnapshot();
    writeSnapshot(current.filter((id) => id !== productId));
  }, []);

  const clearAll = useCallback(() => {
    writeSnapshot(EMPTY_IDS);
  }, []);

  const value = useMemo<SavedDealsContextValue>(
    () => ({
      savedIds,
      hydrated,
      isSaved,
      toggleSaved,
      removeSaved,
      clearAll,
    }),
    [savedIds, hydrated, isSaved, toggleSaved, removeSaved, clearAll],
  );

  return (
    <SavedDealsContext.Provider value={value}>{children}</SavedDealsContext.Provider>
  );
}

export function useSavedDeals(): SavedDealsContextValue {
  const ctx = useContext(SavedDealsContext);
  if (!ctx) {
    return {
      savedIds: EMPTY_IDS,
      hydrated: false,
      isSaved: () => false,
      toggleSaved: () => false,
      removeSaved: () => undefined,
      clearAll: () => undefined,
    };
  }
  return ctx;
}
