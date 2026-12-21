"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu } from "lucide-react";
import { SearchBar } from "@/components/common/search-bar";
import { Drawer } from "@/components/ui/drawer";
import {
  ACCOUNT_MENU_LINKS,
  FEATURED_COLLECTION_LINKS,
  STOREFRONT_CATEGORIES,
} from "@/config/navigation";
import { cn } from "cn";

export function MobileNavDrawer() {
  const [open, setOpen] = useState(false);
  const [expandedSlug, setExpandedSlug] = useState<string | null>("clothing");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open mobile navigation menu"
        className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-white text-foreground transition-colors hover:bg-[#EAF5FF] lg:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      <Drawer
        open={open}
        onOpenChange={setOpen}
        side="left"
        title="Dapper Drop"
        description="Style Drops. Smarter Finds."
      >
        <div className="space-y-6 pb-8">
          <SearchBar compact onSubmitSearch={() => setOpen(false)} />

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Departments
            </p>
            <div className="space-y-1.5">
              {STOREFRONT_CATEGORIES.map((category) => {
                const isExpanded = expandedSlug === category.slug;
                return (
                  <div
                    key={category.slug}
                    className="overflow-hidden rounded-xl border border-border bg-[#F7FAFD]"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedSlug(isExpanded ? null : category.slug)}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-foreground"
                    >
                      <span>{category.name}</span>
                      <ChevronDown
                        className={cn(
                          "size-4 transition-transform",
                          isExpanded && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    {isExpanded ? (
                      <div className="border-t border-border bg-white px-3.5 py-2.5">
                        <Link
                          href={category.href}
                          onClick={() => setOpen(false)}
                          className="mb-2 block text-xs font-semibold text-[#172B40] underline underline-offset-4"
                        >
                          All {category.name}
                        </Link>
                        <ul className="grid grid-cols-2 gap-1.5">
                          {category.subcategories.map((sub) => (
                            <li key={sub.slug}>
                              <Link
                                href={sub.href}
                                onClick={() => setOpen(false)}
                                className="block rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-[#EAF5FF] hover:text-foreground"
                              >
                                {sub.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Featured Collections
            </p>
            <ul className="grid grid-cols-1 gap-1">
              {FEATURED_COLLECTION_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-[#EAF5FF]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Account &amp; Tools
            </p>
            <ul className="grid grid-cols-1 gap-1">
              {ACCOUNT_MENU_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-[#EAF5FF] hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Drawer>
    </>
  );
}
