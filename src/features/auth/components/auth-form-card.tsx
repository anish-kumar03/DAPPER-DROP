"use client";

import {
  useCallback,
  useId,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Mail, Smartphone } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AuthAbuseGuard,
  type AbuseVerificationProof,
} from "@/features/auth/components/auth-abuse-guard";
import { sendOtpRequestSchema, type AuthChannel } from "@/features/auth/schemas";
import { normalizeIndianPhoneToE164 } from "@/features/auth/utils/phone";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";

const PENDING_OTP_STORAGE_KEY = "dapper_drop_pending_otp";

interface AuthFormCardProps {
  mode: "login" | "register";
}

export function AuthFormCard({ mode }: AuthFormCardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const fullNameErrorId = useId();
  const targetErrorId = useId();
  const formAlertId = useId();

  const isRegister = mode === "register";
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/account");
  const signedOutFlag = searchParams.get("signedOut") === "1";

  const [channel, setChannel] = useState<AuthChannel>("email");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [proof, setProof] = useState<AbuseVerificationProof | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<{
    fullName?: string;
    target?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    signedOutFlag ? "You have signed out cleanly." : null,
  );

  const handleProofChange = useCallback((nextProof: AbuseVerificationProof | null) => {
    setProof(nextProof);
  }, []);

  function switchChannel(nextChannel: AuthChannel) {
    setChannel(nextChannel);
    setFieldError({});
    setServerError(null);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      switchChannel(channel === "email" ? "phone" : "email");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError({});
    setServerError(null);
    setStatusMessage(null);

    const candidatePayload = {
      channel,
      intent: isRegister ? ("register" as const) : ("login" as const),
      ...(isRegister ? { fullName } : {}),
      ...(channel === "email" ? { email } : { phone }),
      ...proof,
      next: nextPath,
    };

    const parsed = sendOtpRequestSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      const nextErrors: { fullName?: string; target?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "fullName") {
          nextErrors.fullName = issue.message;
        } else {
          nextErrors.target = issue.message;
        }
      }
      setFieldError(nextErrors);
      setServerError(
        parsed.error.issues[0]?.message ?? "Check your details and retry.",
      );
      return;
    }

    if (!proof || (!proof.captchaToken && !proof.challengeToken)) {
      setServerError(
        "Complete the verification check before requesting a 6-digit OTP.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        channel?: AuthChannel;
        otpType?: "email" | "sms";
        maskedTarget?: string;
        targetValue?: string;
        resendCooldownSeconds?: number;
        otpExpirySeconds?: number;
      };

      if (!response.ok || !data.ok) {
        setServerError(data.message ?? "Unable to send verification code.");
        setResetNonce((n) => n + 1);
        return;
      }

      const normalizedPhone =
        channel === "phone" ? normalizeIndianPhoneToE164(phone) : null;
      const targetValue =
        data.targetValue ??
        (channel === "email" ? email.trim().toLowerCase() : (normalizedPhone ?? ""));

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          PENDING_OTP_STORAGE_KEY,
          JSON.stringify({
            channel,
            otpType: data.otpType ?? (channel === "email" ? "email" : "sms"),
            targetValue,
            maskedTarget: data.maskedTarget ?? targetValue,
            next: nextPath,
            resendAvailableAt: Date.now() + (data.resendCooldownSeconds ?? 60) * 1000,
            expiresAt: Date.now() + (data.otpExpirySeconds ?? 600) * 1000,
          }),
        );
      }

      showToast({
        title: "Verification code sent",
        description: `Enter the 6-digit OTP sent to ${data.maskedTarget ?? "your contact"}.`,
        tone: "success",
      });

      router.push(
        `/verify-otp?channel=${channel}&next=${encodeURIComponent(nextPath)}`,
      );
    } catch {
      setServerError("Network error while requesting verification code.");
      setResetNonce((n) => n + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 space-y-2">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EAF5FF] text-[#172B40]">
          <KeyRound className="size-5" aria-hidden="true" />
        </span>
        <h1 className="dd-text-page-heading text-foreground">
          {isRegister ? "Create your Dapper Drop account" : "Sign in to Dapper Drop"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isRegister
            ? "Passwordless sign-up via verified Email OTP or Indian +91 Mobile OTP."
            : "Receive a one-time 6-digit verification code via Email or Mobile (+91)."}
        </p>
      </div>

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 rounded-xl border border-[#16865B]/25 bg-[#E8F6EF] px-3.5 py-2.5 text-xs font-medium text-[#16865B]"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Accessible Email vs Mobile (+91) channel toggle */}
      <div
        role="tablist"
        aria-label="Choose verification method"
        className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-border bg-[#F7FAFD] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={channel === "email"}
          onClick={() => switchChannel("email")}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B9E] ${
            channel === "email"
              ? "bg-white text-[#172B40] shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Mail className="size-3.5" aria-hidden="true" />
          <span>Email OTP</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={channel === "phone"}
          onClick={() => switchChannel("phone")}
          onKeyDown={handleTabKeyDown}
          className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B9E] ${
            channel === "phone"
              ? "bg-white text-[#172B40] shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Smartphone className="size-3.5" aria-hidden="true" />
          <span>Mobile (+91)</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
        aria-describedby={serverError ? formAlertId : undefined}
      >
        {isRegister ? (
          <div className="space-y-1.5">
            <label
              htmlFor="auth-full-name"
              className="text-xs font-semibold text-foreground"
            >
              Full name
            </label>
            <Input
              id="auth-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              aria-invalid={Boolean(fieldError.fullName)}
              aria-describedby={fieldError.fullName ? fullNameErrorId : undefined}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Aarav Sharma"
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
            {fieldError.fullName ? (
              <p id={fullNameErrorId} className="text-xs font-medium text-[#B92D2D]">
                {fieldError.fullName}
              </p>
            ) : null}
          </div>
        ) : null}

        {channel === "email" ? (
          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="text-xs font-semibold text-foreground"
            >
              Email address
            </label>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldError.target)}
              aria-describedby={fieldError.target ? targetErrorId : undefined}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@domain.com"
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
            <p className="text-[11px] text-muted-foreground">
              We&apos;ll send a 6-digit OTP and sign-in link valid for 10 minutes.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label
              htmlFor="auth-phone"
              className="text-xs font-semibold text-foreground"
            >
              Indian mobile number (+91)
            </label>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-flex h-10 shrink-0 items-center rounded-xl border border-border bg-[#EAF5FF] px-3 text-xs font-bold text-[#172B40]"
              >
                +91
              </span>
              <Input
                id="auth-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                required
                aria-invalid={Boolean(fieldError.target)}
                aria-describedby={fieldError.target ? targetErrorId : undefined}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="98765 43210"
                className="h-10 rounded-xl bg-[#F7FAFD]"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Automatically normalized to E.164 (<code>+91XXXXXXXXXX</code>) before SMS
              verification.
            </p>
          </div>
        )}

        {fieldError.target ? (
          <p id={targetErrorId} className="text-xs font-medium text-[#B92D2D]">
            {fieldError.target}
          </p>
        ) : null}

        <AuthAbuseGuard resetNonce={resetNonce} onProofChange={handleProofChange} />

        {serverError ? (
          <p
            id={formAlertId}
            role="alert"
            className="rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE] px-3 py-2 text-xs font-medium text-[#B92D2D]"
          >
            {serverError}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="w-full rounded-xl bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
        >
          {isSubmitting ? "Sending 6-Digit Code..." : "Send 6-Digit OTP"}
        </Button>
      </form>

      <div className="mt-6 space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
        {isRegister ? (
          <p>
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="font-semibold text-[#172B40] hover:underline"
            >
              Sign in with OTP
            </Link>
          </p>
        ) : (
          <p>
            New to Dapper Drop?{" "}
            <Link
              href={`/register?next=${encodeURIComponent(nextPath)}`}
              className="font-semibold text-[#172B40] hover:underline"
            >
              Create an account
            </Link>
          </p>
        )}
        <p>
          Already received a code?{" "}
          <Link
            href={`/verify-otp?channel=${channel}&next=${encodeURIComponent(nextPath)}`}
            className="font-medium text-[#2C6B9E] hover:underline"
          >
            Enter 6-digit OTP
          </Link>
        </p>
      </div>
    </div>
  );
}
