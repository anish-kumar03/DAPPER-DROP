"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountDeletionRequestSchema } from "@/features/auth/schemas";
import { trackNotificationOptIn } from "@/lib/analytics/tracker";

interface PrivacySettingsPanelProps {
  initialEmailAlerts: boolean;
  initialSmsAlerts: boolean;
  initialWeeklyDigest: boolean;
  initialMinDiscountPercent: number;
  initialQuietStart: number | null;
  initialQuietEnd: number | null;
  initialPriceDropAlerts?: boolean;
  initialBackInStockAlerts?: boolean;
  initialNewDealAlerts?: boolean;
  initialSavedProductUpdates?: boolean;
  initialDealExpiryReminders?: boolean;
  initialPushAlerts?: boolean;
  initialUnsubscribedAll?: boolean;
  activeDeletionRequest: {
    id: string;
    requestedAt: string;
    reason: string | null;
  } | null;
}

export function PrivacySettingsPanel({
  initialEmailAlerts,
  initialSmsAlerts,
  initialWeeklyDigest,
  initialMinDiscountPercent,
  initialQuietStart,
  initialQuietEnd,
  initialPriceDropAlerts = true,
  initialBackInStockAlerts = true,
  initialNewDealAlerts = true,
  initialSavedProductUpdates = true,
  initialDealExpiryReminders = true,
  initialPushAlerts = false,
  initialUnsubscribedAll = false,
  activeDeletionRequest,
}: PrivacySettingsPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [emailAlerts, setEmailAlerts] = useState(initialEmailAlerts);
  const [smsAlerts, setSmsAlerts] = useState(initialSmsAlerts);
  const [weeklyDigest, setWeeklyDigest] = useState(initialWeeklyDigest);
  const [minDiscountPercent, setMinDiscountPercent] = useState(
    initialMinDiscountPercent,
  );
  const [quietStart, setQuietStart] = useState(
    initialQuietStart !== null ? String(initialQuietStart) : "",
  );
  const [quietEnd, setQuietEnd] = useState(
    initialQuietEnd !== null ? String(initialQuietEnd) : "",
  );
  const [priceDropAlerts, setPriceDropAlerts] = useState(initialPriceDropAlerts);
  const [backInStockAlerts, setBackInStockAlerts] = useState(initialBackInStockAlerts);
  const [newDealAlerts, setNewDealAlerts] = useState(initialNewDealAlerts);
  const [savedProductUpdates, setSavedProductUpdates] = useState(
    initialSavedProductUpdates,
  );
  const [dealExpiryReminders, setDealExpiryReminders] = useState(
    initialDealExpiryReminders,
  );
  const [pushAlerts, setPushAlerts] = useState(initialPushAlerts);
  const [unsubscribedAll, setUnsubscribedAll] = useState(initialUnsubscribedAll);

  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [prefsError, setPrefsError] = useState<string | null>(null);

  const [confirmationText, setConfirmationText] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);

  async function handleSaveNotificationPrefs(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrefsNotice(null);
    setPrefsError(null);
    setSavingPrefs(true);

    try {
      const response = await fetch("/api/account/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailAlertsEnabled: emailAlerts,
          smsAlertsEnabled: smsAlerts,
          weeklyDigestEnabled: weeklyDigest,
          minDiscountPercent,
          quietHoursStart: quietStart.trim() === "" ? null : Number(quietStart),
          quietHoursEnd: quietEnd.trim() === "" ? null : Number(quietEnd),
          priceDropAlerts,
          backInStockAlerts,
          newDealAlerts,
          savedProductUpdates,
          dealExpiryReminders,
          pushAlertsEnabled: pushAlerts,
          unsubscribedAll,
        }),
      });

      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setPrefsError(data.message ?? "Unable to save alert privacy settings.");
        return;
      }

      setPrefsNotice("Notification & privacy preferences saved.");
      if (!unsubscribedAll) {
        const enabledChannels: ("email" | "sms" | "push" | "digest")[] = [];
        if (emailAlerts) enabledChannels.push("email");
        if (smsAlerts) enabledChannels.push("sms");
        if (pushAlerts) enabledChannels.push("push");
        if (weeklyDigest) enabledChannels.push("digest");
        if (enabledChannels.length > 0) {
          trackNotificationOptIn({
            channels: enabledChannels,
            minDiscountPercent,
          });
        }
      }
      showToast({
        title: "Privacy preferences updated",
        description: "Alert channels and discount thresholds saved cleanly.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setPrefsError("Network error while updating notification settings.");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleDeletionRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeletionError(null);

    const parsed = accountDeletionRequestSchema.safeParse({
      confirmationText,
      reason: deletionReason || undefined,
    });

    if (!parsed.success) {
      setDeletionError(
        parsed.error.issues[0]?.message ?? "Please confirm the exact phrase.",
      );
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch("/api/account/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };

      if (!response.ok || !data.ok) {
        setDeletionError(data.message ?? "Unable to submit deletion request.");
        return;
      }

      showToast({
        title: "Deletion request submitted",
        description: "Your request has been logged for privacy compliance review.",
        tone: "info",
      });
      setConfirmationText("");
      setDeletionReason("");
      router.refresh();
    } catch {
      setDeletionError("Network error submitting account deletion request.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleCancelDeletion(requestId: string) {
    setDeleting(true);
    setDeletionError(null);
    try {
      const response = await fetch("/api/account/delete-request", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };

      if (!response.ok || !data.ok) {
        setDeletionError(data.message ?? "Unable to cancel deletion request.");
        return;
      }

      showToast({
        title: "Deletion request cancelled",
        description: "Your account remains active.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setDeletionError("Network error cancelling deletion request.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveNotificationPrefs}
        className="space-y-5 rounded-2xl border border-border bg-white p-6"
        noValidate
      >
        <div>
          <h2 className="text-base font-bold text-foreground">
            Privacy &amp; Communication Consent
          </h2>
          <p className="text-xs text-muted-foreground">
            Control email/SMS price-drop alert channels, minimum markdown threshold, and
            quiet hours.
          </p>
        </div>

        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(event) => setEmailAlerts(event.target.checked)}
              className="mt-0.5 size-4 accent-[#2C6B9E]"
            />
            <span>
              <strong className="block text-foreground">Email price-drop alerts</strong>
              <span className="text-muted-foreground">
                Receive transactional price-drop emails for your saved drops.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
            <input
              type="checkbox"
              checked={smsAlerts}
              onChange={(event) => setSmsAlerts(event.target.checked)}
              className="mt-0.5 size-4 accent-[#2C6B9E]"
            />
            <span>
              <strong className="block text-foreground">SMS drop alerts (+91)</strong>
              <span className="text-muted-foreground">
                Requires a verified +91 mobile number and DLT-compliant opt-in.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
            <input
              type="checkbox"
              checked={weeklyDigest}
              onChange={(event) => setWeeklyDigest(event.target.checked)}
              className="mt-0.5 size-4 accent-[#2C6B9E]"
            />
            <span>
              <strong className="block text-foreground">Weekly editorial digest</strong>
              <span className="text-muted-foreground">
                Curated seasonal men&apos;s fashion and grooming highlights.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
            <input
              type="checkbox"
              checked={pushAlerts}
              onChange={(event) => setPushAlerts(event.target.checked)}
              className="mt-0.5 size-4 accent-[#2C6B9E]"
            />
            <span>
              <strong className="block text-foreground">
                Browser push notifications (future channel readiness)
              </strong>
              <span className="text-muted-foreground">
                Store your Web Push opt-in preference for verified instant alerts once
                device subscriptions are enabled; email delivery remains primary.
              </span>
            </span>
          </label>
        </div>

        <div className="space-y-2.5 rounded-xl border border-border bg-[#F7FAFD] p-4">
          <p className="text-xs font-bold text-foreground">Verified Deal Alert Types</p>
          <p className="text-[11px] text-muted-foreground">
            Dapper Drop only dispatches deal alerts after partner verification succeeds;
            stale or unverified offers never trigger notifications.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={priceDropAlerts}
                onChange={(event) => setPriceDropAlerts(event.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              <span>Price Drop Alerts</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={backInStockAlerts}
                onChange={(event) => setBackInStockAlerts(event.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              <span>Back in Stock Alerts</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={newDealAlerts}
                onChange={(event) => setNewDealAlerts(event.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              <span>New Deal Alerts</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={savedProductUpdates}
                onChange={(event) => setSavedProductUpdates(event.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              <span>Saved Product Updates</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-xs sm:col-span-2">
              <input
                type="checkbox"
                checked={dealExpiryReminders}
                onChange={(event) => setDealExpiryReminders(event.target.checked)}
                className="size-4 accent-[#2C6B9E]"
              />
              <span>Deal Expiry Reminders</span>
            </label>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE]/40 p-3.5 text-xs">
          <input
            type="checkbox"
            checked={unsubscribedAll}
            onChange={(event) => setUnsubscribedAll(event.target.checked)}
            className="mt-0.5 size-4 accent-[#B92D2D]"
          />
          <span>
            <strong className="block text-[#B92D2D]">
              Unsubscribe from all deal &amp; promotional notifications
            </strong>
            <span className="text-muted-foreground">
              Immediately suppresses all automated deal alerts and digests while keeping
              mandatory account security messages intact.
            </span>
          </span>
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="privacy-min-discount"
              className="text-xs font-semibold text-foreground"
            >
              Min discount (%)
            </label>
            <Input
              id="privacy-min-discount"
              type="number"
              min={1}
              max={95}
              value={minDiscountPercent}
              onChange={(event) =>
                setMinDiscountPercent(Number(event.target.value) || 15)
              }
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="privacy-quiet-start"
              className="text-xs font-semibold text-foreground"
            >
              Quiet hours start (0–23)
            </label>
            <Input
              id="privacy-quiet-start"
              type="number"
              min={0}
              max={23}
              value={quietStart}
              onChange={(event) => setQuietStart(event.target.value)}
              placeholder="e.g. 22"
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="privacy-quiet-end"
              className="text-xs font-semibold text-foreground"
            >
              Quiet hours end (0–23)
            </label>
            <Input
              id="privacy-quiet-end"
              type="number"
              min={0}
              max={23}
              value={quietEnd}
              onChange={(event) => setQuietEnd(event.target.value)}
              placeholder="e.g. 8"
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
          </div>
        </div>

        {prefsError ? (
          <p role="alert" className="text-xs font-medium text-[#B92D2D]">
            {prefsError}
          </p>
        ) : null}

        {prefsNotice ? (
          <p
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16865B]"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>{prefsNotice}</span>
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={savingPrefs}
          className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
        >
          {savingPrefs ? "Saving..." : "Save Notification Preferences"}
        </Button>
      </form>

      <div className="space-y-4 rounded-2xl border border-[#E65C5C]/30 bg-white p-6">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-[#B92D2D]"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Request Account Deletion
            </h3>
            <p className="text-xs text-muted-foreground">
              Submitting a deletion request flags your account for removal of personal
              saved drops, preferences, and identity details.
            </p>
          </div>
        </div>

        {activeDeletionRequest ? (
          <div className="space-y-3 rounded-xl border border-[#E65C5C]/25 bg-[#FDEEEE] p-4 text-xs text-[#B92D2D]">
            <p className="font-semibold">
              Account deletion request is currently PENDING (submitted{" "}
              {new Date(activeDeletionRequest.requestedAt).toLocaleString("en-IN")}).
            </p>
            {activeDeletionRequest.reason ? (
              <p>Reason: {activeDeletionRequest.reason}</p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => void handleCancelDeletion(activeDeletionRequest.id)}
            >
              {deleting ? "Updating..." : "Cancel Deletion Request"}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleDeletionRequest} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="deletion-reason"
                className="text-xs font-semibold text-foreground"
              >
                Reason (optional)
              </label>
              <Input
                id="deletion-reason"
                value={deletionReason}
                onChange={(event) => setDeletionReason(event.target.value)}
                placeholder="Optional feedback"
                className="h-10 max-w-lg rounded-xl bg-[#F7FAFD]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="deletion-confirm"
                className="text-xs font-semibold text-foreground"
              >
                Type <code>DELETE MY ACCOUNT</code> to confirm
              </label>
              <Input
                id="deletion-confirm"
                value={confirmationText}
                onChange={(event) => setConfirmationText(event.target.value)}
                placeholder="DELETE MY ACCOUNT"
                className="h-10 max-w-xs rounded-xl bg-[#F7FAFD] font-mono"
              />
            </div>

            {deletionError ? (
              <p role="alert" className="text-xs font-medium text-[#B92D2D]">
                {deletionError}
              </p>
            ) : null}

            <Button
              type="submit"
              disabled={deleting}
              variant="outline"
              className="border-[#E65C5C]/40 text-[#B92D2D] hover:bg-[#FDEEEE]"
            >
              {deleting ? "Submitting..." : "Submit Deletion Request"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
