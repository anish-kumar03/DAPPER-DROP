"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Bookmark,
  Eye,
  Lock,
  Shield,
  SlidersHorizontal,
  UserCircle2,
} from "lucide-react";

const ACCOUNT_NAV_ITEMS = [
  { href: "/account", label: "My Profile", icon: UserCircle2 },
  { href: "/account/saved", label: "Saved Deals", icon: Bookmark },
  { href: "/account/recent", label: "Recently Viewed", icon: Eye },
  { href: "/account/activity", label: "Deal Activity", icon: Activity },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  {
    href: "/account/preferences",
    label: "Account Preferences",
    icon: SlidersHorizontal,
  },
  { href: "/account/security", label: "Security Settings", icon: Lock },
  { href: "/account/privacy", label: "Privacy Settings", icon: Shield },
] as const;

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Account dashboard sections"
      className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
    >
      {ACCOUNT_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/account"
            ? pathname === "/account"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B9E] ${
              active
                ? "bg-[#EAF5FF] text-[#172B40]"
                : "text-muted-foreground hover:bg-[#F7FAFD] hover:text-foreground"
            }`}
          >
            <Icon
              className={`size-4 shrink-0 ${active ? "text-[#2C6B9E]" : ""}`}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
