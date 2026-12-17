import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { AnalyticsDashboard } from "@/features/admin/components/analytics-dashboard";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository } from "@/repositories";

async function AdminAnalyticsContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const metrics = await adminRepository.getAdminDashboardMetrics(supabase);

  return <AnalyticsDashboard metrics={metrics} />;
}

export default function AdminAnalyticsPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminAnalyticsContent />
    </Suspense>
  );
}
