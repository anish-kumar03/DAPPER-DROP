import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { AuditLogsViewer } from "@/features/admin/components/audit-logs-viewer";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository } from "@/repositories";

interface AuditLogsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }
  return value?.trim() ?? "";
}

async function AdminAuditLogsContent({ searchParams }: AuditLogsPageProps) {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const resolved = await searchParams;
  const action = readSingleParam(resolved.action);
  const entityType = readSingleParam(resolved.entityType);
  const status = readSingleParam(resolved.status) || "ALL";
  const rawPage = Number(readSingleParam(resolved.page));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = 25;

  const supabase = await createSupabaseServerClient();
  const result = await adminRepository.listAuditLogsAdmin(supabase, {
    action: action || undefined,
    entityType: entityType || undefined,
    status,
    page,
    limit,
  });

  return (
    <AuditLogsViewer
      items={result.items}
      total={result.total}
      page={page}
      limit={limit}
      filters={{ action, entityType, status }}
    />
  );
}

export default function AdminAuditLogsPage({ searchParams }: AuditLogsPageProps) {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminAuditLogsContent searchParams={searchParams} />
    </Suspense>
  );
}
