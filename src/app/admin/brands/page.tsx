import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { BrandsManager } from "@/features/admin/components/brands-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { brandRepository } from "@/repositories";

async function AdminBrandsContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const brands = await brandRepository.listAllBrandsAdmin(supabase);
  const publicEnv = getPublicEnv();

  return (
    <BrandsManager
      brands={brands}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
    />
  );
}

export default function AdminBrandsPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminBrandsContent />
    </Suspense>
  );
}
