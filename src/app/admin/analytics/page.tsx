import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { AnalyticsDashboard } from "@/features/admin/components/analytics-dashboard";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository } from "@/repositories";

async function AdminAnalyticsContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const resolved = await searchParams;
  const rawDays = Array.isArray(resolved.days) ? resolved.days[0] : resolved.days;
  const parsedDays = Number.parseInt(rawDays ?? "30", 10);
  const days =
    Number.isFinite(parsedDays) &&
    (parsedDays === 7 || parsedDays === 30 || parsedDays === 90)
      ? parsedDays
      : 30;

  const supabase = await createSupabaseServerClient();
  const [metrics, report] = await Promise.all([
    adminRepository.getAdminDashboardMetrics(supabase),
    adminRepository.getAdminPhase10AnalyticsReport(supabase, days),
  ]);

  return <AnalyticsDashboard metrics={metrics} report={report} />;
}

export default function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminAnalyticsContent searchParams={searchParams} />
    </Suspense>
  );
}
