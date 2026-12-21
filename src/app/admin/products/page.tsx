import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { getPublicEnv } from "@/config/env.public";
import { ProductsTableManager } from "@/features/admin/components/products-table-manager";
import { adminProductFilterSchema } from "@/features/admin/schemas";
import { requireAdminPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { productRepository } from "@/repositories";

interface AdminProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0]?.trim() || undefined;
  }
  return value?.trim() || undefined;
}

async function AdminProductsContent({ searchParams }: AdminProductsPageProps) {
  const guard = await requireAdminPageContext();
  if (!guard.authorized) {
    return null;
  }

  const rawParams = await searchParams;
  const parsed = adminProductFilterSchema.safeParse({
    q: readParam(rawParams.q),
    productType: readParam(rawParams.productType),
    publishingStatus: readParam(rawParams.publishingStatus),
    featuredStatus: readParam(rawParams.featuredStatus),
    page: readParam(rawParams.page),
    limit: 12,
  });

  const filter = parsed.success
    ? parsed.data
    : {
        q: undefined,
        productType: "ALL" as const,
        publishingStatus: "ALL" as const,
        featuredStatus: "ALL" as const,
        page: 1,
        limit: 12,
      };

  const supabase = await createSupabaseServerClient();
  const result = await productRepository.listAdminProducts(supabase, filter);
  const publicEnv = getPublicEnv();

  return (
    <ProductsTableManager
      items={result.items}
      total={result.total}
      page={filter.page}
      limit={filter.limit}
      supabaseUrl={publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ""}
      filters={{
        q: filter.q ?? "",
        productType: filter.productType,
        publishingStatus: filter.publishingStatus,
        featuredStatus: filter.featuredStatus,
      }}
    />
  );
}

export default function AdminProductsPage({ searchParams }: AdminProductsPageProps) {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AdminProductsContent searchParams={searchParams} />
    </Suspense>
  );
}
