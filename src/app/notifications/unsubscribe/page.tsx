import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { isSupabaseAuthConfigured } from "@/lib/db/supabase-server";
import { automationRepository } from "@/repositories";
import { verifyUnsubscribeToken } from "@/services/unsubscribe-token.service";

export const metadata: Metadata = {
  title: "Unsubscribe from Deal Alerts",
  robots: { index: false, follow: false },
};

async function UnsubscribeContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token)
    ? (params.token[0] ?? "")
    : (params.token ?? "");

  if (!rawToken) {
    return (
      <div className="dd-container max-w-xl py-16">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-8">
          <ShieldAlert className="size-8 text-[#B92D2D]" aria-hidden="true" />
          <h1 className="dd-text-page-heading text-foreground">
            Missing Unsubscribe Token
          </h1>
          <p className="text-sm text-muted-foreground">
            Sign in to your account privacy panel to manage alert channels and email
            subscriptions cleanly.
          </p>
          <div className="flex gap-3 pt-2">
            <Button asChild>
              <Link href="/account/privacy">Open Alert Preferences</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Return Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  let resultMessage = "";
  let succeeded = false;

  try {
    const claims = verifyUnsubscribeToken(rawToken);
    if (isSupabaseAuthConfigured()) {
      const adminClient = createSupabaseAdminClient();
      await automationRepository.applyNotificationUnsubscribeDb(adminClient, {
        userId: claims.userId,
        notificationType: claims.type,
      });
    }
    succeeded = true;
    resultMessage =
      claims.type === "ALL"
        ? "All Dapper Drop email and push deal notifications have been paused for your account."
        : `Notifications of type "${claims.type.replaceAll("_", " ")}" have been turned off cleanly.`;
  } catch (err) {
    resultMessage =
      err instanceof Error
        ? err.message
        : "This unsubscribe link is invalid or expired.";
  }

  return (
    <div className="dd-container max-w-xl py-16">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-8">
        {succeeded ? (
          <CheckCircle2 className="size-8 text-[#16865B]" aria-hidden="true" />
        ) : (
          <ShieldAlert className="size-8 text-[#B92D2D]" aria-hidden="true" />
        )}
        <h1 className="dd-text-page-heading text-foreground">
          {succeeded ? "Unsubscribed Successfully" : "Unable to Process Unsubscribe"}
        </h1>
        <p className="text-sm text-muted-foreground">{resultMessage}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild>
            <Link href="/account/privacy">Manage All Alert Settings</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Browse Deals</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function NotificationUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dd-container max-w-xl py-16">
          <AccountSectionSkeleton />
        </div>
      }
    >
      <UnsubscribeContent searchParams={searchParams} />
    </Suspense>
  );
}
