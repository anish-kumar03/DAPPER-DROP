"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Flame, Grid2X2, Home, User } from "lucide-react";
import { MOBILE_BOTTOM_NAV_ITEMS } from "@/config/navigation";
import { useSavedDeals } from "@/features/saved/saved-deals-context";

const NAV_ICONS = {
  home: Home,
  categories: Grid2X2,
  deals: Flame,
  saved: Bookmark,
  account: User,
} as const;

function ActiveRoutePill({ href }: { href: string }) {
  const pathname = usePathname();
  const isActive =
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  if (!isActive) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-full bg-[#EAF5FF] ring-1 ring-[#66B3ED]/40"
    />
  );
}

export function MobileBottomNav() {
  const { savedIds, hydrated } = useSavedDeals();

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.key];

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-[#172B40] transition-colors"
              >
                <span className="relative inline-flex items-center justify-center rounded-full px-2.5 py-0.5">
                  <Suspense fallback={null}>
                    <ActiveRoutePill href={item.href} />
                  </Suspense>
                  <Icon className="relative z-10 size-4" aria-hidden="true" />
                  {item.key === "saved" && hydrated && savedIds.length > 0 ? (
                    <span className="absolute -top-1 -right-1 z-20 inline-flex size-4 items-center justify-center rounded-full bg-[#8FC9F4] text-[10px] font-bold text-[#172B40]">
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
