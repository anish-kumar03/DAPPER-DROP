import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { ProductEditorForm } from "@/features/admin/components/product-editor-form";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { uuidSchema } from "@/lib/validation/database.schema";
import {
  brandRepository,
  categoryRepository,
  marketplaceRepository,
  productRepository,
} from "@/repositories";

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

async function EditProductContent({ params }: EditProductPageProps) {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const { id } = await params;
  const validId = uuidSchema.safeParse(id);
  if (!validId.success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const [product, brands, categories, marketplaces] = await Promise.all([
    productRepository.getAdminProductById(supabase, validId.data),
    brandRepository.listAllBrandsAdmin(supabase),
    categoryRepository.listAllCategoriesAdmin(supabase),
    marketplaceRepository.listActiveMarketplaces(supabase),
  ]);

  if (!product) {
    notFound();
  }

  const publicEnv = getPublicEnv();

  return (
    <ProductEditorForm
      mode="edit"
      initialProduct={product}
      brands={brands}
      categories={categories}
      marketplaces={marketplaces}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
    />
  );
}

export default function AdminEditProductPage({ params }: EditProductPageProps) {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <EditProductContent params={params} />
    </Suspense>
  );
}
