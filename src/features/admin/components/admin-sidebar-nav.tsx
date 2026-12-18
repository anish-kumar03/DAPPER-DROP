"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  Megaphone,
  Package,
  Plug,
  PlusSquare,
  RefreshCw,
  Tag,
  Users,
} from "lucide-react";
import { cn } from "cn";

const ADMIN_NAV_LINKS = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Products", href: "/admin/products", icon: Package, exact: true },
  { label: "Add Product", href: "/admin/products/new", icon: PlusSquare, exact: true },
  { label: "Categories", href: "/admin/categories", icon: FolderTree, exact: true },
  { label: "Brands", href: "/admin/brands", icon: Tag, exact: true },
  { label: "Homepage CMS", href: "/admin/homepage", icon: LayoutTemplate, exact: true },
  { label: "Editorial", href: "/admin/editorial", icon: BookOpen, exact: true },
  { label: "Integrations", href: "/admin/integrations", icon: Plug, exact: true },
  { label: "Automation", href: "/admin/automation", icon: RefreshCw, exact: true },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, exact: true },
  { label: "Monetization", href: "/admin/monetization", icon: Megaphone, exact: true },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ClipboardList, exact: true },
  { label: "Users & Roles", href: "/admin/users", icon: Users, exact: true },
  { label: "System Health", href: "/api/health", icon: Activity, exact: true },
] as const;

function isNavActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) {
    if (href === "/admin/products" && pathname.startsWith("/admin/products/")) {
      return pathname !== "/admin/products/new";
    }
    return pathname === href;
  }
  return pathname.startsWith(href);
}

export function AdminSidebarNav() {
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Admin sections" className="hidden space-y-1 lg:block">
        {ADMIN_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                active
                  ? "bg-[#8FC9F4]/35 text-[#172B40] ring-1 ring-[#66B3ED]/50"
                  : "text-foreground hover:bg-[#EAF5FF]",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-[#172B40]" : "text-[#2C6B9E]",
                )}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <nav
        aria-label="Mobile admin navigation"
        className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden"
      >
        {ADMIN_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors",
                active
                  ? "border-[#66B3ED] bg-[#8FC9F4]/35 text-[#172B40]"
                  : "border-border bg-white text-foreground hover:bg-[#EAF5FF]",
              )}
            >
              <Icon className="size-3.5 text-[#2C6B9E]" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
