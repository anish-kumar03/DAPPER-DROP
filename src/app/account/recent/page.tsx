import { Suspense } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function RecentlyViewedContent() {
  const session = await requireAuthPageContext("/account/recent");
  const supabase = await createSupabaseServerClient();
  const items = await userRepository.listRecentlyViewedDetailed(
    supabase,
    session.userId,
    20,
  );

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Recently Viewed</h2>
          <p className="text-xs text-muted-foreground">
            Products you inspected while signed in to Dapper Drop.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/men">Explore Catalog</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-8 text-center">
          <Eye
            className="mx-auto mb-2 size-6 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-foreground">
            No recently viewed products recorded
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Products you browse across Clothing, Shoes, Accessories, and Grooming will
            appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs"
            >
              <div>
                <p className="text-sm font-bold text-foreground">
                  {item.product?.title ?? "Catalog product"}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Viewed {new Date(item.viewed_at).toLocaleString("en-IN")}
                </p>
              </div>
              {item.product?.slug ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/product/${item.product.slug}`}>Open Product</Link>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AccountRecentPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <RecentlyViewedContent />
    </Suspense>
  );
}
