"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail, Smartphone } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountProfileUpdateSchema } from "@/features/auth/schemas";
import { formatIndianPhoneDisplay } from "@/features/auth/utils/phone";

interface ProfileFormProps {
  userId: string;
  initialFullName: string | null;
  email: string | null;
  phoneE164: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  highestRole: string;
}

export function ProfileForm({
  userId,
  initialFullName,
  email,
  phoneE164,
  emailVerifiedAt,
  phoneVerifiedAt,
  highestRole,
}: ProfileFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const errorId = useId();

  const [fullName, setFullName] = useState(initialFullName ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavedFeedback(null);

    const parsed = accountProfileUpdateSchema.safeParse({ fullName });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Enter a valid display name.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Unable to update profile.");
        return;
      }

      setSavedFeedback("Display name updated.");
      showToast({
        title: "Profile saved",
        description: "Your display name has been updated.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-white p-6"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">My Profile</h2>
            <p className="text-xs text-muted-foreground">
              Manage your public display name and review synchronized authentication
              identifiers.
            </p>
          </div>
          <span className="rounded-full border border-border bg-[#EAF5FF] px-2.5 py-1 text-[11px] font-bold text-[#172B40]">
            Role: {highestRole}
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-full-name"
            className="text-xs font-semibold text-foreground"
          >
            Display name
          </label>
          <Input
            id="profile-full-name"
            name="fullName"
            type="text"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? errorId : undefined}
            placeholder="Your full name"
            className="h-10 max-w-md rounded-xl bg-[#F7FAFD]"
          />
          {errorMessage ? (
            <p id={errorId} role="alert" className="text-xs font-medium text-[#B92D2D]">
              {errorMessage}
            </p>
          ) : null}
        </div>

        {savedFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16865B]"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>{savedFeedback}</span>
          </p>
        ) : null}

        <div>
          <Button
            type="submit"
            disabled={saving}
            className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
          >
            {saving ? "Saving..." : "Save Display Name"}
          </Button>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
              <Mail className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Verified Email
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                emailVerifiedAt
                  ? "bg-[#E8F6EF] text-[#16865B]"
                  : "bg-[#F7FAFD] text-muted-foreground"
              }`}
            >
              {emailVerifiedAt ? "Verified" : email ? "Pending OTP" : "Not linked"}
            </span>
          </div>
          <p className="mt-2 font-mono text-xs text-foreground">
            {email ?? "No verified email linked"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
              <Smartphone className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Verified Mobile (+91)
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                phoneVerifiedAt
                  ? "bg-[#E8F6EF] text-[#16865B]"
                  : "bg-[#F7FAFD] text-muted-foreground"
              }`}
            >
              {phoneVerifiedAt ? "Verified" : phoneE164 ? "Pending OTP" : "Not linked"}
            </span>
          </div>
          <p className="mt-2 font-mono text-xs text-foreground">
            {phoneE164
              ? formatIndianPhoneDisplay(phoneE164)
              : "No verified mobile linked"}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-[#F7FAFD] px-5 py-3 text-xs text-muted-foreground">
        Central Supabase Identity ID: <code className="text-foreground">{userId}</code>
      </div>
    </div>
  );
}
