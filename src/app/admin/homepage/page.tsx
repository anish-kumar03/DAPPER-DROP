import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { HomepageCmsManager } from "@/features/admin/components/homepage-cms-manager";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { adminRepository, brandRepository, productRepository } from "@/repositories";

async function AdminHomepageContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const [sections, banners, brands, productPage] = await Promise.all([
    adminRepository.listHomepageSections(supabase),
    adminRepository.listAllBannersAdmin(supabase),
    brandRepository.listAllBrandsAdmin(supabase),
    productRepository.listAdminProducts(supabase, { page: 1, limit: 30 }),
  ]);

  const publicEnv = getPublicEnv();

  return (
    <HomepageCmsManager
      sections={sections}
      banners={banners}
      brands={brands}
      products={productPage.items}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
    />
  );
}

export default function AdminHomepageCmsPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminHomepageContent />
    </Suspense>
  );
}
