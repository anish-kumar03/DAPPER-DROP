import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { MonetizationManager } from "@/features/admin/components/monetization-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getAdminMonetizationWorkspace } from "@/services/monetization.service";

async function AdminMonetizationContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const workspace = await getAdminMonetizationWorkspace(supabase);

  return (
    <MonetizationManager
      initialSettings={workspace.settings}
      initialSlots={workspace.slots}
      initialConversions={workspace.conversions}
      marketplaces={workspace.marketplaces}
      envPublisherIdConfigured={workspace.envPublisherIdConfigured}
    />
  );
}

export default function AdminMonetizationPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminMonetizationContent />
    </Suspense>
  );
}
