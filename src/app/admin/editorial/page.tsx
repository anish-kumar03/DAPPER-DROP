import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { EditorialManager } from "@/features/admin/components/editorial-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getAdminEditorialWorkspaceData } from "@/services/editorial-cms.service";

async function AdminEditorialContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const workspace = await getAdminEditorialWorkspaceData(supabase);

  return (
    <EditorialManager
      initialArticles={workspace.articles}
      initialCategories={workspace.categories}
      availableProducts={workspace.availableProducts}
      serverNowMs={workspace.serverNowMs}
    />
  );
}

export default function AdminEditorialPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminEditorialContent />
    </Suspense>
  );
}
