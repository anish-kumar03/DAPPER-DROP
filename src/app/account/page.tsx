import { Suspense } from "react";
import Link from "next/link";
import { Activity, Bell, Bookmark, Eye } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { ProfileForm } from "@/features/account/components/profile-form";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function AccountProfileContent() {
  const session = await requireAuthPageContext("/account");
  const supabase = await createSupabaseServerClient();

  const [saved, recent, notifications, clicks] = await Promise.all([
    userRepository.listSavedProducts(supabase, session.userId),
    userRepository.listRecentlyViewedDetailed(supabase, session.userId, 5),
    userRepository.listNotifications(supabase, session.userId, 5),
    userRepository.listOutboundClicksDetailed(supabase, session.userId, 5),
  ]);

  const unreadNotifications = notifications.filter((n) => n.status !== "READ").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/account/saved"
          className="rounded-2xl border border-border bg-white p-4 transition-colors hover:border-[#66B3ED]"
        >
          <Bookmark className="mb-2 size-4 text-[#2C6B9E]" aria-hidden="true" />
          <p className="text-xs font-medium text-muted-foreground">Saved Deals</p>
          <p className="mt-1 text-xl font-bold text-foreground">{saved.length}</p>
        </Link>

        <Link
          href="/account/recent"
          className="rounded-2xl border border-border bg-white p-4 transition-colors hover:border-[#66B3ED]"
        >
          <Eye className="mb-2 size-4 text-[#2C6B9E]" aria-hidden="true" />
          <p className="text-xs font-medium text-muted-foreground">Recently Viewed</p>
          <p className="mt-1 text-xl font-bold text-foreground">{recent.length}</p>
        </Link>

        <Link
          href="/account/activity"
          className="rounded-2xl border border-border bg-white p-4 transition-colors hover:border-[#66B3ED]"
        >
          <Activity className="mb-2 size-4 text-[#2C6B9E]" aria-hidden="true" />
          <p className="text-xs font-medium text-muted-foreground">Deal Redirects</p>
          <p className="mt-1 text-xl font-bold text-foreground">{clicks.length}</p>
        </Link>

        <Link
          href="/account/notifications"
          className="rounded-2xl border border-border bg-white p-4 transition-colors hover:border-[#66B3ED]"
        >
          <Bell className="mb-2 size-4 text-[#2C6B9E]" aria-hidden="true" />
          <p className="text-xs font-medium text-muted-foreground">Unread Alerts</p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {unreadNotifications}
          </p>
        </Link>
      </div>

      <ProfileForm
        userId={session.userId}
        initialFullName={session.fullName}
        email={session.email}
        phoneE164={session.phoneE164}
        emailVerifiedAt={session.emailVerifiedAt}
        phoneVerifiedAt={session.phoneVerifiedAt}
        highestRole={session.highestRole}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <AccountProfileContent />
    </Suspense>
  );
}
