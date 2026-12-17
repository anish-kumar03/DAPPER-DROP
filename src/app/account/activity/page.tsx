import { Suspense } from "react";
import { Activity, ExternalLink, Info, Search } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function DealActivityContent() {
  const session = await requireAuthPageContext("/account/activity");
  const supabase = await createSupabaseServerClient();

  const [clicks, searches] = await Promise.all([
    userRepository.listOutboundClicksDetailed(supabase, session.userId, 20),
    userRepository.listSearchHistory(supabase, session.userId, 15),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-[#EAF5FF]/60 p-4 text-xs text-[#172B40]">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Deal Discovery Only:</strong> Dapper Drop redirects you to verified
          partner marketplaces to complete purchases directly with the retailer. We
          never track retailer checkouts or manage external store orders here.
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Outbound Retailer Redirects
          </h2>
          <p className="text-xs text-muted-foreground">
            Partner deal links you opened from your signed-in account.
          </p>
        </div>

        {clicks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-6 text-center text-xs text-muted-foreground">
            <Activity
              className="mx-auto mb-2 size-5 text-muted-foreground"
              aria-hidden="true"
            />
            No outbound deal clicks recorded yet.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {clicks.map((click) => (
              <li
                key={click.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[#F7FAFD] px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-2">
                  <ExternalLink
                    className="size-3.5 text-[#2C6B9E]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-foreground">
                      {click.product?.title ?? "Marketplace Offer"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {click.marketplace?.name ?? "Verified Partner"} •{" "}
                      {new Date(click.clicked_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div>
          <h2 className="text-base font-bold text-foreground">Saved Search Queries</h2>
          <p className="text-xs text-muted-foreground">
            Your recent catalog searches performed while authenticated.
          </p>
        </div>

        {searches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-[#F7FAFD] p-6 text-center text-xs text-muted-foreground">
            <Search
              className="mx-auto mb-2 size-5 text-muted-foreground"
              aria-hidden="true"
            />
            No recent search queries saved yet.
          </div>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {searches.map((entry) => (
              <li
                key={entry.id}
                className="rounded-full border border-border bg-[#F7FAFD] px-3 py-1 text-xs font-medium text-foreground"
              >
                {entry.query_text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AccountActivityPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <DealActivityContent />
    </Suspense>
  );
}
