"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Clock, Search, TrendingUp, X } from "lucide-react";
import { cn } from "cn";
import { trackSearchQuery } from "@/lib/analytics/tracker";
import type {
  PopularSearchTerm,
  SearchSuggestionItem,
  SearchSuggestionsResult,
} from "@/providers/search/search-provider";

const RECENT_SEARCHES_KEY = "dapper-drop:recent-searches:v1";
const RECENT_SEARCHES_EVENT = "dapper-drop:recent-searches-updated";
const EMPTY_RECENT_SEARCHES: readonly string[] = [];
let cachedRawRecent = "";
let cachedParsedRecent: readonly string[] = EMPTY_RECENT_SEARCHES;

function readLocalRecentSearches(): readonly string[] {
  if (typeof window === "undefined") {
    return EMPTY_RECENT_SEARCHES;
  }
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY) ?? "";
    if (raw === cachedRawRecent) {
      return cachedParsedRecent;
    }
    cachedRawRecent = raw;
    if (!raw) {
      cachedParsedRecent = EMPTY_RECENT_SEARCHES;
      return cachedParsedRecent;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedParsedRecent = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, 6)
      : EMPTY_RECENT_SEARCHES;
    return cachedParsedRecent;
  } catch {
    return EMPTY_RECENT_SEARCHES;
  }
}

function saveLocalRecentSearch(term: string) {
  if (typeof window === "undefined") {
    return;
  }
  const clean = term.trim();
  if (clean.length < 2) {
    return;
  }
  try {
    const existing = readLocalRecentSearches().filter(
      (item) => item.toLowerCase() !== clean.toLowerCase(),
    );
    const updated = [clean, ...existing].slice(0, 6);
    const raw = JSON.stringify(updated);
    window.localStorage.setItem(RECENT_SEARCHES_KEY, raw);
    cachedRawRecent = raw;
    cachedParsedRecent = updated;
    window.dispatchEvent(new Event(RECENT_SEARCHES_EVENT));
  } catch {
    // Ignore storage write errors in private browsing mode
  }
}

function subscribeRecentSearches(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", callback);
  window.addEventListener(RECENT_SEARCHES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(RECENT_SEARCHES_EVENT, callback);
  };
}

interface SearchBarProps {
  defaultQuery?: string;
  placeholder?: string;
  compact?: boolean;
  className?: string;
  onSubmitSearch?: (query: string) => void;
}

export function SearchBar({
  defaultQuery = "",
  placeholder = "Search shirts, sneakers, watches, skincare...",
  compact = false,
  className,
  onSubmitSearch,
}: SearchBarProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const [query, setQuery] = useState(defaultQuery);
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<readonly SearchSuggestionItem[]>([]);
  const [popularSearches, setPopularSearches] = useState<readonly PopularSearchTerm[]>(
    [],
  );
  const [serverRecent, setServerRecent] = useState<readonly string[]>([]);

  const localRecent = useSyncExternalStore(
    subscribeRecentSearches,
    readLocalRecentSearches,
    () => EMPTY_RECENT_SEARCHES,
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/catalog/search?suggest=1&q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as SearchSuggestionsResult;
        if (!controller.signal.aborted) {
          setSuggestions(data.suggestions ?? []);
          setPopularSearches(data.popularSearches ?? []);
          setServerRecent(data.recentSearches ?? []);
        }
      } catch {
        // Silent cancel or offline fallback
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, isOpen]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function navigateToSearch(rawTerm: string) {
    const trimmed = rawTerm.trim();
    if (trimmed.length >= 2) {
      saveLocalRecentSearch(trimmed);
      trackSearchQuery({ searchTerm: trimmed });
    }
    setIsOpen(false);
    if (onSubmitSearch) {
      onSubmitSearch(trimmed);
      return;
    }
    const target = trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search";
    router.push(target);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateToSearch(query);
  }

  const combinedRecent = Array.from(new Set([...serverRecent, ...localRecent])).slice(
    0,
    5,
  );
  const showDropdown =
    isOpen &&
    (suggestions.length > 0 || combinedRecent.length > 0 || popularSearches.length > 0);

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form
        role="search"
        onSubmit={handleSubmit}
        className="relative flex w-full items-center"
      >
        <label htmlFor={inputId} className="sr-only">
          Search Dapper Drop catalog
        </label>
        <Search
          className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          name="q"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-label="Search products, brands, or categories"
          autoComplete="off"
          className={cn(
            "w-full rounded-xl border border-border bg-white pr-18 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-[#8FC9F4] focus-visible:ring-2 focus-visible:ring-[#8FC9F4]/30 focus-visible:outline-none",
            compact ? "h-9" : "h-10",
          )}
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSuggestions([]);
            }}
            aria-label="Clear search"
            className="absolute right-12 inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="submit"
          aria-label="Submit search"
          className="absolute right-1.5 inline-flex h-7 items-center justify-center rounded-lg bg-[#EAF5FF] px-2.5 text-xs font-semibold text-[#172B40] transition-colors hover:bg-[#8FC9F4]/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Go
        </button>
      </form>

      {showDropdown ? (
        <div
          id={listboxId}
          role="region"
          aria-label="Search suggestions"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 overflow-hidden rounded-xl border border-border bg-white p-3 shadow-lg"
        >
          {suggestions.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Suggestions
              </p>
              <ul className="space-y-0.5">
                {suggestions.map((suggestion) => (
                  <li key={`${suggestion.type}-${suggestion.href}`}>
                    <Link
                      href={suggestion.href}
                      onClick={() => {
                        saveLocalRecentSearch(suggestion.label);
                        setIsOpen(false);
                      }}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-foreground transition-colors hover:bg-[#EAF5FF]"
                    >
                      <span className="font-medium">{suggestion.label}</span>
                      <span className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] text-muted-foreground">
                        {suggestion.subLabel ?? suggestion.type}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {combinedRecent.length > 0 ? (
            <div className="mt-2 border-t border-border/70 pt-2">
              <p className="mb-1.5 flex items-center gap-1 px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                <Clock className="size-3" aria-hidden="true" />
                Recent Searches
              </p>
              <div className="flex flex-wrap gap-1.5 px-2">
                {combinedRecent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      navigateToSearch(term);
                    }}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-[#8FC9F4] hover:bg-[#EAF5FF]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {popularSearches.length > 0 ? (
            <div className="mt-2 border-t border-border/70 pt-2">
              <p className="mb-1.5 flex items-center gap-1 px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                <TrendingUp className="size-3" aria-hidden="true" />
                Popular Searches
              </p>
              <div className="flex flex-wrap gap-1.5 px-2">
                {popularSearches.map((item) => (
                  <button
                    key={item.queryText}
                    type="button"
                    onClick={() => {
                      setQuery(item.queryText);
                      navigateToSearch(item.queryText);
                    }}
                    className="rounded-full border border-[#8FC9F4]/50 bg-[#EAF5FF]/60 px-2.5 py-1 text-[11px] font-medium text-[#172B40] transition-colors hover:bg-[#8FC9F4]/35"
                  >
                    {item.queryText}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
