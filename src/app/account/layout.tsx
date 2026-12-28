import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, UserCircle2 } from "lucide-react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { AccountNav } from "@/features/account/components/account-nav";
import { SignOutButton } from "@/features/account/components/sign-out-button";
import { maskEmail, maskPhoneE164 } from "@/features/auth/utils/phone";
import { requireAuthPageContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Account Dashboard",
  description:
    "Manage your Dapper Drop profile, saved deals, notifications, preferences, security, and privacy settings.",
  robots: {
    index: false,
    follow: false,
  },
};

async function AccountWorkspaceShell({ children }: Readonly<{ children: ReactNode }>) {
  const session = await requireAuthPageContext("/account");

  return (
    <div className="dd-container space-y-6 py-6 sm:py-10">
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Account Dashboard" }]}
      />

      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF5FF] text-[#172B40]">
            <UserCircle2 className="size-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#16865B]">
                <ShieldCheck className="size-3" aria-hidden="true" />
                Verified Session
              </span>
              <span className="rounded-full border border-border bg-[#F7FAFD] px-2.5 py-0.5 text-[11px] font-bold text-[#172B40]">
                {session.highestRole}
              </span>
              {session.deletionRequestedAt ? (
                <span className="rounded-full bg-[#FDEEEE] px-2.5 py-0.5 text-[11px] font-semibold text-[#B92D2D]">
                  Deletion Requested
                </span>
              ) : null}
            </div>
            <h1 className="dd-text-page-heading text-foreground">
              {session.fullName ? `${session.fullName}` : "Account Workspace"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {session.email ? maskEmail(session.email) : ""}
              {session.email && session.phoneE164 ? " • " : ""}
              {session.phoneE164 ? maskPhoneE164(session.phoneE164) : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {session.isAdmin ? (
            <Button asChild variant="outline">
              <Link href="/admin">Admin Console</Link>
            </Button>
          ) : null}
          <SignOutButton />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit rounded-2xl border border-border bg-white p-3">
          <AccountNav />
        </aside>

        <section aria-label="Account dashboard content" className="min-w-0 space-y-6">
          {children}
        </section>
      </div>
    </div>
  );
}

export default function AccountLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <AccountSectionSkeleton />
        </div>
      }
    >
      <AccountWorkspaceShell>{children}</AccountWorkspaceShell>
    </Suspense>
  );
}
