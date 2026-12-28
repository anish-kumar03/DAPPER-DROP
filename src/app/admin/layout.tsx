import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole, ShieldAlert, ShieldCheck } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { AdminSidebarNav } from "@/features/admin/components/admin-sidebar-nav";
import { requireAdminPageContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Admin Workspace",
  robots: {
    index: false,
    follow: false,
  },
};

async function AdminProtectedShell({ children }: Readonly<{ children: ReactNode }>) {
  const guard = await requireAdminPageContext();

  if (!guard.authorized) {
    return (
      <div className="dd-container py-12">
        <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-[#E65C5C]/30 bg-white p-8 text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-[#FDEEEE] text-[#B92D2D]">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </span>
          <h1 className="dd-text-page-heading text-foreground">Access Restricted</h1>
          <p className="text-sm text-muted-foreground">
            Your signed-in role (<strong>{guard.session.highestRole}</strong>) does not
            have administrator clearance for the Dapper Drop CMS.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button asChild className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]">
              <Link href="/account">Return to Account Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dd-container py-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside
          aria-label="Private admin sidebar"
          className="h-fit space-y-4 rounded-2xl border border-border bg-white p-4 lg:sticky lg:top-24"
        >
          <div className="flex items-center gap-2.5 border-b border-border pb-3">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-[#172B40] text-[#8FC9F4]">
              <LockKeyhole className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground">
                Dapper Drop CMS
              </p>
              <p className="text-[11px] font-semibold text-[#16865B]">
                {guard.session.highestRole}
              </p>
            </div>
          </div>

          <AdminSidebarNav />

          <div className="hidden rounded-xl border border-[#16865B]/25 bg-[#E8F6EF] p-3 text-[11px] text-[#16865B] lg:block">
            <p className="inline-flex items-center gap-1 font-semibold">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              RBAC + RLS Enforced
            </p>
            <p className="mt-1 leading-relaxed">
              Server session verification and PostgreSQL row-level security protect
              every CMS action.
            </p>
          </div>
        </aside>

        <section aria-label="Admin workspace content" className="min-w-0">
          {children}
        </section>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense
      fallback={
        <div className="dd-container py-8">
          <AccountSectionSkeleton />
        </div>
      }
    >
      <AdminProtectedShell>{children}</AdminProtectedShell>
    </Suspense>
  );
}
