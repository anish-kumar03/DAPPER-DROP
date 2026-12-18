"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import type { SortOption } from "@/types/domain";

const SORT_OPTIONS: readonly {
  value: Exclude<SortOption, "featured">;
  label: string;
}[] = [
  { value: "recommended", label: "Recommended" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "discount_desc", label: "Highest Discount" },
  { value: "popular", label: "Most Popular" },
  { value: "trending", label: "Trending" },
];

interface SortDropdownProps {
  value: SortOption;
}

export function SortDropdown({ value }: SortDropdownProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const normalizedValue: Exclude<SortOption, "featured"> =
    value === "featured" ? "recommended" : value;

  function handleChange(nextValue: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextValue === "recommended") {
      params.delete("sort");
    } else {
      params.set("sort", nextValue);
    }
    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Sort by:</span>
      <Select.Root value={normalizedValue} onValueChange={handleChange}>
        <Select.Trigger
          aria-label="Sort products"
          className="inline-flex h-9 min-w-[190px] items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-foreground transition-colors hover:border-[#8FC9F4] focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Select.Value />
          <Select.Icon>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={6}
            className="z-50 min-w-[200px] overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-lg"
          >
            <Select.Viewport>
              {SORT_OPTIONS.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-foreground select-none data-[highlighted]:bg-[#EAF5FF] data-[highlighted]:outline-none"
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
