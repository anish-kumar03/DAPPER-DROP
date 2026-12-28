import { Suspense } from "react";
import { AccountSectionSkeleton } from "@/components/common/skeletons";
import { PrivacySettingsPanel } from "@/features/account/components/privacy-settings-panel";
import { requireAuthPageContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { userRepository } from "@/repositories";

async function PrivacyContent() {
  const session = await requireAuthPageContext("/account/privacy");
  const supabase = await createSupabaseServerClient();

  const [notifPrefs, deletionRequest] = await Promise.all([
    userRepository.getOwnNotificationPreferences(supabase, session.userId),
    userRepository.getActiveDeletionRequest(supabase, session.userId),
  ]);

  return (
    <PrivacySettingsPanel
      initialEmailAlerts={notifPrefs?.email_alerts_enabled ?? true}
      initialSmsAlerts={notifPrefs?.sms_alerts_enabled ?? false}
      initialWeeklyDigest={notifPrefs?.weekly_digest_enabled ?? true}
      initialMinDiscountPercent={notifPrefs?.min_discount_percent ?? 15}
      initialQuietStart={notifPrefs?.quiet_hours_start ?? null}
      initialQuietEnd={notifPrefs?.quiet_hours_end ?? null}
      initialPriceDropAlerts={notifPrefs?.price_drop_alerts ?? true}
      initialBackInStockAlerts={notifPrefs?.back_in_stock_alerts ?? true}
      initialNewDealAlerts={notifPrefs?.new_deal_alerts ?? true}
      initialSavedProductUpdates={notifPrefs?.saved_product_updates ?? true}
      initialDealExpiryReminders={notifPrefs?.deal_expiry_reminders ?? true}
      initialPushAlerts={notifPrefs?.push_alerts_enabled ?? false}
      initialUnsubscribedAll={notifPrefs?.unsubscribed_all ?? false}
      activeDeletionRequest={
        deletionRequest
          ? {
              id: deletionRequest.id,
              requestedAt: deletionRequest.requested_at,
              reason: deletionRequest.reason,
            }
          : null
      }
    />
  );
}

export default function AccountPrivacyPage() {
  return (
    <Suspense fallback={<AccountSectionSkeleton />}>
      <PrivacyContent />
    </Suspense>
  );
}
