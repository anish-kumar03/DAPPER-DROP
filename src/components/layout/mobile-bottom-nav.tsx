"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Flame, Grid2X2, Home, User } from "lucide-react";
import { cn } from "cn";
import { MOBILE_BOTTOM_NAV_ITEMS } from "@/config/navigation";
import { useSavedDeals } from "@/features/saved/saved-deals-context";

const NAV_ICONS = {
  home: Home,
  categories: Grid2X2,
  deals: Flame,
  saved: Bookmark,
  account: User,
} as const;

export function MobileBottomNav() {
  const pathname = usePathname();
  const { savedIds, hydrated } = useSavedDeals();

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.key];
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                  isActive ? "text-[#172B40]" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "relative inline-flex items-center justify-center rounded-full px-2.5 py-0.5",
                    isActive && "bg-[#EAF5FF]",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.key === "saved" && hydrated && savedIds.length > 0 ? (
                    <span className="absolute -top-1 -right-1 inline-flex size-4 items-center justify-center rounded-full bg-[#8FC9F4] text-[10px] font-bold text-[#172B40]">
                      {savedIds.length}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
