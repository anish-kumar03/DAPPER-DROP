import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  Database,
  LayoutDashboard,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Admin Workspace",
  robots: {
    index: false,
    follow: false,
  },
};

const ADMIN_NAV_ITEMS = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Homepage Sections", icon: RefreshCw },
  { label: "Partner Feeds", icon: Database },
  { label: "System Health", icon: Activity, href: "/api/health" },
] as const;

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="dd-container py-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside
          aria-label="Private admin sidebar"
          className="h-fit space-y-4 rounded-2xl border border-border bg-white p-4"
        >
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-[#172B40] text-[#8FC9F4]">
              <LockKeyhole className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-foreground">Dapper Drop Admin</p>
              <p className="text-[11px] text-muted-foreground">Private Shell</p>
            </div>
          </div>

          <nav className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              if ("href" in item && item.href) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-[#EAF5FF]"
                  >
                    <Icon className="size-4 text-[#2C6B9E]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[10px] uppercase">Soon</span>
                </div>
              );
            })}
          </nav>

          <div className="rounded-xl border border-[#E65C5C]/25 bg-[#FDEEEE] p-3 text-[11px] text-[#B92D2D]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Fail-Closed Guard
            </p>
            <p className="mt-1 leading-relaxed">
              Admin mutations remain locked until role-verified Supabase Auth policies
              are enabled.
            </p>
          </div>
        </aside>

        <section aria-label="Admin workspace content">{children}</section>
      </div>
    </div>
  );
}
