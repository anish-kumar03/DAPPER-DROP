"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "cn";

interface SearchBarProps {
  initialQuery?: string;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  onSubmitSearch?: () => void;
}

export function SearchBar({
  initialQuery = "",
  placeholder = "Search shirts, sneakers, grooming...",
  className,
  compact = false,
  onSubmitSearch,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/search");
    } else {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
    onSubmitSearch?.();
  }

  return (
    <form
      role="search"
      aria-label="Search Dapper Drop catalog"
      onSubmit={handleSubmit}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-xl border border-border bg-[#F7FAFD] px-3 transition-colors focus-within:border-[#66B3ED] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8FC9F4]/40",
        compact ? "h-9" : "h-10",
        className,
      )}
    >
      <Search className="size-4 shrink-0 text-[#4E6075]" aria-hidden="true" />
      <input
        type="search"
        name="q"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label="Search products, brands, or categories"
        className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-[#718096] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {query ? (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search query"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
      <button
        type="submit"
        className="shrink-0 rounded-lg bg-[#8FC9F4] px-2.5 py-1 text-xs font-semibold text-[#172B40] transition-colors hover:bg-[#66B3ED]"
      >
        Search
      </button>
    </form>
  );
}
