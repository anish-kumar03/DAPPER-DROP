import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { ProductEditorForm } from "@/features/admin/components/product-editor-form";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  brandRepository,
  categoryRepository,
  marketplaceRepository,
} from "@/repositories";

async function NewProductContent() {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const [brands, categories, marketplaces] = await Promise.all([
    brandRepository.listAllBrandsAdmin(supabase),
    categoryRepository.listAllCategoriesAdmin(supabase),
    marketplaceRepository.listActiveMarketplaces(supabase),
  ]);

  const publicEnv = getPublicEnv();

  return (
    <ProductEditorForm
      mode="create"
      brands={brands}
      categories={categories}
      marketplaces={marketplaces}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
    />
  );
}

export default function AdminNewProductPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <NewProductContent />
    </Suspense>
  );
}
