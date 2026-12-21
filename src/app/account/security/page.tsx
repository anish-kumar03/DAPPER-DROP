import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { SecuritySettingsPanel } from "@/features/account/components/security-settings-panel";
import { requireAuthPageContext } from "@/lib/auth/session";

async function SecurityContent() {
  const session = await requireAuthPageContext("/account/security");

  return (
    <SecuritySettingsPanel
      email={session.email}
      phoneE164={session.phoneE164}
      lastSignInAt={session.lastSignInAt}
    />
  );
}

export default function AccountSecurityPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <SecurityContent />
    </Suspense>
  );
}
