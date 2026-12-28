import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { PreferencesForm } from "@/features/account/components/preferences-form";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

function toStringRecord(raw: unknown): Record<string, string> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

async function PreferencesContent() {
  const session = await requireAuthPageContext("/account/preferences");
  const supabase = await createSupabaseServerClient();
  const prefs = await userRepository.getOwnPreferences(supabase, session.userId);

  return (
    <PreferencesForm
      initialCurrency={prefs?.preferred_currency === "USD" ? "USD" : "INR"}
      initialDepartments={prefs?.preferred_departments ?? []}
      initialSizes={toStringRecord(prefs?.preferred_sizes)}
      initialMaxBudgetMinor={prefs?.max_budget_minor ?? null}
    />
  );
}

export default function AccountPreferencesPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <PreferencesContent />
    </Suspense>
  );
}
