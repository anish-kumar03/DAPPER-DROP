import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { AutomationPanel } from "@/features/admin/components/automation-panel";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getAutomationDashboardData } from "@/services/deal-automation.service";

async function AdminAutomationContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const data = await getAutomationDashboardData(supabase);

  return <AutomationPanel data={data} />;
}

export default function AdminAutomationPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminAutomationContent />
    </Suspense>
  );
}
