"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SignOutButton } from "@/features/account/components/sign-out-button";
import {
  AuthAbuseGuard,
  type AbuseVerificationProof,
} from "@/features/auth/components/auth-abuse-guard";
import { linkIdentitySchema, type AuthChannel } from "@/features/auth/schemas";
import { formatIndianPhoneDisplay } from "@/features/auth/utils/phone";

interface SecuritySettingsPanelProps {
  email: string | null;
  phoneE164: string | null;
  lastSignInAt: string | null;
}

export function SecuritySettingsPanel({
  email,
  phoneE164,
  lastSignInAt,
}: SecuritySettingsPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [channel, setChannel] = useState<AuthChannel>(email ? "phone" : "email");
  const [target, setTarget] = useState("");
  const [proof, setProof] = useState<AbuseVerificationProof | null>(null);
  const [resetNonce, setResetNonce] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleProofChange = useCallback((nextProof: AbuseVerificationProof | null) => {
    setProof(nextProof);
  }, []);

  async function handleLinkSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = linkIdentitySchema.safeParse({
      channel,
      ...(channel === "email" ? { email: target } : { phone: target }),
    });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check the entered contact.");
      return;
    }

    if (!proof || (!proof.captchaToken && !proof.challengeToken)) {
      setErrorMessage("Complete the verification check before sending an OTP.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          intent: "link",
          ...(channel === "email" ? { email: target } : { phone: target }),
          ...proof,
          next: "/account/security",
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        maskedTarget?: string;
        targetValue?: string;
        otpType?: "email_change" | "phone_change";
        resendCooldownSeconds?: number;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Unable to dispatch verification code.");
        setResetNonce((n) => n + 1);
        return;
      }

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "dapper_drop_pending_otp",
          JSON.stringify({
            channel,
            otpType:
              data.otpType ?? (channel === "email" ? "email_change" : "phone_change"),
            targetValue: data.targetValue ?? target.trim(),
            maskedTarget: data.maskedTarget ?? target.trim(),
            next: "/account/security",
            resendAvailableAt: Date.now() + (data.resendCooldownSeconds ?? 60) * 1000,
          }),
        );
      }

      showToast({
        title: "Verification code dispatched",
        description: `Enter the 6-digit OTP sent to ${data.maskedTarget ?? target}.`,
        tone: "info",
      });
      router.push(`/verify-otp?channel=${channel}&next=%2Faccount%2Fsecurity`);
    } catch {
      setErrorMessage("Network error while initiating verification.");
      setResetNonce((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">Security Settings</h2>
            <p className="text-xs text-muted-foreground">
              Passwordless authentication is active. Sessions use HttpOnly SSR cookies
              with refresh token rotation.
            </p>
          </div>
          <SignOutButton />
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs">
            <p className="inline-flex items-center gap-1.5 font-bold text-foreground">
              <Mail className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Email Identity
            </p>
            <p className="mt-1 font-mono text-foreground">{email ?? "Not connected"}</p>
          </div>

          <div className="rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs">
            <p className="inline-flex items-center gap-1.5 font-bold text-foreground">
              <Smartphone className="size-4 text-[#2C6B9E]" aria-hidden="true" />
              Mobile (+91) Identity
            </p>
            <p className="mt-1 font-mono text-foreground">
              {phoneE164 ? formatIndianPhoneDisplay(phoneE164) : "Not connected"}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-[#EAF5FF]/60 px-4 py-3 text-xs text-[#172B40]">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Last verified authentication:{" "}
            {lastSignInAt
              ? new Date(lastSignInAt).toLocaleString("en-IN")
              : "Active SSR session"}
          </span>
        </div>
      </div>

      <form
        onSubmit={handleLinkSubmit}
        className="space-y-4 rounded-2xl border border-border bg-white p-6"
        noValidate
      >
        <div className="flex items-start gap-2">
          <Lock className="mt-0.5 size-4 text-[#2C6B9E]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Verify or Update Contact Method
            </h3>
            <p className="text-xs text-muted-foreground">
              Attach or update your email or Indian +91 mobile number via OTP
              verification. Duplicate identities belonging to another account are
              automatically rejected.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setChannel("email");
              setTarget("");
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              channel === "email"
                ? "border-[#8FC9F4] bg-[#EAF5FF] text-[#172B40]"
                : "border-border bg-white text-muted-foreground"
            }`}
          >
            Update Email
          </button>
          <button
            type="button"
            onClick={() => {
              setChannel("phone");
              setTarget("");
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              channel === "phone"
                ? "border-[#8FC9F4] bg-[#EAF5FF] text-[#172B40]"
                : "border-border bg-white text-muted-foreground"
            }`}
          >
            Update +91 Mobile
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="link-contact"
            className="text-xs font-semibold text-foreground"
          >
            {channel === "email" ? "New email address" : "Indian mobile number (+91)"}
          </label>
          <Input
            id="link-contact"
            type={channel === "email" ? "email" : "tel"}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder={channel === "email" ? "you@domain.com" : "+91 98765 43210"}
            className="h-10 max-w-md rounded-xl bg-[#F7FAFD]"
          />
        </div>

        <AuthAbuseGuard resetNonce={resetNonce} onProofChange={handleProofChange} />

        {errorMessage ? (
          <p role="alert" className="text-xs font-medium text-[#B92D2D]">
            {errorMessage}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={submitting}
          className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
        >
          {submitting ? "Sending Code..." : "Send Verification OTP"}
        </Button>
      </form>
    </div>
  );
}
