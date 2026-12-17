"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { Select } from "radix-ui";
import type { SortOption } from "@/types/domain";

const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: "featured", label: "Featured Drops" },
  { value: "discount_desc", label: "Highest Discount" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "newest", label: "Recently Added" },
];

interface SortDropdownProps {
  value: SortOption;
}

export function SortDropdown({ value }: SortDropdownProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(nextSort: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextSort === "featured") {
      params.delete("sort");
    } else {
      params.set("sort", nextSort);
    }
    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        Sort by
      </span>
      <Select.Root value={value} onValueChange={handleChange}>
        <Select.Trigger
          aria-label="Sort products"
          className="inline-flex h-9 min-w-[175px] items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-foreground transition-colors hover:bg-[#EAF5FF]/60 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="inline-flex items-center gap-1.5">
            <ArrowUpDown className="size-3.5 text-[#4E6075]" aria-hidden="true" />
            <Select.Value />
          </span>
          <Select.Icon>
            <ChevronDown className="size-3.5 text-[#4E6075]" aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={6}
            className="z-50 min-w-[190px] overflow-hidden rounded-xl border border-border bg-white p-1 shadow-lg"
          >
            <Select.Viewport>
              {SORT_OPTIONS.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="relative flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-foreground outline-none select-none data-[highlighted]:bg-[#EAF5FF]"
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check className="size-3.5 text-[#172B40]" aria-hidden="true" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
