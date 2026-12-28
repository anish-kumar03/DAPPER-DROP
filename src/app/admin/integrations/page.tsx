import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { IntegrationsManager } from "@/features/admin/components/integrations-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getAffiliateIntegrationStatus } from "@/services/marketplace-sync.service";

async function AdminIntegrationsContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const status = await getAffiliateIntegrationStatus(supabase);

  return <IntegrationsManager status={status} />;
}

export default function AdminIntegrationsPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminIntegrationsContent />
    </Suspense>
  );
}
