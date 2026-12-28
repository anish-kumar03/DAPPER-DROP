import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { NotificationsPanel } from "@/features/account/components/notifications-panel";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function NotificationsContent() {
  const session = await requireAuthPageContext("/account/notifications");
  const supabase = await createSupabaseServerClient();
  const rows = await userRepository.listNotifications(supabase, session.userId, 30);

  const items = rows.map((row) => ({
    id: row.id,
    channel: row.channel,
    title: row.title,
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
    readAt: row.read_at,
  }));

  return <NotificationsPanel items={items} />;
}

export default function AccountNotificationsPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <NotificationsContent />
    </Suspense>
  );
}
