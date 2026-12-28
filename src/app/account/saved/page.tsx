import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { SavedDealsAccountPanel } from "@/features/account/components/saved-deals-account-panel";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function SavedDealsContent() {
  const session = await requireAuthPageContext("/account/saved");
  const supabase = await createSupabaseServerClient();
  const rows = await userRepository.listSavedProductsDetailed(supabase, session.userId);

  const items = rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    targetPrice: row.target_price,
    notes: row.notes,
    createdAt: row.created_at,
    productSlug: row.product?.slug ?? null,
    productTitle: row.product?.title ?? "Catalog product",
  }));

  return <SavedDealsAccountPanel items={items} />;
}

export default function AccountSavedPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <SavedDealsContent />
    </Suspense>
  );
}
