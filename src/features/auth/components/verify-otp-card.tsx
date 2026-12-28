"use client";

import {
  useCallback,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, RefreshCw, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AuthAbuseGuard,
  type AbuseVerificationProof,
} from "@/features/auth/components/auth-abuse-guard";
import { verifyOtpRequestSchema, type AuthChannel } from "@/features/auth/schemas";
import { sanitizeRedirectPath } from "@/features/auth/utils/redirect";
import { trackAuthConversion } from "@/lib/analytics/tracker";

const PENDING_OTP_STORAGE_KEY = "dapper_drop_pending_otp";

interface StoredPendingOtp {
  channel: AuthChannel;
  otpType: "email" | "sms" | "email_change" | "phone_change";
  targetValue: string;
  maskedTarget: string;
  next?: string;
  resendAvailableAt?: number;
}

let cachedRawStorage: string | null | undefined;
let cachedParsedStorage: StoredPendingOtp | null = null;
const storageListeners = new Set<() => void>();

function subscribePendingOtp(listener: () => void): () => void {
  storageListeners.add(listener);
  const onStorage = () => listener();
  window.addEventListener("storage", onStorage);
  return () => {
    storageListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readPendingOtpSnapshot(): StoredPendingOtp | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
    if (raw === cachedRawStorage) {
      return cachedParsedStorage;
    }
    cachedRawStorage = raw;
    if (!raw) {
      cachedParsedStorage = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredPendingOtp>;
    if (
      (parsed.channel === "email" || parsed.channel === "phone") &&
      typeof parsed.targetValue === "string"
    ) {
      cachedParsedStorage = {
        channel: parsed.channel,
        otpType: parsed.otpType ?? (parsed.channel === "phone" ? "sms" : "email"),
        targetValue: parsed.targetValue,
        maskedTarget: parsed.maskedTarget ?? parsed.targetValue,
        next: parsed.next,
        resendAvailableAt: parsed.resendAvailableAt,
      };
      return cachedParsedStorage;
    }
    cachedParsedStorage = null;
    return null;
  } catch {
    return null;
  }
}

function clearPendingOtpStorage(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(PENDING_OTP_STORAGE_KEY);
  cachedRawStorage = null;
  cachedParsedStorage = null;
  for (const listener of storageListeners) {
    listener();
  }
}

const CALLBACK_ERROR_MESSAGES: Record<string, string> = {
  verification_failed:
    "Verification link could not be completed. Request a fresh 6-digit code below.",
  otp_invalid_or_expired:
    "This verification link has expired or already been used. Request a new code.",
  missing_token: "Missing verification token. Enter your 6-digit OTP manually below.",
  auth_unconfigured: "Authentication service is currently unavailable.",
};

export function VerifyOtpCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const otpErrorId = useId();
  const initialChannel: AuthChannel =
    searchParams.get("channel") === "phone" ? "phone" : "email";
  const initialNext = sanitizeRedirectPath(searchParams.get("next"), "/account");
  const errorParam = searchParams.get("error");

  const storedOtp = useSyncExternalStore(
    subscribePendingOtp,
    readPendingOtpSnapshot,
    () => null,
  );

  const [manualChannel, setManualChannel] = useState<AuthChannel | null>(null);
  const [manualTarget, setManualTarget] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [resendDeadlineMs, setResendDeadlineMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [proof, setProof] = useState<AbuseVerificationProof | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    errorParam
      ? (CALLBACK_ERROR_MESSAGES[errorParam] ??
          "Verification link error. Please retry with a 6-digit OTP.")
      : null,
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const channel: AuthChannel = manualChannel ?? storedOtp?.channel ?? initialChannel;
  const otpType: "email" | "sms" | "email_change" | "phone_change" =
    manualChannel !== null
      ? manualChannel === "phone"
        ? "sms"
        : "email"
      : (storedOtp?.otpType ?? (channel === "phone" ? "sms" : "email"));
  const targetValue = storedOtp?.targetValue ?? manualTarget;
  const maskedTarget = storedOtp?.maskedTarget ?? null;
  const nextPath = storedOtp?.next
    ? sanitizeRedirectPath(storedOtp.next, "/account")
    : initialNext;

  const effectiveDeadline = resendDeadlineMs ?? storedOtp?.resendAvailableAt ?? 0;
  const cooldownSeconds =
    effectiveDeadline > nowMs ? Math.ceil((effectiveDeadline - nowMs) / 1000) : 0;

  useEffect(() => {
    if (effectiveDeadline <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [effectiveDeadline]);

  const handleProofChange = useCallback((nextProof: AbuseVerificationProof | null) => {
    setProof(nextProof);
  }, []);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsed = verifyOtpRequestSchema.safeParse({
      channel,
      otpType,
      ...(channel === "email" ? { email: targetValue } : { phone: targetValue }),
      token: otpToken,
      next: nextPath,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Check your 6-digit code and retry.",
      );
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        authEvent?: "sign_up" | "login";
        redirectTo?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Invalid or expired verification code.");
        return;
      }

      clearPendingOtpStorage();
      trackAuthConversion({
        eventType: data.authEvent ?? "login",
        method: channel === "phone" ? "mobile_otp" : "email_otp",
      });

      setSuccessMessage("Verified! Redirecting to your Dapper Drop account...");
      showToast({
        title: "Signed in",
        description: "Your passwordless session is verified and active.",
        tone: "success",
      });

      router.replace(data.redirectTo ?? nextPath);
      router.refresh();
    } catch {
      setErrorMessage("Network error while verifying your OTP. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (cooldownSeconds > 0 || !targetValue.trim()) {
      return;
    }

    if (!proof || (!proof.captchaToken && !proof.challengeToken)) {
      setErrorMessage("Complete the verification check below before resending.");
      return;
    }

    setIsResending(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          intent:
            otpType === "email_change" || otpType === "phone_change" ? "link" : "login",
          ...(channel === "email" ? { email: targetValue } : { phone: targetValue }),
          ...proof,
          next: nextPath,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        resendCooldownSeconds?: number;
        retryAfterSeconds?: number;
      };

      const now = Date.now();
      setNowMs(now);

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Could not resend verification code.");
        if (data.retryAfterSeconds) {
          setResendDeadlineMs(now + data.retryAfterSeconds * 1000);
        }
        setResetNonce((n) => n + 1);
        return;
      }

      setResendDeadlineMs(now + (data.resendCooldownSeconds ?? 60) * 1000);
      setResetNonce((n) => n + 1);
      showToast({
        title: "New OTP dispatched",
        description: `Sent a fresh 6-digit verification code to ${maskedTarget ?? targetValue}.`,
        tone: "info",
      });
    } catch {
      setErrorMessage("Network error while resending verification code.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 space-y-2">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EAF5FF] text-[#172B40]">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <h1 className="dd-text-page-heading text-foreground">Verify 6-digit OTP</h1>
        <p className="text-sm text-muted-foreground">
          {maskedTarget
            ? `Enter the 6-digit verification code sent to ${maskedTarget}.`
            : "Enter your registered email or +91 mobile number and 6-digit OTP."}
        </p>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-[#F7FAFD] px-3.5 py-2.5 text-xs text-[#4E6075]">
        <Clock className="size-4 shrink-0 text-[#2C6B9E]" aria-hidden="true" />
        <span>Verification codes expire after 10 minutes and work once.</span>
      </div>

      <form onSubmit={handleVerify} className="space-y-4" noValidate>
        {!maskedTarget ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setManualChannel("email")}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  channel === "email"
                    ? "border-[#8FC9F4] bg-[#EAF5FF] text-[#172B40]"
                    : "border-border bg-white text-muted-foreground"
                }`}
              >
                Email
              </button>
              <button
                type="button"
                onClick={() => setManualChannel("phone")}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  channel === "phone"
                    ? "border-[#8FC9F4] bg-[#EAF5FF] text-[#172B40]"
                    : "border-border bg-white text-muted-foreground"
                }`}
              >
                Mobile (+91)
              </button>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="verify-target"
                className="text-xs font-semibold text-foreground"
              >
                {channel === "email" ? "Email address" : "Mobile number (+91)"}
              </label>
              <Input
                id="verify-target"
                type={channel === "email" ? "email" : "tel"}
                value={targetValue}
                onChange={(event) => setManualTarget(event.target.value)}
                placeholder={channel === "email" ? "you@domain.com" : "+91 98765 43210"}
                className="h-10 rounded-xl bg-[#F7FAFD]"
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="otp-code" className="text-xs font-semibold text-foreground">
            6-digit verification code
          </label>
          <Input
            id="otp-code"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? otpErrorId : undefined}
            value={otpToken}
            onChange={(event) =>
              setOtpToken(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="123456"
            className="h-12 rounded-xl bg-[#F7FAFD] text-center font-mono text-lg font-bold tracking-[0.35em]"
          />
        </div>

        {errorMessage ? (
          <p
            id={otpErrorId}
            role="alert"
            className="rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE] px-3 py-2 text-xs font-medium text-[#B92D2D]"
          >
            {errorMessage}
          </p>
        ) : null}

        {successMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-[#16865B]/25 bg-[#E8F6EF] px-3 py-2 text-xs font-medium text-[#16865B]"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          disabled={isVerifying}
          className="w-full rounded-xl bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
        >
          {isVerifying ? "Verifying Code..." : "Verify & Continue"}
        </Button>
      </form>

      <div className="mt-6 space-y-3 border-t border-border pt-4">
        <AuthAbuseGuard resetNonce={resetNonce} onProofChange={handleProofChange} />

        <div className="flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            disabled={cooldownSeconds > 0 || isResending || !targetValue.trim()}
            onClick={() => void handleResend()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#172B40] disabled:cursor-not-allowed disabled:text-muted-foreground"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {cooldownSeconds > 0
              ? `Resend OTP in ${cooldownSeconds}s`
              : isResending
                ? "Resending..."
                : "Resend verification code"}
          </button>

          <Link href="/login" className="text-muted-foreground hover:underline">
            Use another email/mobile
          </Link>
        </div>
      </div>
    </div>
  );
}
