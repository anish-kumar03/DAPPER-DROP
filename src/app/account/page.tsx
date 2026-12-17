import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Bookmark, History, ShieldCheck, UserCircle2 } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Account Overview",
  description:
    "Manage your saved deals, alert channel preferences, and Dapper Drop account settings.",
};

export default function AccountPage() {
  return (
    <div className="dd-container space-y-8 py-6 sm:py-10">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Account" }]} />

      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF5FF] text-[#172B40]">
            <UserCircle2 className="size-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <span className="inline-flex rounded-full border border-border bg-[#F7FAFD] px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
              Guest Preview • Supabase Auth Connects Next
            </span>
            <h1 className="dd-text-page-heading text-foreground">Account Workspace</h1>
            <p className="text-sm text-muted-foreground">
              Manage saved drops, price-drop notification channels, and personal sizing
              preferences.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button asChild className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]">
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/register">Create Account</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link
          href="/saved"
          className="rounded-2xl border border-border bg-white p-6 transition-colors hover:border-[#66B3ED]"
        >
          <Bookmark className="mb-3 size-5 text-[#2C6B9E]" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">Saved Deals</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Inspect bookmarked fashion, footwear, and grooming drops.
          </p>
        </Link>

        <Link
          href="/history"
          className="rounded-2xl border border-border bg-white p-6 transition-colors hover:border-[#66B3ED]"
        >
          <History className="mb-3 size-5 text-[#2C6B9E]" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">Price History</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Track price deltas and historical low indicators across categories.
          </p>
        </Link>

        <div className="rounded-2xl border border-border bg-white p-6">
          <Bell className="mb-3 size-5 text-[#2C6B9E]" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">Alert Channels</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Email (SMTP) and SMS alert thresholds activate once authentication and
            notification services are wired.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-[#EAF5FF]/50 p-5 text-xs text-[#172B40]">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Row-Level Security (RLS) policies and SSR cookie sessions are isolated in{" "}
          <code>src/lib/db/supabase-server.ts</code> and will gate personalized account
          mutations fail-closed.
        </p>
      </div>
    </div>
  );
}
