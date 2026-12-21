import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { CategoriesManager } from "@/features/admin/components/categories-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { categoryRepository } from "@/repositories";

async function AdminCategoriesContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const categories = await categoryRepository.listAllCategoriesAdmin(supabase);
  const publicEnv = getPublicEnv();

  return (
    <CategoriesManager
      categories={categories}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
    />
  );
}

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminCategoriesContent />
    </Suspense>
  );
}
