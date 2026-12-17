import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import {
  RoleManagementPanel,
  type RoleAssignmentRecord,
} from "@/features/admin/components/role-management-panel";
import { UsersManager } from "@/features/admin/components/users-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getMaskedAdminUsersDirectory } from "@/services/admin-cms.service";

interface AdminUsersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }
  return value?.trim() ?? "";
}

async function AdminUsersContent({ searchParams }: AdminUsersPageProps) {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const resolved = await searchParams;
  const q = readParam(resolved.q);
  const rawPage = Number(readParam(resolved.page));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = 20;

  const supabase = await createSupabaseServerClient();
  const [directory, rolesRes] = await Promise.all([
    getMaskedAdminUsersDirectory({
      client: supabase,
      q: q || undefined,
      page,
      limit,
    }),
    supabase
      .from("user_roles")
      .select("id, user_id, role, granted_by, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const assignments: RoleAssignmentRecord[] = rolesRes.data ?? [];

  return (
    <div className="space-y-6">
      <UsersManager
        items={directory.items}
        total={directory.total}
        page={page}
        limit={limit}
        q={q}
      />
      <RoleManagementPanel
        isSuperAdmin={guard.session.isSuperAdmin}
        initialAssignments={assignments}
      />
    </div>
  );
}

export default function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminUsersContent searchParams={searchParams} />
    </Suspense>
  );
}
