import { Suspense } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { getEnabledHomepageSections } from "@/config/homepage";
import {
  RoleManagementPanel,
  type RoleAssignmentRecord,
} from "@/features/admin/components/role-management-panel";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

async function AdminConsoleContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const sections = getEnabledHomepageSections();
  const supabase = await createSupabaseServerClient();
  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("id, user_id, role, granted_by, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  const assignments: RoleAssignmentRecord[] = roleRows ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#172B40]">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Role-Protected Admin Console • {guard.session.highestRole}
            </span>
            <h1 className="dd-text-page-heading text-foreground">
              Operations &amp; Merchandising Console
            </h1>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/api/health">Inspect /api/health</Link>
          </Button>
        </div>

        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Protected administration workspace for role access governance, homepage
          merchandising, and verified affiliate feed controls.
        </p>
      </div>

      <RoleManagementPanel
        isSuperAdmin={guard.session.isSuperAdmin}
        initialAssignments={assignments}
      />

      <div className="rounded-2xl border border-border bg-white p-6">
        <h2 className="text-base font-bold text-foreground">
          Configured Homepage Sections ({sections.length})
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Driven centrally by <code>src/config/homepage.ts</code>.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-4 font-semibold">Order</th>
                <th className="py-2 pr-4 font-semibold">Section Key</th>
                <th className="py-2 pr-4 font-semibold">Heading</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sections.map((section) => (
                <tr key={section.id}>
                  <td className="py-2.5 pr-4 font-mono">{section.order}</td>
                  <td className="py-2.5 pr-4 font-mono text-[#2C6B9E]">{section.id}</td>
                  <td className="py-2.5 pr-4 font-medium text-foreground">
                    {section.title}
                  </td>
                  <td className="py-2.5 font-semibold text-[#16865B]">Enabled</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AdminShellPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminConsoleContent />
    </Suspense>
  );
}
